"""Tes hermetik HabitFit: failover gateway, penjaga keamanan, dan endpoint FastAPI.

Tidak ada panggilan jaringan dan tidak membaca API key asli: settings, Supabase, dan coordinator
diganti dengan versi palsu lewat monkeypatch.
"""

from __future__ import annotations

import base64
import json

from fastapi.testclient import TestClient
import pytest

from ai.gemini_client import GeminiError
from ai.habitfit import HabitFitCoordinator
from ai.llm_gateway import LLMGateway
from ai.openrouter_client import ChatResponse, OpenRouterError
from ai.safety import apply_safety_guard, find_allergen_hits, allergen_terms, guard_food_result
from backend import main as backend_main
from backend.accounts import Database, hash_password, verify_password
from backend.config import Settings
from backend.security import RateLimiter

ADMIN_SECRET = "s" * 24
PNG_BYTES = b"\x89PNG\r\n\x1a\n" + b"0" * 64
VALID_BODY = {
    "profile": {
        "age": 22,
        "sex": "male",
        "height_cm": 170,
        "weight_kg": 72,
        "goal": "turunkan berat badan",
        "food_allergies": ["kacang"],
        "medical_history": ["maag"],
    },
    "daily_context": {"available_minutes": 30},
    "privacy": {"health_data_consent": True},
}


class _FailingGeminiClient:
    def chat(self, **_kwargs):
        raise GeminiError("Gemini HTTP 429: rate limit", retryable=True)

    def analyze_food_image(self, **_kwargs):
        raise GeminiError("Gemini Vision HTTP 503: unavailable", retryable=True)


class _FakeOpenRouterClient:
    default_model = "openrouter/free"

    def models_for(self, _env_key: str):
        return ("nvidia/nemotron-3-ultra-550b-a55b:free", "openrouter/free")

    def chat(self, *, system_prompt: str, **_kwargs):
        if "Main Control Agent" in system_prompt:
            payload = {
                "summary": "Rencana harian disusun aman dengan batas maag.",
                "daily_calorie_target_kcal": 2300,
                "daily_protein_target_g": 101,
                "medical_veto_triggered": True,
                "medical_adjustment_note": "Defisit diturunkan ke 300 kkal dan makan 4x sehari.",
                "safety_notes": ["Hindari makanan pedas dan telat makan."],
                "today_plan": {
                    "nutrition": ["Bubur ayam tanpa sambal", "Salad ayam 28g protein"],
                    "movement": ["Jogging ringan 30 menit pukul 06.00"],
                    "habit": ["Minum 8 gelas air", "Tidur sebelum 22.30"],
                },
                "tracking": ["Berat pagi", "Asupan protein"],
                "questions": ["Apakah ada nyeri ulu hati hari ini?"],
            }
            return ChatResponse(
                content=json.dumps(payload),
                model_used="nvidia/nemotron-3-ultra-550b-a55b:free",
                configured_chain=("openrouter/free",),
            )
        return ChatResponse(
            content="Pertimbangan auditabel\n- Menggunakan profil dan batas aman maag.",
            model_used="openrouter/free",
            configured_chain=("openrouter/free",),
        )


class _FakeCoordinator:
    """Pengganti HabitFitCoordinator agar endpoint diuji tanpa LLM."""

    error: Exception | None = None

    def create_daily_plan(self, profile, daily_context):
        if self.error:
            raise self.error
        return {
            "summary": "ok",
            "daily_calorie_target_kcal": 2000,
            "daily_protein_target_g": 90,
            "medical_veto_triggered": False,
            "agent_reasoning": {
                "Medical AI": {
                    "status": "ok",
                    "provider_used": "gemini",
                    "model_used": "fake",
                    "latency_ms": 5,
                    "fallback_triggered": False,
                    "auditable_rationale": "uji",
                }
            },
            "execution_metrics": {"total_ms": 7},
        }

    def analyze_food_photo(self, *, image_bytes, mime_type, profile):
        if self.error:
            raise self.error
        return {
            "food_name": "Nasi tim ayam",
            "calories_kcal": 380,
            "protein_g": 24,
            "is_safe": True,
            "medical_safety_status": "safe",
            "medical_warning": "",
            "provider_used": "gemini",
            "model_used": "fake",
            "latency_ms": 9,
        }


class _DisabledSupabase:
    enabled = False
    calls: list = []

    def insert_rows(self, *_a, **_k):
        return False

    def fetch_rows(self, *_a, **_k):
        return None

    def upload_food_photo(self, *_a, **_k):
        return None


