"""Akun dan data pengguna di Supabase. Memakai Supabase palsu di memori, tanpa jaringan."""

from __future__ import annotations

from datetime import date, datetime, timezone
from typing import Any
import uuid

from fastapi.testclient import TestClient
import httpx
import pytest

from backend import main as backend_main
from backend import userdata
from backend.accounts import Database
from backend.config import Settings
from backend.security import RateLimiter
from backend.supabase_accounts import SupabaseAccounts
from backend.supabase_service import SupabaseError, SupabaseService, render_filter
from backend.userdata import UserDataStore

TODAY = date.today().isoformat()
CLOUD_KEY = "sb_secret_testkey_1234567890"


def _settings(**overrides) -> Settings:
    base = dict(
        gemini_api_key="g-test-key",
        openrouter_api_key="",
        supabase_url="https://abc.supabase.co",
        supabase_anon_key="",
        supabase_service_role_key=CLOUD_KEY,
        admin_secret="s" * 24,
        cors_origins=("http://localhost:5173",),
        backend_port=8000,
    )
    base.update(overrides)
    return Settings(**base)


class FakeSupabase:
    """Tiruan kecil PostgREST: cukup untuk filter, urutan, upsert dan hapus yang dipakai backend."""

    enabled = True

    def __init__(self) -> None:
        self.tables: dict[str, list[dict[str, Any]]] = {}
        self.fail = False
        self.calls: list[tuple[str, str]] = []
        self.unique = {
            "app_users": ("email",),
            "app_sessions": ("token_hash",),
        }

    def _rows(self, table: str) -> list[dict[str, Any]]:
        return self.tables.setdefault(table, [])

    def _guard(self, op: str, table: str) -> None:
        self.calls.append((op, table))
        if self.fail:
            raise SupabaseError(f"{table}: HTTP 500", status=500)

    @staticmethod
    def _match(row: dict[str, Any], filters) -> bool:
        for column, op, value in filters:
            have = row.get(column)
            if op == "eq" and have != value:
                return False
            if op == "gt" and not (have is not None and have > value):
                return False
            if op == "gte" and not (have is not None and have >= value):
                return False
            if op == "lt" and not (have is not None and have < value):
                return False
            if op == "in" and have not in value:
                return False
            if op == "not_in" and have in value:
                return False
        return True

    def select(self, table, *, columns="*", filters=(), order=None, limit=None):
        self._guard("select", table)
        rows = [dict(r) for r in self._rows(table) if self._match(r, filters)]
        if order:
            for spec in reversed(order.split(",")):
                column, _, direction = spec.partition(".")
                rows.sort(key=lambda r: (r.get(column) is None, r.get(column)), reverse=direction == "desc")
        if limit is not None:
            rows = rows[:limit]
        if columns != "*":
            wanted = [c.strip() for c in columns.split(",")]
            rows = [{c: r.get(c) for c in wanted} for r in rows]
        return rows

    def insert(self, table, rows, *, returning=False):
        self._guard("insert", table)
        stored = []
        for row in rows:
            new = dict(row)
            keys = self.unique.get(table, ())
            for existing in self._rows(table):
                if keys and all(str(existing.get(k)).lower() == str(new.get(k)).lower() for k in keys):
                    raise SupabaseError(f"{table}: HTTP 409", status=409, code="23505")
            if table == "app_users":
                new.setdefault("id", str(uuid.uuid4()))
                new.setdefault("created_at", datetime.now(timezone.utc).isoformat())
            self._rows(table).append(new)
            stored.append(dict(new))
        return stored if returning else []

    def upsert(self, table, rows, *, on_conflict):
        self._guard("upsert", table)
        keys = on_conflict.split(",")
        for row in rows:
            for existing in self._rows(table):
                if all(existing.get(k) == row.get(k) for k in keys):
                    existing.update(row)
                    break
            else:
                self._rows(table).append(dict(row))

    def delete(self, table, filters):
        self._guard("delete", table)
        if not filters:
            raise SupabaseError("Hapus tanpa filter ditolak.")
        self.tables[table] = [r for r in self._rows(table) if not self._match(r, filters)]
        if table == "profiles":  # ON DELETE CASCADE
            gone = {f[2] for f in filters if f[0] == "id" and f[1] == "eq"}
            for name, rows in self.tables.items():
                if name != "profiles":
                    self.tables[name] = [r for r in rows if r.get("user_id") not in gone]

    def count(self, table):
        self._guard("count", table)
        return len(self._rows(table))


