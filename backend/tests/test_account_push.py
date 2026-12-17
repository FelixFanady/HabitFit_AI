"""Web Push, YouTube, dan evaluasi mingguan. Tanpa jaringan sungguhan."""

from __future__ import annotations

from datetime import datetime, timezone
from types import SimpleNamespace

from fastapi.testclient import TestClient
import pytest

from ai import coach
from ai.openrouter_client import OpenRouterError
from backend import main as backend_main
from backend import push
from backend.accounts import Database
from backend.config import Settings
from backend.security import RateLimiter
from backend.youtube import parse_search


def _settings(**overrides) -> Settings:
    base = dict(
        gemini_api_key="g-test-key",
        openrouter_api_key="",
        supabase_url="",
        supabase_anon_key="",
        supabase_service_role_key="",
        admin_secret="s" * 24,
        cors_origins=("http://localhost:5173",),
        backend_port=8000,
    )
    base.update(overrides)
    return Settings(**base)


@pytest.fixture()
def db(tmp_path) -> Database:
    return Database(tmp_path / "uji.db")


@pytest.fixture()
def api(monkeypatch, db):
    def make(**overrides):
        monkeypatch.setattr(backend_main, "settings", _settings(**overrides))
        monkeypatch.setattr(backend_main, "rate_limiter", RateLimiter())
        monkeypatch.setattr(backend_main, "database", db)
        return TestClient(backend_main.app)

    return make



# --- Web Push -------------------------------------------------------------------------


def test_sanitize_reminders_drops_invalid_entries():
    items = push.sanitize_reminders(
        [
            {"id": "a", "time": "07.30", "title": "  Sarapan  protein "},
            {"id": "b", "time": "25:00", "title": "Jam salah"},
            {"id": "c", "time": "08:00", "title": ""},
            "bukan objek",
        ]
    )
    assert items == [
        {"id": "a", "time": "07:30", "title": "Sarapan protein", "repeat": "daily", "date": "", "done_date": ""}
    ]


def test_due_reminders_respects_window_done_and_once():
    now = datetime(2026, 12, 15, 7, 34)
    reminders = [
        {"id": "a", "time": "07:30", "repeat": "daily"},
        {"id": "b", "time": "07:30", "repeat": "daily", "done_date": "2026-12-15"},
        {"id": "c", "time": "07:30", "repeat": "once", "date": "2026-12-14"},
        {"id": "d", "time": "07:10", "repeat": "daily"},
        {"id": "e", "time": "07:35", "repeat": "daily"},
    ]
    assert [r["id"] for r in push.due_reminders(reminders, now)] == ["a"]


def test_run_once_sends_each_reminder_once_and_drops_dead_subscriptions(db, monkeypatch):
    user, _ = db.register("uji@contoh.id", "rahasia123")
    db.save_push_subscription(
        user.id, endpoint="https://push.contoh/a", p256dh="k", auth="a", tz_offset_minutes=420,
        reminders=[{"id": "x", "time": "07:30", "title": "Sarapan", "repeat": "daily"}],
    )
    calls: list[dict] = []
    monkeypatch.setattr(push, "send_push", lambda _s, _sub, payload: calls.append(payload) or "ok")
    utc_now = datetime(2026, 12, 15, 0, 31, tzinfo=timezone.utc)  # 07.31 WIB
    settings = _settings()
    assert push.run_once(settings, db, utc_now) == 1
    assert push.run_once(settings, db, utc_now) == 0  # tidak dikirim dua kali
    assert calls[0]["title"] == "07.30 · Sarapan"

    monkeypatch.setattr(push, "send_push", lambda *_a: "gone")
    next_day = datetime(2026, 12, 16, 0, 31, tzinfo=timezone.utc)
    push.run_once(settings, db, next_day)
    assert db.push_subscriptions() == []


def test_push_endpoints(api):
    assert api().get("/api/v1/push/public-key").status_code == 503
    client = api(vapid_public_key="pub-key", vapid_private_key="priv-key", push_scheduler_enabled=False)
    assert client.get("/api/v1/push/public-key").json() == {"public_key": "pub-key"}
    token = client.post("/api/v1/auth/register", json={"email": "uji@contoh.id", "password": "rahasia123"}).json()["token"]
    headers = {"Authorization": f"Bearer {token}"}
    body = {
        "subscription": {"endpoint": "https://push.contoh/abc", "keys": {"p256dh": "k", "auth": "a"}},
        "tz_offset_minutes": 420,
        "reminders": [{"id": "1", "time": "07.30", "title": "Sarapan"}],
    }
    resp = client.post("/api/v1/push/subscribe", json=body, headers=headers)
    assert resp.status_code == 200 and resp.json()["reminders"] == 1
    insecure = {**body, "subscription": {**body["subscription"], "endpoint": "http://push.contoh/abc"}}
    assert client.post("/api/v1/push/subscribe", json=insecure, headers=headers).status_code == 422
    assert client.post("/api/v1/push/subscribe", json=body).status_code == 401
    client.post("/api/v1/push/unsubscribe", json={"endpoint": "https://push.contoh/abc"}, headers=headers)
    assert backend_main.database.push_subscriptions() == []


# --- YouTube --------------------------------------------------------------------------


def test_parse_search_unescapes_titles_and_skips_non_videos():
    body = {
        "items": [
            {"id": {"videoId": "abc123"}, "snippet": {"title": "Resep Pepes Tahu &amp; Jamur", "channelTitle": "Dapur Kita",
                                                       "thumbnails": {"medium": {"url": "https://i.ytimg.com/a.jpg"}}}},
            {"id": {"channelId": "x"}, "snippet": {"title": "Kanal"}},
        ]
    }
    assert parse_search(body) == [
        {"id": "abc123", "title": "Resep Pepes Tahu & Jamur", "channel": "Dapur Kita", "thumbnail": "https://i.ytimg.com/a.jpg"}
    ]


def test_youtube_endpoint_requires_key_and_login(api):
    assert api().get("/api/v1/youtube/search", params={"q": "resep tahu"}).status_code == 401
    client = api()
    token = client.post("/api/v1/auth/register", json={"email": "uji@contoh.id", "password": "rahasia123"}).json()["token"]
    resp = client.get("/api/v1/youtube/search", params={"q": "resep tahu"}, headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 503


# --- Evaluasi mingguan ----------------------------------------------------------------


def test_weekly_review_is_normalized():
    content = '{"summary": "minggu ini asupanmu stabil", "highlights": ["Protein cukup", "**Aktif 4 hari**"], "focus": "Catat makan malam"}'
    chat = lambda **_k: SimpleNamespace(content=content, provider_used="gemini")  # noqa: E731
    result = coach.generate_weekly_review(chat, {}, days=[{"date": "2026-12-15", "kcal": 1800}], targets={})
    assert result["summary"] == "Minggu ini asupanmu stabil."
    assert result["highlights"] == ["Protein cukup", "Aktif 4 hari"]
    assert result["focus"] == "Catat makan malam."
    with pytest.raises(OpenRouterError):
        coach.normalize_weekly_review({"summary": ""})