def _settings(**overrides) -> Settings:
    base = dict(
        gemini_api_key="g-test-key",
        openrouter_api_key="",
        supabase_url="",
        supabase_anon_key="",
        supabase_service_role_key="",
        admin_secret=ADMIN_SECRET,
        cors_origins=("http://localhost:5173",),
        backend_port=8000,
        rate_limit_ai_per_minute=3,
        rate_limit_vision_per_minute=20,
        rate_limit_admin_per_minute=50,
        max_image_bytes=2048,
    )
    base.update(overrides)
    return Settings(**base)


@pytest.fixture()
def anon(monkeypatch, tmp_path):
    """Klien tanpa sesi. Database SQLite sementara per tes."""
    monkeypatch.setattr(backend_main, "settings", _settings())
    monkeypatch.setattr(backend_main, "supabase_service", _DisabledSupabase())
    monkeypatch.setattr(backend_main, "rate_limiter", RateLimiter())
    monkeypatch.setattr(backend_main, "database", Database(tmp_path / "uji.db"))
    monkeypatch.setattr(backend_main, "HabitFitCoordinator", _FakeCoordinator)
    _FakeCoordinator.error = None
    backend_main.RECENT_PROVIDER_LOGS.clear()
    backend_main.RECENT_DELIBERATIONS.clear()
    return TestClient(backend_main.app)


@pytest.fixture()
def client(anon):
    """Klien yang sudah masuk (terdaftar dengan akun uji)."""
    resp = anon.post(
        "/api/v1/auth/register", json={"email": "uji@contoh.id", "password": "rahasia123"}
    )
    assert resp.status_code == 201
    anon.headers["Authorization"] = "Bearer " + resp.json()["token"]
    return anon


def _b64(data: bytes) -> str:
    return base64.b64encode(data).decode("ascii")


# --- Gateway & coordinator -------------------------------------------------------------


def test_gateway_fails_over_from_gemini_to_openrouter():
    gateway = LLMGateway(
        gemini_client=_FailingGeminiClient(),  # type: ignore[arg-type]
        openrouter_client=_FakeOpenRouterClient(),  # type: ignore[arg-type]
    )
    resp = gateway.chat(system_prompt="test", user_message="hello")
    assert resp.provider_used == "openrouter"
    assert resp.fallback_triggered is True
    assert "429" in (resp.fallback_reason or "")


def test_coordinator_with_gateway_failover():
    gateway = LLMGateway(
        gemini_client=_FailingGeminiClient(),  # type: ignore[arg-type]
        openrouter_client=_FakeOpenRouterClient(),  # type: ignore[arg-type]
    )
    plan = HabitFitCoordinator(client=gateway).create_daily_plan(
        profile=VALID_BODY["profile"], daily_context={"available_minutes": 30}
    )
    assert plan["daily_calorie_target_kcal"] == 2300
    assert plan["medical_veto_triggered"] is True
    assert plan["fallback_triggered"] is True
    assert plan["safety_adjustments"] == []
    assert len(plan["deliberation_feed"]) == 5


# --- Penjaga keamanan deterministik ----------------------------------------------------


def test_safety_guard_clamps_calories_and_protein_and_flags_veto():
    plan = {"daily_calorie_target_kcal": 600, "daily_protein_target_g": 400, "medical_veto_triggered": False}
    result = apply_safety_guard(plan, {"sex": "female", "weight_kg": 60})
    assert result["daily_calorie_target_kcal"] == 1200
    assert result["daily_protein_target_g"] == 132  # 2.2 g/kg
    assert result["medical_veto_triggered"] is True
    assert len(result["safety_adjustments"]) == 2
    assert "Penjaga keamanan sistem" in result["medical_adjustment_note"]


def test_safety_guard_leaves_safe_plan_untouched():
    plan = {"daily_calorie_target_kcal": 2200, "daily_protein_target_g": 100, "medical_veto_triggered": False}
    result = apply_safety_guard(plan, {"sex": "male", "weight_kg": 72})
    assert result["daily_calorie_target_kcal"] == 2200
    assert result["medical_veto_triggered"] is False
    assert result["safety_adjustments"] == []