class _NoTelemetry:
    enabled = False


@pytest.fixture()
def fake() -> FakeSupabase:
    return FakeSupabase()


@pytest.fixture()
def cloud(monkeypatch, tmp_path, fake):
    cloud_settings = _settings()
    monkeypatch.setattr(backend_main, "settings", cloud_settings)
    monkeypatch.setattr(backend_main, "supabase_service", _NoTelemetry())
    monkeypatch.setattr(backend_main, "rate_limiter", RateLimiter())
    monkeypatch.setattr(backend_main, "database", Database(tmp_path / "uji.db"))
    monkeypatch.setattr(
        backend_main,
        "_stores",
        {"settings": cloud_settings, "pair": (SupabaseAccounts(fake), UserDataStore(fake))},
    )
    return TestClient(backend_main.app)


def _register(client: TestClient, email: str) -> dict[str, str]:
    resp = client.post("/api/v1/auth/register", json={"email": email, "password": "rahasia123"})
    assert resp.status_code == 201, resp.text
    return {"Authorization": "Bearer " + resp.json()["token"]}


def sample_state() -> dict[str, Any]:
    return {
        "version": 2,
        "profile": {
            "displayName": "Budi",
            "email": "budi@contoh.id",
            "sex": "male",
            "age": 24,
            "heightCm": 170,
            "weightKg": 72.5,
            "targetWeightKg": 66,
            "foodAllergies": ["Kacang", "Seafood"],
            "medicalHistory": ["Maag"],
            "dietPreference": "Vegetarian",
            "activityLevel": "Tinggi",
            "wakeTime": "06:00",
            "busiestTime": "Sore",
            "goal": "Turunkan berat badan",
        },
        "consent": True,
        "onboarded": True,
        "introSeen": True,
        "toursSeen": {"beranda": True, "jadwal": True},
        "celebratedTarget": 66,
        "notificationsEnabled": True,
        "targetCalories": 2100,
        "targetProteinG": 110,
        "medicalVetoTriggered": True,
        "medicalAdjustmentDetail": "Disesuaikan untuk maag",
        "coordinatorBanner": "Rencana siap.",
        "agendaDate": TODAY,
        "agendas": [
            {"id": "a-1", "timeLabel": "07.00", "title": "Sarapan oat", "subtitle": "Nutrisi",
             "agent": "nutrition", "isCompleted": True, "source": "plan"},
            {"id": "a-2", "timeLabel": "16.00", "title": "Jalan santai", "subtitle": "Aktivitas",
             "agent": "fitness", "isCompleted": False, "source": "manual"},
        ],
        "loggedMeals": [
            {"id": "m-1", "name": "Nasi + ayam", "caloriesKcal": 520, "proteinG": 32.5,
             "carbsG": 60, "fatG": 12, "safetyStatus": "caution", "note": "porsi besar",
             "mealType": "Makan siang", "origin": "scan", "loggedDate": TODAY},
        ],
        "weightHistory": [
            {"id": "w-1", "isoDate": "2026-12-10", "dateLabel": "10 Des", "weightKg": 73, "deltaKg": 0},
            {"id": "w-2", "isoDate": "2026-12-17", "dateLabel": "17 Des", "weightKg": 72.5, "deltaKg": -0.5},
        ],
        "activityDates": ["2026-12-16", "2026-12-17"],
        "dailyIntake": {"2026-12-17": {"kcal": 1800, "protein": 90}},
        "aiPlan": {
            "source": "ai",
            "summary": "Rencana aman.",
            "nutrition": ["Oat"],
            "movement": ["Jalan"],
            "habit": [],
            "tracking": [],
            "questions": [],
            "safetyNotes": [],
            "adjustments": [],
            "keywords": {},
            "meals": [{"id": "s-1", "name": "Salad", "caloriesKcal": 300, "proteinG": 20}],
            "generatedAt": "2026-12-17T10:00:00Z",
            "weekly": [
                {"id": "r-1", "title": "Lari", "dayOfWeek": "Senin", "timeLabel": "06.00",
                 "durationMinutes": 30, "icon": "run"},
                {"id": "r-2", "title": "Kekuatan", "dayOfWeek": "Rabu", "timeLabel": "06.00",
                 "durationMinutes": 40, "icon": "strength"},
            ],
        },
        "dailyMeals": {"date": TODAY, "meals": [{"id": "d-1", "name": "Oatmeal", "caloriesKcal": 290, "proteinG": 10}]},
        "workoutPlans": {"senin|lari|30": {"title": "Lari ringan", "exercises": []}},
        "weeklyReview": {"date": TODAY, "summary": "Bagus.", "highlights": ["Konsisten"], "focus": "Protein", "source": "ai"},
    }