def test_safety_guard_removes_allergen_menu_but_keeps_negated_phrase():
    plan = {
        "daily_calorie_target_kcal": 2000,
        "today_plan": {
            "nutrition": ["Gado-gado bumbu kacang", "Salad ayam tanpa kacang", "Nasi + udang goreng"],
        },
    }
    result = apply_safety_guard(plan, {"sex": "male", "weight_kg": 70, "food_allergies": ["Kacang", "Seafood"]})
    assert result["today_plan"]["nutrition"] == ["Salad ayam tanpa kacang"]
    assert result["medical_veto_triggered"] is True


def test_find_allergen_hits_respects_negation():
    terms = allergen_terms(["kacang"])
    assert find_allergen_hits("sambal kacang", terms)
    assert not find_allergen_hits("menu bebas kacang", terms)


def test_food_guard_forces_veto_on_allergen_and_bounds_numbers():
    result = guard_food_result(
        {
            "food_name": "Gado-gado",
            "detected_ingredients": ["bumbu kacang", "tahu"],
            "calories_kcal": 99999,
            "protein_g": "18 g",
            "medical_safety_status": "safe",
            "is_safe": True,
            "medical_warning": "",
        },
        {"food_allergies": ["kacang"]},
    )
    assert result["medical_safety_status"] == "veto"
    assert result["is_safe"] is False
    assert result["calories_kcal"] == 5000
    assert result["protein_g"] == 18.0
    assert "alergi" in result["medical_warning"]


# --- Endpoint --------------------------------------------------------------------------


def test_config_status_is_public(client):
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"
    assert "password" not in resp.text.lower()


def test_consult_requires_health_consent(client):
    body = {**VALID_BODY, "privacy": {"health_data_consent": False}}
    resp = client.post("/api/v1/ai/consult", json=body)
    assert resp.status_code == 403


def test_consult_rejects_invalid_profile(client):
    resp = client.post(
        "/api/v1/ai/consult",
        json={"profile": {"age": 10}, "daily_context": {}, "privacy": {"health_data_consent": True}},
    )
    assert resp.status_code == 422


def test_consult_success_and_telemetry_has_no_user_identity(client):
    resp = client.post("/api/v1/ai/consult", json={**VALID_BODY, "user_id": "attacker-uuid"})
    assert resp.status_code == 200
    assert resp.json()["daily_calorie_target_kcal"] == 2000
    assert all("user_id" not in d for d in backend_main.RECENT_DELIBERATIONS)


def test_consult_is_rate_limited(client):
    codes = [client.post("/api/v1/ai/consult", json=VALID_BODY).status_code for _ in range(4)]
    assert codes == [200, 200, 200, 429]


def test_provider_error_details_are_not_leaked(client):
    _FakeCoordinator.error = OpenRouterError("Gemini HTTP 403: key=AIza-SECRET-VALUE")
    resp = client.post("/api/v1/ai/consult", json=VALID_BODY)
    assert resp.status_code == 503
    assert "SECRET" not in resp.text
    assert "AIza" not in resp.text


# --- Akun & sesi ------------------------------------------------------------------------


def test_register_login_me_logout_flow(anon):
    reg = anon.post("/api/v1/auth/register", json={"email": "  Budi@Contoh.ID ", "password": "sandi-rahasia"})
    assert reg.status_code == 201
    assert reg.json()["email"] == "budi@contoh.id"  # dinormalkan

    login = anon.post("/api/v1/auth/login", json={"email": "BUDI@contoh.id", "password": "sandi-rahasia"})
    assert login.status_code == 200
    token = login.json()["token"]

    me = anon.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200 and me.json() == {"email": "budi@contoh.id"}

    assert anon.post("/api/v1/auth/logout", headers={"Authorization": f"Bearer {token}"}).status_code == 200
    assert anon.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"}).status_code == 401


def test_register_rejects_duplicate_and_invalid_input(anon):
    body = {"email": "a@b.co", "password": "123456"}
    assert anon.post("/api/v1/auth/register", json=body).status_code == 201
    assert anon.post("/api/v1/auth/register", json={**body, "email": "A@B.CO"}).status_code == 409
    assert anon.post("/api/v1/auth/register", json={"email": "bukan-email", "password": "123456"}).status_code == 422
    assert anon.post("/api/v1/auth/register", json={"email": "c@d.co", "password": "123"}).status_code == 422