# --- Akun ---------------------------------------------------------------------------------


def test_account_flow_stores_only_hash_and_session_hash(cloud, fake):
    headers = _register(cloud, "Ada@Contoh.id")
    user = fake.tables["app_users"][0]
    assert user["email"] == "ada@contoh.id"
    assert user["password_hash"].startswith("scrypt$") and "rahasia123" not in user["password_hash"]
    token = headers["Authorization"].removeprefix("Bearer ")
    stored = fake.tables["app_sessions"][0]
    assert stored["token_hash"] != token and stored["user_id"] == user["id"]
    assert fake.tables["profiles"][0]["id"] == user["id"]

    assert cloud.get("/api/v1/auth/me", headers=headers).json() == {"email": "ada@contoh.id"}
    assert cloud.post("/api/v1/auth/login", json={"email": "ada@contoh.id", "password": "rahasia123"}).status_code == 200
    assert cloud.post("/api/v1/auth/login", json={"email": "ada@contoh.id", "password": "salah-banget"}).status_code == 401
    assert cloud.post("/api/v1/auth/login", json={"email": "nama@contoh.id", "password": "rahasia123"}).status_code == 401
    assert cloud.post("/api/v1/auth/register", json={"email": "ADA@contoh.id", "password": "rahasia123"}).status_code == 409

    assert cloud.post("/api/v1/auth/logout", headers=headers).status_code == 200
    assert cloud.get("/api/v1/auth/me", headers=headers).status_code == 401


def test_supabase_outage_is_503_not_a_forced_logout(cloud, fake):
    headers = _register(cloud, "down@contoh.id")
    # Sesi baru belum ada di cache akun yang lain: matikan Supabase sebelum pengecekan pertama.
    fake_accounts = backend_main._stores["pair"][0]
    fake_accounts._cache.clear()
    fake.fail = True
    assert cloud.get("/api/v1/auth/me", headers=headers).status_code == 503
    assert cloud.post("/api/v1/auth/login", json={"email": "down@contoh.id", "password": "rahasia123"}).status_code == 503
    fake.fail = False
    assert cloud.get("/api/v1/auth/me", headers=headers).status_code == 200


def test_expired_session_is_rejected(cloud, fake):
    headers = _register(cloud, "lama@contoh.id")
    backend_main._stores["pair"][0]._cache.clear()
    fake.tables["app_sessions"][0]["expires_at"] = "2000-01-01T00:00:00+00:00"
    assert cloud.get("/api/v1/auth/me", headers=headers).status_code == 401


# --- Sinkronisasi data --------------------------------------------------------------------


def test_state_roundtrip_across_tables(cloud, fake):
    headers = _register(cloud, "budi@contoh.id")
    empty = cloud.get("/api/v1/me/state", headers=headers).json()
    assert empty == {"state": None, "updated_at": None}

    saved = cloud.put("/api/v1/me/state", json={"state": sample_state()}, headers=headers)
    assert saved.status_code == 200 and saved.json()["ok"] is True

    for table in (
        "profiles", "user_settings", "daily_agendas", "nutrition_logs", "weight_logs", "weekly_routines",
        "daily_intake", "activity_days", "ai_plans", "daily_meals", "workout_plans", "weekly_reviews",
    ):
        assert fake.tables.get(table), f"tabel {table} kosong"
    profile = fake.tables["profiles"][0]
    assert (profile["activity_level"], profile["diet_preference"], profile["busiest_time"]) == (
        "tinggi", "vegetarian", "sore"
    )
    assert profile["food_allergies"] == ["Kacang", "Seafood"] and profile["health_data_consent"] is True

    got = cloud.get("/api/v1/me/state", headers=headers).json()
    assert got["updated_at"] == saved.json()["updated_at"]
    state, original = got["state"], sample_state()
    assert state["profile"]["activityLevel"] == "Tinggi"
    assert state["profile"]["dietPreference"] == "Vegetarian"
    assert state["profile"]["busiestTime"] == "Sore"
    assert state["profile"]["foodAllergies"] == ["Kacang", "Seafood"]
    assert state["profile"]["email"] == "budi@contoh.id"
    for key in (
        "consent", "onboarded", "introSeen", "toursSeen", "celebratedTarget", "notificationsEnabled",
        "targetCalories", "targetProteinG", "medicalVetoTriggered", "medicalAdjustmentDetail",
        "coordinatorBanner", "agendaDate", "agendas", "loggedMeals", "weightHistory", "activityDates",
        "dailyIntake", "aiPlan", "dailyMeals", "workoutPlans", "weeklyReview",
    ):
        assert state[key] == original[key], key


def test_save_prunes_deleted_items_but_keeps_other_days(cloud, fake):
    headers = _register(cloud, "prune@contoh.id")
    state = sample_state()
    cloud.put("/api/v1/me/state", json={"state": state}, headers=headers)

    # Riwayat makan kemarin sudah ada di server. Snapshot hari ini tidak boleh menghapusnya.
    user_id = fake.tables["app_users"][0]["id"]
    fake.tables["nutrition_logs"].append(
        {"user_id": user_id, "logged_date": "2026-01-01", "client_id": "lama", "food_name": "Bubur",
         "calories_kcal": 300, "protein_g": 10, "carbs_g": 0, "fat_g": 0, "position": 0}
    )

    state["agendas"] = state["agendas"][:1]
    state["loggedMeals"] = []
    state["weightHistory"] = state["weightHistory"][1:]
    state["aiPlan"]["weekly"] = state["aiPlan"]["weekly"][:1]
    state["dailyMeals"] = None
    state["workoutPlans"] = {}
    assert cloud.put("/api/v1/me/state", json={"state": state}, headers=headers).status_code == 200

    assert [r["client_id"] for r in fake.tables["daily_agendas"]] == ["a-1"]
    assert [r["client_id"] for r in fake.tables["nutrition_logs"]] == ["lama"]
    assert [r["client_id"] for r in fake.tables["weight_logs"]] == ["w-2"]
    assert [r["client_id"] for r in fake.tables["weekly_routines"]] == ["r-1"]
    assert fake.tables["daily_meals"] == [] and fake.tables["workout_plans"] == []