def test_login_failure_does_not_reveal_whether_email_exists(anon):
    anon.post("/api/v1/auth/register", json={"email": "ada@contoh.id", "password": "123456"})
    wrong_password = anon.post("/api/v1/auth/login", json={"email": "ada@contoh.id", "password": "salah!"})
    unknown_email = anon.post("/api/v1/auth/login", json={"email": "tidakada@contoh.id", "password": "123456"})
    assert wrong_password.status_code == unknown_email.status_code == 401
    assert wrong_password.json() == unknown_email.json()


def test_password_is_stored_hashed_not_plaintext(anon):
    anon.post("/api/v1/auth/register", json={"email": "hash@contoh.id", "password": "kata-sandi-unik-987"})
    import sqlite3

    row = sqlite3.connect(backend_main.database.path).execute(
        "SELECT email, password_hash FROM users"
    ).fetchone()
    assert row[0] == "hash@contoh.id"
    assert "kata-sandi-unik-987" not in row[1]
    assert row[1].startswith("scrypt$")
    assert verify_password("kata-sandi-unik-987", row[1])
    assert not verify_password("kata-sandi-lain", row[1])
    assert hash_password("sama") != hash_password("sama")  # salt acak


def test_auth_endpoints_are_rate_limited(anon, monkeypatch):
    monkeypatch.setattr(backend_main, "settings", _settings(rate_limit_auth_per_minute=3))
    codes = [
        anon.post("/api/v1/auth/login", json={"email": "x@y.co", "password": "123456"}).status_code
        for _ in range(4)
    ]
    assert codes == [401, 401, 401, 429]


def test_ai_endpoints_require_a_session(anon):
    assert anon.post("/api/v1/ai/consult", json=VALID_BODY).status_code == 401
    bad = anon.post("/api/v1/ai/consult", json=VALID_BODY, headers={"Authorization": "Bearer palsu"})
    assert bad.status_code == 401
    vision = anon.post(
        "/api/v1/ai/food-vision-base64",
        json={"image_base64": _b64(PNG_BYTES), "mime_type": "image/png", "profile": {}, "privacy": {"health_data_consent": True}},
    )
    assert vision.status_code == 401


def test_admin_secret_allows_synthetic_consult_without_session(anon):
    resp = anon.post("/api/v1/ai/consult", json=VALID_BODY, headers={"X-Admin-Secret": ADMIN_SECRET})
    assert resp.status_code == 200


def test_food_vision_validates_mime_size_and_base64(client):
    base = {"profile": {}, "privacy": {"health_data_consent": True}}
    wrong_mime = client.post(
        "/api/v1/ai/food-vision-base64",
        json={**base, "image_base64": _b64(PNG_BYTES), "mime_type": "application/pdf"},
    )
    assert wrong_mime.status_code == 415

    too_big = client.post(
        "/api/v1/ai/food-vision-base64",
        json={**base, "image_base64": _b64(b"0" * 5000), "mime_type": "image/png"},
    )
    assert too_big.status_code == 413

    bad_b64 = client.post(
        "/api/v1/ai/food-vision-base64",
        json={**base, "image_base64": "bukan-base64!!!", "mime_type": "image/png"},
    )
    assert bad_b64.status_code == 422

    no_consent = client.post(
        "/api/v1/ai/food-vision-base64",
        json={"image_base64": _b64(PNG_BYTES), "mime_type": "image/png", "profile": {}},
    )
    assert no_consent.status_code == 403


def test_food_vision_success(client):
    resp = client.post(
        "/api/v1/ai/food-vision-base64",
        json={
            "image_base64": "data:image/png;base64," + _b64(PNG_BYTES),
            "mime_type": "image/png",
            "profile": {},
            "privacy": {"health_data_consent": True},
        },
    )
    assert resp.status_code == 200
    assert resp.json()["food_name"] == "Nasi tim ayam"


def test_admin_disabled_without_real_secret(monkeypatch, client):
    monkeypatch.setattr(backend_main, "settings", _settings(admin_secret="change-this-admin-secret"))
    resp = client.get("/api/v1/admin/overview", headers={"X-Admin-Secret": "change-this-admin-secret"})
    assert resp.status_code == 503


def test_admin_requires_correct_secret(client):
    assert client.get("/api/v1/admin/overview").status_code == 403
    assert client.get("/api/v1/admin/overview", headers={"X-Admin-Secret": "salah"}).status_code == 403

    ok = client.get("/api/v1/admin/overview", headers={"X-Admin-Secret": ADMIN_SECRET})
    assert ok.status_code == 200
    data = ok.json()
    assert "metrics" in data and "config" in data