def test_users_cannot_see_or_overwrite_each_others_data(cloud, fake):
    a = _register(cloud, "a@contoh.id")
    b = _register(cloud, "b@contoh.id")
    cloud.put("/api/v1/me/state", json={"state": sample_state()}, headers=a)

    assert cloud.get("/api/v1/me/state", headers=b).json()["state"] is None

    other = sample_state()
    other["profile"]["displayName"] = "Bukan Budi"
    other["agendas"] = [{"id": "a-1", "timeLabel": "08.00", "title": "Punya B", "agent": "fitness"}]
    cloud.put("/api/v1/me/state", json={"state": other}, headers=b)

    state_a = cloud.get("/api/v1/me/state", headers=a).json()["state"]
    state_b = cloud.get("/api/v1/me/state", headers=b).json()["state"]
    assert state_a["profile"]["displayName"] == "Budi"
    assert [x["title"] for x in state_a["agendas"]] == ["Sarapan oat", "Jalan santai"]
    assert [x["title"] for x in state_b["agendas"]] == ["Punya B"]


def test_state_requires_login_and_user_account(cloud):
    assert cloud.get("/api/v1/me/state").status_code == 401
    assert cloud.put("/api/v1/me/state", json={"state": {}}).status_code == 401
    admin = {"X-Admin-Secret": "s" * 24}
    assert cloud.get("/api/v1/me/state", headers=admin).status_code == 403


def test_state_is_validated_and_clamped(cloud, fake):
    headers = _register(cloud, "nakal@contoh.id")
    state = {
        "profile": {"displayName": "  Nama   Panjang " + "x" * 300, "age": 5, "weightKg": "berat", "sex": "alien",
                    "activityLevel": "ekstrem", "wakeTime": "pagi sekali", "foodAllergies": ["a"] * 100},
        "agendaDate": TODAY,
        "agendas": [
            {"id": 'x"),client_id.not.in.(1', "title": "Judul", "agent": "hacker", "timeLabel": "07.00"},
            {"id": "ok", "title": ""},
            "bukan objek",
        ],
        "weightHistory": [{"id": "w", "isoDate": "bukan-tanggal", "weightKg": 70}, {"id": "w2", "isoDate": "2026-12-01", "weightKg": 9999}],
        "dailyIntake": {"2026-12-01": {"kcal": -5, "protein": 10**9}, "bukan tanggal": {"kcal": 1}},
    }
    assert cloud.put("/api/v1/me/state", json={"state": state}, headers=headers).status_code == 200

    profile = fake.tables["profiles"][0]
    assert len(profile["display_name"]) == 80 and profile["age"] is None and profile["weight_kg"] is None
    assert profile["sex"] == "male" and profile["activity_level"] == "sedang" and profile["wake_time"] == "05:30"
    assert len(profile["food_allergies"]) == 1
    agendas = fake.tables["daily_agendas"]
    assert len(agendas) == 1 and agendas[0]["agent_source"] == "coordinator"
    assert userdata._ID_RE.fullmatch(agendas[0]["client_id"])
    assert fake.tables["weight_logs"] == []  # tanggal rusak dan berat 9999 kg dibuang
    assert [(r["intake_date"], r["calories_kcal"], r["protein_g"]) for r in fake.tables["daily_intake"]] == [
        ("2026-12-01", 0, 5000.0)
    ]


def test_state_rejects_oversized_and_malformed_bodies(cloud):
    headers = _register(cloud, "besar@contoh.id")
    huge = {"state": {"coordinatorBanner": "x" * (userdata.MAX_STATE_BYTES + 10_000)}}
    assert cloud.put("/api/v1/me/state", json=huge, headers=headers).status_code == 413
    assert cloud.put("/api/v1/me/state", content=b"{bukan json", headers=headers).status_code == 422
    assert cloud.put("/api/v1/me/state", json={"state": [1, 2]}, headers=headers).status_code == 422
    too_big_plan = {"state": {"aiPlan": {"summary": "x" * 130_000}}}
    assert cloud.put("/api/v1/me/state", json=too_big_plan, headers=headers).status_code == 422


def test_storage_failure_is_503(cloud, fake):
    headers = _register(cloud, "gagal@contoh.id")
    fake.fail = True
    backend_main._stores["pair"][0]._cache.clear()
    # Cache sesi kosong + Supabase mati: sesi tidak bisa dicek.
    assert cloud.put("/api/v1/me/state", json={"state": sample_state()}, headers=headers).status_code == 503
    fake.fail = False
    assert cloud.get("/api/v1/auth/me", headers=headers).status_code == 200  # isi cache lagi
    fake.fail = True
    assert cloud.put("/api/v1/me/state", json={"state": sample_state()}, headers=headers).status_code == 503
    assert cloud.get("/api/v1/me/state", headers=headers).status_code == 503


def test_delete_state_removes_health_data_but_keeps_account(cloud, fake):
    headers = _register(cloud, "hapus@contoh.id")
    cloud.put("/api/v1/me/state", json={"state": sample_state()}, headers=headers)
    assert cloud.delete("/api/v1/me/state", headers=headers).json() == {"ok": True}

    assert cloud.get("/api/v1/me/state", headers=headers).json()["state"] is None
    for table in ("daily_agendas", "nutrition_logs", "weight_logs", "user_settings", "ai_plans"):
        assert fake.tables[table] == []
    assert fake.tables["app_users"] and len(fake.tables["profiles"]) == 1
    assert cloud.post("/api/v1/auth/login", json={"email": "hapus@contoh.id", "password": "rahasia123"}).status_code == 200


def test_push_subscription_follows_supabase_user_id(cloud, fake, monkeypatch):
    headers = _register(cloud, "push@contoh.id")
    monkeypatch.setattr(backend_main, "settings", _settings(vapid_public_key="pub", vapid_private_key="priv"))
    backend_main._stores["settings"] = backend_main.settings
    body = {"subscription": {"endpoint": "https://push.example/abc", "keys": {"p256dh": "k", "auth": "a"}},
            "tz_offset_minutes": 420, "reminders": [{"id": "x", "time": "07:00", "title": "Sarapan"}]}
    assert cloud.post("/api/v1/push/subscribe", json=body, headers=headers).status_code == 200
    user_id = fake.tables["app_users"][0]["id"]
    assert [s["user_id"] for s in backend_main.database.push_subscriptions()] == [user_id]


def test_admin_overview_counts_supabase_users(cloud, fake):
    _register(cloud, "satu@contoh.id")
    _register(cloud, "dua@contoh.id")
    resp = cloud.get("/api/v1/admin/overview", headers={"X-Admin-Secret": "s" * 24})
    assert resp.status_code == 200 and resp.json()["metrics"]["total_users"] == 2


def test_state_endpoints_report_unavailable_without_supabase(monkeypatch, tmp_path):
    monkeypatch.setattr(backend_main, "settings", _settings(supabase_url="", supabase_service_role_key=""))
    monkeypatch.setattr(backend_main, "rate_limiter", RateLimiter())
    monkeypatch.setattr(backend_main, "database", Database(tmp_path / "uji.db"))
    client = TestClient(backend_main.app)
    token = client.post("/api/v1/auth/register", json={"email": "lokal@contoh.id", "password": "rahasia123"}).json()["token"]
    resp = client.get("/api/v1/me/state", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 503


# --- Klien REST ---------------------------------------------------------------------------


def test_render_filter_quotes_values_and_ops():
    assert render_filter("eq", "a@b.co") == "eq.a@b.co"
    assert render_filter("eq", True) == "eq.true"
    assert render_filter("is", None) == "is.null"
    assert render_filter("in", ["a", 'b"c', "d,e"]) == 'in.("a","b\\"c","d,e")'
    assert render_filter("not_in", []) == "not.in.()"
    with pytest.raises(ValueError):
        render_filter("like", "x")


def _service(handler) -> SupabaseService:
    service = SupabaseService(_settings())
    service._client = httpx.Client(transport=httpx.MockTransport(handler))
    return service


def test_service_sends_new_style_key_in_apikey_header_only():
    seen: dict[str, Any] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["headers"] = dict(request.headers)
        seen["url"] = str(request.url)
        return httpx.Response(200, json=[{"id": "1"}])

    rows = _service(handler).select(
        "app_users",
        columns="id,email",
        filters=[("email", "eq", "a@b.co"), ("created_at", "gt", "2026-01-01"), ("created_at", "lt", "2027-01-01")],
        order="created_at.desc",
        limit=1,
    )
    assert rows == [{"id": "1"}]
    assert seen["headers"]["apikey"] == CLOUD_KEY and "authorization" not in seen["headers"]
    assert "email=eq.a%40b.co" in seen["url"] and "limit=1" in seen["url"]
    assert "created_at=gt.2026-01-01" in seen["url"] and "and=%28created_at.lt.2027-01-01%29" in seen["url"]


def test_service_keeps_bearer_header_for_legacy_jwt_keys():
    seen: dict[str, Any] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen.update(request.headers)
        return httpx.Response(200, json=[])

    service = SupabaseService(_settings(supabase_service_role_key="eyJhbGciOi.payload.signature"))
    service._client = httpx.Client(transport=httpx.MockTransport(handler))
    service.select("profiles")
    assert seen["authorization"] == "Bearer eyJhbGciOi.payload.signature"


def test_service_maps_errors_and_conflicts():
    def conflict(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(409, json={"code": "23505", "message": "duplicate key"})

    with pytest.raises(SupabaseError) as caught:
        _service(conflict).insert("app_users", [{"email": "a@b.co"}])
    assert caught.value.is_conflict

    def down(_request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("tidak terjangkau")

    with pytest.raises(SupabaseError) as unreachable:
        _service(down).select("profiles")
    assert not unreachable.value.is_conflict

    with pytest.raises(SupabaseError):
        _service(lambda _r: httpx.Response(200, json=[])).delete("profiles", [])


def test_service_upsert_and_count():
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(200, json=[], headers={"content-range": "0-0/42"})

    service = _service(handler)
    service.upsert("daily_intake", [{"user_id": "u"}], on_conflict="user_id,intake_date")
    assert seen[0].method == "POST" and "on_conflict=user_id%2Cintake_date" in str(seen[0].url)
    assert "merge-duplicates" in seen[0].headers["prefer"]
    assert service.count("app_users") == 42


# --- Skrip pindah akun --------------------------------------------------------------------


def _load_migration():
    import importlib.util
    from pathlib import Path

    path = Path(__file__).resolve().parents[2] / "scripts" / "migrate_accounts_to_supabase.py"
    spec = importlib.util.spec_from_file_location("migrate_accounts_to_supabase", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_migration_moves_accounts_and_repoints_push(tmp_path, fake):
    migrate = _load_migration().migrate
    db = Database(tmp_path / "lama.db")
    user, _token = db.register("lama@contoh.id", "rahasia123")
    db.save_push_subscription(
        user.id, endpoint="https://push.example/a", p256dh="k", auth="a", tz_offset_minutes=420, reminders=[]
    )

    dry = migrate(db.path, fake, apply=False)
    assert dry == {"users": 1, "created": 1, "existing": 0, "push_updated": 0}
    assert not fake.tables.get("app_users")

    done = migrate(db.path, fake, apply=True)
    assert done == {"users": 1, "created": 1, "existing": 0, "push_updated": 1}
    moved = fake.tables["app_users"][0]
    assert moved["email"] == "lama@contoh.id" and moved["password_hash"].startswith("scrypt$")
    assert db.push_subscriptions()[0]["user_id"] == moved["id"]
    assert fake.tables["profiles"][0]["id"] == moved["id"]

    # Akun yang sudah pindah tetap bisa masuk lewat Supabase dengan sandi yang sama.
    accounts = SupabaseAccounts(fake)
    assert accounts.login("lama@contoh.id", "rahasia123")[0].id == moved["id"]

    again = migrate(db.path, fake, apply=True)
    assert again["created"] == 0 and again["existing"] == 1 and len(fake.tables["app_users"]) == 1