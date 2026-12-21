"""HabitFit AI FastAPI Backend: Multi-Agent Orchestration, Food Vision, and Admin Telemetry."""

from __future__ import annotations

import base64
import binascii
from collections import deque
from datetime import datetime, timezone
from functools import lru_cache
import json
import logging
from typing import Any

from fastapi import BackgroundTasks, Depends, FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware

from ai.habitfit import HabitFitCoordinator
from ai.input_contract import InputValidationError, validate_payload
from ai.openrouter_client import OpenRouterError

from .config import ALLOWED_IMAGE_MIME_TYPES, get_settings
from .accounts import AccountError, Database, User
from .push import PushScheduler, sanitize_reminders, send_push
from .schemas import (
    AuthResponse,
    ChatRequest,
    ConfigStatusResponse,
    ConsultationRequest,
    Credentials,
    DailyMealsRequest,
    FoodVisionBase64Request,
    PantryRequest,
    PushSubscribeRequest,
    PushUnsubscribeRequest,
    SingleAgentConsultationRequest,
    SynthesizeConsultationRequest,
    WeeklyReviewRequest,
    WorkoutRequest,
)
from .youtube import YouTubeError, YouTubeSearch
from .security import AuthUser, RateLimiter, authorize_admin, client_key
from .supabase_accounts import SupabaseAccounts
from .supabase_service import SupabaseError, SupabaseService
from .userdata import MAX_STATE_BYTES, StateError, UserDataStore

logger = logging.getLogger("habitfit.api")

settings = get_settings()
supabase_service = SupabaseService(settings)
rate_limiter = RateLimiter()
# SQLite lokal: langganan Web Push, dan akun cadangan bila Supabase belum diisi (mode laptop).
database = Database(settings.db_path)

if settings.admin_secret_is_weak:
    logger.warning("HABITFIT_ADMIN_SECRET kurang dari 16 karakter. Gunakan nilai acak yang lebih panjang.")

# In-memory telemetry buffer so the Admin Dashboard works out-of-the-box even before Supabase is linked.
RECENT_PROVIDER_LOGS: deque[dict[str, Any]] = deque(maxlen=100)
RECENT_DELIBERATIONS: deque[dict[str, Any]] = deque(maxlen=50)

app = FastAPI(
    title="HabitFit AI Backend",
    description="Multi-Agent System API (Gemini Primary + OpenRouter Fallback + Supabase)",
    version="1.1.0",
)

# Autentikasi memakai header Authorization (bukan cookie), jadi credentials tidak diperlukan.
# Origin produksi diset lewat BACKEND_CORS_ORIGINS. Port localhost apa pun diizinkan untuk dev.
app.add_middleware(
    CORSMiddleware,
    allow_origins=list(settings.cors_origins),
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Admin-Secret"],
)


if not settings.supabase_service_configured:
    logger.warning(
        "Supabase belum diisi (SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY): akun memakai SQLite lokal "
        "dan data pengguna tidak disinkronkan ke server."
    )

# Akun dan data pengguna di Supabase. Dibangun ulang bila `settings` diganti (tes).
_stores: dict[str, Any] = {"settings": None, "pair": None}


def _supabase_stores() -> tuple[SupabaseAccounts, UserDataStore] | None:
    if not settings.supabase_service_configured:
        return None
    if _stores["settings"] is not settings:
        service = supabase_service if getattr(supabase_service, "settings", None) is settings else SupabaseService(settings)
        _stores["pair"] = (SupabaseAccounts(service), UserDataStore(service))
        _stores["settings"] = settings
    return _stores["pair"]


def account_store() -> Any:
    """Akun di Supabase bila dikonfigurasi, jika tidak SQLite lokal."""
    pair = _supabase_stores()
    return pair[0] if pair else database


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _bearer_token(request: Request) -> str | None:
    scheme, _, token = request.headers.get("authorization", "").partition(" ")
    return token.strip() if scheme.lower() == "bearer" and token.strip() else None


def _session_user(token: str | None) -> User | None:
    if not token:
        return None
    try:
        return account_store().user_for_token(token)
    except AccountError as error:
        raise HTTPException(status_code=error.status_code, detail=error.message) from error


def current_user(request: Request) -> AuthUser:
    """Endpoint AI wajib memakai sesi login. Dashboard admin boleh memakai X-Admin-Secret."""
    if request.headers.get("x-admin-secret"):
        authorize_admin(request, settings)
        return AuthUser()
    user = _session_user(_bearer_token(request))
    if user is None:
        raise HTTPException(
            status_code=401,
            detail="Masuk dulu untuk memakai fitur AI.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return AuthUser(user_id=str(user.id), email=user.email)


def _limit(request: Request, user: AuthUser, *, scope: str, per_minute: int) -> None:
    who = f"user:{user.user_id}" if user.user_id else client_key(request)
    rate_limiter.check(f"{scope}:{who}", limit=per_minute)


def _require_consent(privacy: dict[str, Any]) -> None:
    if privacy.get("health_data_consent") is not True:
        raise HTTPException(
            status_code=403,
            detail="Izin pengolahan data kesehatan diperlukan sebelum memakai fitur AI.",
        )


def _ai_unavailable(error: Exception) -> HTTPException:
    """Jangan bocorkan detail provider ke klien. Detail lengkap hanya masuk log server."""
    logger.warning("Provider AI gagal: %s", error)
    if not (settings.gemini_configured or settings.openrouter_configured):
        return HTTPException(status_code=503, detail="Layanan AI belum dikonfigurasi di server.")
    return HTTPException(
        status_code=503, detail="Layanan AI sementara tidak tersedia. Coba lagi beberapa saat."
    )


def _record_plan_telemetry(
    plan: dict[str, Any],
    *,
    profile: dict[str, Any],
) -> list[dict[str, Any]]:
    created_at = _now_iso()
    reasoning = plan.get("agent_reasoning", {})
    provider_rows: list[dict[str, Any]] = []
    for agent_name, details in reasoning.items():
        row = {
            "agent_name": agent_name,
            "provider": details.get("provider_used") or "unknown",
            "model_used": details.get("model_used") or "unknown",
            "status": details.get("status") or "ok",
            "latency_ms": details.get("latency_ms") or 0,
            "fallback_triggered": bool(details.get("fallback_triggered", False)),
            "created_at": created_at,
        }
        RECENT_PROVIDER_LOGS.appendleft(row)
        provider_rows.append(row)

    # Buffer admin hanya berisi metrik agregat, tanpa data kesehatan pengguna.
    deliberation_record = {
        "goal": profile.get("goal"),
        "daily_calorie_target_kcal": plan.get("daily_calorie_target_kcal"),
        "daily_protein_target_g": plan.get("daily_protein_target_g"),
        "medical_veto_triggered": bool(plan.get("medical_veto_triggered", False)),
        "medical_adjustment_note": plan.get("medical_adjustment_note", ""),
        "summary": plan.get("summary", ""),
        "fallback_triggered": bool(plan.get("fallback_triggered", False)),
        "total_ms": plan.get("execution_metrics", {}).get("total_ms", 0),
        "created_at": created_at,
    }
    RECENT_DELIBERATIONS.appendleft(deliberation_record)
    return provider_rows


def _get_config_status() -> ConfigStatusResponse:
    return ConfigStatusResponse(
        status="ok",
        gemini_configured=settings.gemini_configured,
        openrouter_configured=settings.openrouter_configured,
        supabase_configured=settings.supabase_configured,
        ai_ready=settings.gemini_configured or settings.openrouter_configured,
    )


@app.get("/health")
@app.get("/api/v1/config/status", response_model=ConfigStatusResponse)
def get_config_status() -> ConfigStatusResponse:
    return _get_config_status()


@app.post("/api/v1/auth/register", response_model=AuthResponse, status_code=201)
def register(body: Credentials, request: Request) -> AuthResponse:
    rate_limiter.check(f"auth:{client_key(request)}", limit=settings.rate_limit_auth_per_minute)
    try:
        user, token = account_store().register(body.email, body.password)
    except AccountError as error:
        raise HTTPException(status_code=error.status_code, detail=error.message) from error
    return AuthResponse(token=token, email=user.email)


@app.post("/api/v1/auth/login", response_model=AuthResponse)
def login(body: Credentials, request: Request) -> AuthResponse:
    rate_limiter.check(f"auth:{client_key(request)}", limit=settings.rate_limit_auth_per_minute)
    try:
        user, token = account_store().login(body.email, body.password)
    except AccountError as error:
        raise HTTPException(status_code=error.status_code, detail=error.message) from error
    return AuthResponse(token=token, email=user.email)


@app.post("/api/v1/auth/logout")
def logout(request: Request) -> dict[str, bool]:
    token = _bearer_token(request)
    if token:
        account_store().logout(token)
    return {"ok": True}


# --- Web Push -----------------------------------------------------------------------

push_scheduler = PushScheduler(settings, database)


@app.on_event("startup")
def _start_push_scheduler() -> None:
    if settings.push_configured and settings.push_scheduler_enabled:
        push_scheduler.settings = settings
        push_scheduler.database = database
        push_scheduler.start()


@app.on_event("shutdown")
def _stop_push_scheduler() -> None:
    push_scheduler.stop()


def _push_user_id(user: AuthUser) -> str:
    if not user.user_id:
        raise HTTPException(status_code=403, detail="Notifikasi butuh akun pengguna.")
    return user.user_id


@app.get("/api/v1/push/public-key")
def push_public_key() -> dict[str, str]:
    if not settings.push_configured:
        raise HTTPException(status_code=503, detail="Notifikasi push belum diaktifkan di server.")
    return {"public_key": settings.vapid_public_key}


@app.post("/api/v1/push/subscribe")
def push_subscribe(
    body: PushSubscribeRequest, request: Request, user: AuthUser = Depends(current_user)
) -> dict[str, Any]:
    """Simpan langganan push perangkat ini beserta daftar pengingat agendanya (dipanggil ulang saat agenda berubah)."""
    if not settings.push_configured:
        raise HTTPException(status_code=503, detail="Notifikasi push belum diaktifkan di server.")
    _limit(request, user, scope="push", per_minute=30)
    if not body.subscription.endpoint.startswith("https://"):
        raise HTTPException(status_code=422, detail="Alamat langganan push tidak valid.")
    reminders = sanitize_reminders(body.reminders)
    database.save_push_subscription(
        _push_user_id(user),
        endpoint=body.subscription.endpoint,
        p256dh=body.subscription.keys.p256dh,
        auth=body.subscription.keys.auth,
        tz_offset_minutes=body.tz_offset_minutes,
        reminders=reminders,
    )
    return {"ok": True, "reminders": len(reminders)}


@app.post("/api/v1/push/unsubscribe")
def push_unsubscribe(body: PushUnsubscribeRequest, user: AuthUser = Depends(current_user)) -> dict[str, bool]:
    database.delete_push_subscription(body.endpoint, _push_user_id(user))
    return {"ok": True}


@app.post("/api/v1/push/test")
def push_test(request: Request, user: AuthUser = Depends(current_user)) -> dict[str, Any]:
    if not settings.push_configured:
        raise HTTPException(status_code=503, detail="Notifikasi push belum diaktifkan di server.")
    _limit(request, user, scope="push-test", per_minute=5)
    sent = 0
    for sub in database.push_subscriptions(_push_user_id(user)):
        result = send_push(
            settings,
            sub,
            {"title": "Tes notifikasi", "body": "Notifikasi HabitFit berfungsi di perangkat ini.", "tag": "habitfit-test", "url": "/"},
        )
        if result == "gone":
            database.delete_push_subscription(str(sub["endpoint"]))
        sent += result == "ok"
    return {"ok": sent > 0, "sent": sent}


# --- Video tutorial YouTube ------------------------------------------------------------

youtube_search = YouTubeSearch()


@app.get("/api/v1/youtube/search")
def search_youtube(q: str, request: Request, user: AuthUser = Depends(current_user)) -> dict[str, Any]:
    if not settings.youtube_configured:
        raise HTTPException(status_code=503, detail="Video di dalam aplikasi belum diaktifkan.")
    query = " ".join(q.split())[:100]
    if len(query) < 2:
        raise HTTPException(status_code=422, detail="Kata kunci terlalu pendek.")
    _limit(request, user, scope="youtube", per_minute=20)
    try:
        return {"videos": youtube_search.search(query, settings.youtube_api_key)}
    except YouTubeError as error:
        raise HTTPException(status_code=503, detail="Video sedang tidak bisa dimuat.") from error


@app.get("/api/v1/auth/me")
def me(request: Request) -> dict[str, str]:
    user = _session_user(_bearer_token(request))
    if user is None:
        raise HTTPException(status_code=401, detail="Sesi tidak valid atau sudah berakhir.")
    return {"email": user.email}


# --- Data pengguna (disimpan di Supabase) -----------------------------------------------


def _user_data(user: AuthUser) -> tuple[UserDataStore, str, str]:
    pair = _supabase_stores()
    if pair is None:
        raise HTTPException(status_code=503, detail="Penyimpanan data di server belum aktif.")
    if not user.user_id or not user.email:
        raise HTTPException(status_code=403, detail="Data pengguna butuh akun.")
    return pair[1], user.user_id, user.email


def _storage_unavailable(error: SupabaseError) -> HTTPException:
    logger.warning("Penyimpanan data pengguna gagal: %s", error)
    return HTTPException(status_code=503, detail="Data belum bisa disimpan di server. Coba lagi nanti.")


@app.get("/api/v1/me/state")
def get_my_state(request: Request, user: AuthUser = Depends(current_user)) -> dict[str, Any]:
    """Snapshot data pengguna terakhir. `state` kosong bila belum pernah disimpan."""
    store, user_id, _email = _user_data(user)
    _limit(request, user, scope="state-read", per_minute=60)
    try:
        state, updated_at = store.load(user_id)
    except SupabaseError as error:
        raise _storage_unavailable(error) from error
    return {"state": state, "updated_at": updated_at}


@app.put("/api/v1/me/state")
async def put_my_state(request: Request, user: AuthUser = Depends(current_user)) -> dict[str, Any]:
    """Simpan snapshot data pengguna (profil, jadwal, nutrisi, berat, rencana AI)."""
    store, user_id, email = _user_data(user)
    _limit(request, user, scope="state-write", per_minute=60)
    limit = MAX_STATE_BYTES + 4096
    length = request.headers.get("content-length", "")
    if not length.isdigit() or int(length) > limit:
        raise HTTPException(status_code=413, detail="Data terlalu besar.")
    raw = await request.body()
    if len(raw) > limit:
        raise HTTPException(status_code=413, detail="Data terlalu besar.")
    try:
        payload = json.loads(raw)
    except ValueError as error:
        raise HTTPException(status_code=422, detail="Data tidak valid.") from error
    state = payload.get("state") if isinstance(payload, dict) else None
    try:
        updated_at = await run_in_threadpool(store.save, user_id, email, state)
    except StateError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    except SupabaseError as error:
        raise _storage_unavailable(error) from error
    return {"ok": True, "updated_at": updated_at}


@app.delete("/api/v1/me/state")
def delete_my_state(request: Request, user: AuthUser = Depends(current_user)) -> dict[str, bool]:
    """Hapus semua data kesehatan pengguna di server. Akun (email dan sandi) tetap ada."""
    store, user_id, email = _user_data(user)
    _limit(request, user, scope="state-delete", per_minute=10)
    try:
        store.delete_all(user_id, email)
    except SupabaseError as error:
        raise _storage_unavailable(error) from error
    return {"ok": True}


@app.post("/api/v1/ai/consult")
@app.post("/api/v1/ai/deliberate")
def consult_multi_agent(
    req: ConsultationRequest,
    request: Request,
    background: BackgroundTasks,
    user: AuthUser = Depends(current_user),
) -> dict[str, Any]:
    _limit(request, user, scope="ai", per_minute=settings.rate_limit_ai_per_minute)
    _require_consent(req.privacy)

    raw_payload = {
        "profile": req.profile,
        "daily_context": req.daily_context,
        "privacy": req.privacy,
    }
    try:
        validated = validate_payload(raw_payload)
    except InputValidationError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error

    try:
        coordinator = HabitFitCoordinator()
        plan = coordinator.create_daily_plan(
            profile=validated["profile"],
            daily_context=validated["daily_context"],
        )
    except OpenRouterError as error:
        raise _ai_unavailable(error) from error

    provider_rows = _record_plan_telemetry(plan, profile=validated["profile"])
    # Telemetri opsional ke Supabase dikirim di latar belakang agar server yang lambat/mati
    # tidak menunda jawaban ke pengguna. Tidak ada data pengguna di dalamnya.
    if supabase_service.enabled:
        background.add_task(supabase_service.insert_rows, "ai_provider_logs", provider_rows)

    return plan


@app.post("/api/v1/ai/consult/agent")
def consult_single_agent(
    req: SingleAgentConsultationRequest,
    request: Request,
    user: AuthUser = Depends(current_user),
) -> dict[str, Any]:
    """Jalankan satu agen spesialis secara terpisah agar UI bisa menampilkan hasil bertahap."""
    _limit(
        request,
        user,
        scope="ai_step",
        per_minute=max(settings.rate_limit_ai_per_minute * 8, 48),
    )
    _require_consent(req.privacy)

    raw_payload = {
        "profile": req.profile,
        "daily_context": req.daily_context,
        "privacy": req.privacy,
    }
    try:
        validated = validate_payload(raw_payload)
    except InputValidationError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error

    # Pertahankan medical_safety_boundary yang dikirim klien dari hasil Medical AI.
    daily_context = dict(validated["daily_context"])
    if isinstance(req.daily_context.get("medical_safety_boundary"), str):
        daily_context["medical_safety_boundary"] = req.daily_context["medical_safety_boundary"]

    try:
        coordinator = HabitFitCoordinator()
        return coordinator.consult_single_agent(
            agent_key=req.agent,
            profile=validated["profile"],
            daily_context=daily_context,
        )
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    except OpenRouterError as error:
        raise _ai_unavailable(error) from error


@app.post("/api/v1/ai/consult/synthesize")
def synthesize_consultation(
    req: SynthesizeConsultationRequest,
    request: Request,
    background: BackgroundTasks,
    user: AuthUser = Depends(current_user),
) -> dict[str, Any]:
    """Sintesis rencana harian akhir dari hasil 5 agen spesialis."""
    _limit(
        request,
        user,
        scope="ai_step",
        per_minute=max(settings.rate_limit_ai_per_minute * 8, 48),
    )
    _require_consent(req.privacy)

    raw_payload = {
        "profile": req.profile,
        "daily_context": req.daily_context,
        "privacy": req.privacy,
    }
    try:
        validated = validate_payload(raw_payload)
    except InputValidationError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error

    try:
        coordinator = HabitFitCoordinator()
        plan = coordinator.synthesize_plan(
            profile=validated["profile"],
            daily_context=validated["daily_context"],
            specialist_items=req.specialist_results,
        )
    except OpenRouterError as error:
        raise _ai_unavailable(error) from error

    provider_rows = _record_plan_telemetry(plan, profile=validated["profile"])
    if supabase_service.enabled:
        background.add_task(supabase_service.insert_rows, "ai_provider_logs", provider_rows)

    return plan


def _validated_profile(profile: dict[str, Any]) -> dict[str, Any]:
    try:
        return validate_payload({"profile": profile, "daily_context": {}})["profile"]
    except InputValidationError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.post("/api/v1/ai/workout")
def generate_workout(
    req: WorkoutRequest,
    request: Request,
    user: AuthUser = Depends(current_user),
) -> dict[str, Any]:
    """Sesi latihan terpandu (gerakan, timer, kata kunci tutorial YouTube) dari Fitness AI."""
    _limit(request, user, scope="coach", per_minute=settings.rate_limit_ai_per_minute)
    _require_consent(req.privacy)
    profile = _validated_profile(req.profile)
    try:
        return HabitFitCoordinator().generate_workout(routine=req.routine, profile=profile)
    except OpenRouterError as error:
        raise _ai_unavailable(error) from error


@app.post("/api/v1/ai/weekly-review")
def generate_weekly_review(
    req: WeeklyReviewRequest,
    request: Request,
    user: AuthUser = Depends(current_user),
) -> dict[str, Any]:
    """Evaluasi mingguan dari Progress AI berdasarkan 7 hari terakhir pengguna."""
    _limit(request, user, scope="coach", per_minute=settings.rate_limit_ai_per_minute)
    _require_consent(req.privacy)
    profile = _validated_profile(req.profile)
    try:
        return HabitFitCoordinator().generate_weekly_review(
            profile=profile, days=req.days, targets=req.targets
        )
    except OpenRouterError as error:
        raise _ai_unavailable(error) from error


@app.post("/api/v1/ai/daily-meals")
def generate_daily_meals(
    req: DailyMealsRequest,
    request: Request,
    user: AuthUser = Depends(current_user),
) -> dict[str, Any]:
    """Menu harian dari Nutrition AI beserta kata kunci video resep YouTube."""
    _limit(request, user, scope="coach", per_minute=settings.rate_limit_ai_per_minute)
    _require_consent(req.privacy)
    profile = _validated_profile(req.profile)
    try:
        return HabitFitCoordinator().generate_daily_meals(
            profile=profile, date=req.date, targets=req.targets, avoid=req.avoid
        )
    except OpenRouterError as error:
        raise _ai_unavailable(error) from error


def _validate_image(image_bytes: bytes, mime_type: str) -> str:
    mime = (mime_type or "").split(";")[0].strip().lower()
    if mime not in ALLOWED_IMAGE_MIME_TYPES:
        raise HTTPException(status_code=415, detail="Format gambar harus JPEG, PNG, WebP, atau HEIC.")
    if not image_bytes:
        raise HTTPException(status_code=400, detail="File foto makanan kosong.")
    if len(image_bytes) > settings.max_image_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"Ukuran foto melebihi batas {settings.max_image_bytes // (1024 * 1024)} MB.",
        )
    return mime


def _log_vision(result: dict[str, Any], background: BackgroundTasks) -> None:
    log_entry = {
        "agent_name": "Nutrition Vision AI",
        "provider": result.get("provider_used", "gemini"),
        "model_used": result.get("model_used", "unknown"),
        "status": "ok",
        "latency_ms": result.get("latency_ms", 0),
        "fallback_triggered": bool(result.get("fallback_triggered", False)),
        "created_at": _now_iso(),
    }
    RECENT_PROVIDER_LOGS.appendleft(log_entry)
    if supabase_service.enabled:
        background.add_task(supabase_service.insert_rows, "ai_provider_logs", [log_entry])


def _decode_image_b64(image_base64: str, mime_type: str) -> tuple[bytes, str]:
    raw_b64 = image_base64.split(",", 1)[-1].strip()
    # Tolak sebelum decode: 4 karakter base64 menjadi 3 byte.
    if len(raw_b64) > (settings.max_image_bytes * 4) // 3 + 8:
        raise HTTPException(
            status_code=413,
            detail=f"Ukuran foto melebihi batas {settings.max_image_bytes // (1024 * 1024)} MB.",
        )
    try:
        image_bytes = base64.b64decode(raw_b64, validate=True)
    except (binascii.Error, ValueError) as error:
        raise HTTPException(status_code=422, detail="Base64 gambar tidak valid.") from error
    return image_bytes, _validate_image(image_bytes, mime_type)


@app.post("/api/v1/ai/pantry-meals")
def generate_pantry_meals(
    req: PantryRequest,
    request: Request,
    user: AuthUser = Depends(current_user),
) -> dict[str, Any]:
    """Siapkan Menu: saran masakan dari foto isi dapur atau bahan yang diketik pengguna."""
    has_image = bool(req.image_base64)
    if not has_image and not any(item.strip() for item in req.ingredients):
        raise HTTPException(status_code=422, detail="Foto dapur atau isi minimal satu bahan.")
    scope = "vision" if has_image else "coach"
    per_minute = settings.rate_limit_vision_per_minute if has_image else settings.rate_limit_ai_per_minute
    _limit(request, user, scope=scope, per_minute=per_minute)
    _require_consent(req.privacy)
    profile = _validated_profile(req.profile)
    image_bytes, mime_type = (
        _decode_image_b64(req.image_base64 or "", req.mime_type) if has_image else (None, "image/jpeg")
    )
    try:
        result = HabitFitCoordinator().generate_pantry_meals(
            profile=profile,
            ingredients=[item[:40] for item in req.ingredients],
            targets=req.targets,
            image_bytes=image_bytes,
            mime_type=mime_type,
        )
    except OpenRouterError as error:
        raise _ai_unavailable(error) from error
    # Foto dapur tidak disimpan: hanya dianalisis lalu dibuang.
    return result


@app.post("/api/v1/ai/chat")
def chat_rag(
    req: ChatRequest,
    request: Request,
    user: AuthUser = Depends(current_user),
) -> dict[str, Any]:
    """Chatbot RAG dengan data kesehatan pengguna & guardrail anti-injection."""
    _limit(
        request,
        user,
        scope="chat",
        per_minute=max(settings.rate_limit_ai_per_minute * 4, 30),
    )
    _require_consent(req.privacy)
    profile = _validated_profile(req.profile)
    try:
        coordinator = HabitFitCoordinator()
        return coordinator.chat_with_rag(
            message=req.message,
            history=req.history,
            profile=profile,
            user_context=req.user_context,
        )
    except OpenRouterError as error:
        raise _ai_unavailable(error) from error


@app.post("/api/v1/ai/food-vision")
async def analyze_food_vision_multipart(
    request: Request,
    background: BackgroundTasks,
    image: UploadFile = File(...),
    profile_json: str = Form(default="{}"),
    consent: bool = Form(default=False),
    user: AuthUser = Depends(current_user),
) -> dict[str, Any]:
    _limit(request, user, scope="vision", per_minute=settings.rate_limit_vision_per_minute)
    _require_consent({"health_data_consent": consent})
    image_bytes = await image.read(settings.max_image_bytes + 1)
    mime_type = _validate_image(image_bytes, image.content_type or "")
    try:
        profile = json.loads(profile_json) if profile_json else {}
        if not isinstance(profile, dict):
            raise ValueError("profile_json harus objek")
    except (json.JSONDecodeError, ValueError) as error:
        raise HTTPException(status_code=422, detail="profile_json tidak valid.") from error

    try:
        result = HabitFitCoordinator().analyze_food_photo(
            image_bytes=image_bytes,
            mime_type=mime_type,
            profile=profile,
        )
    except OpenRouterError as error:
        raise _ai_unavailable(error) from error

    # Foto tidak disimpan: hanya dianalisis lalu dibuang.
    result["photo_url"] = None
    _log_vision(result, background)
    return result


@app.post("/api/v1/ai/food-vision-base64")
def analyze_food_vision_base64(
    req: FoodVisionBase64Request,
    request: Request,
    background: BackgroundTasks,
    user: AuthUser = Depends(current_user),
) -> dict[str, Any]:
    _limit(request, user, scope="vision", per_minute=settings.rate_limit_vision_per_minute)
    _require_consent(req.privacy)

    raw_b64 = req.image_base64.split(",", 1)[-1].strip()
    # Tolak sebelum decode: 4 karakter base64 menjadi 3 byte.
    if len(raw_b64) > (settings.max_image_bytes * 4) // 3 + 8:
        raise HTTPException(
            status_code=413,
            detail=f"Ukuran foto melebihi batas {settings.max_image_bytes // (1024 * 1024)} MB.",
        )
    try:
        image_bytes = base64.b64decode(raw_b64, validate=True)
    except (binascii.Error, ValueError) as error:
        raise HTTPException(status_code=422, detail="Base64 gambar tidak valid.") from error
    mime_type = _validate_image(image_bytes, req.mime_type)

    try:
        result = HabitFitCoordinator().analyze_food_photo(
            image_bytes=image_bytes,
            mime_type=mime_type,
            profile=req.profile,
        )
    except OpenRouterError as error:
        raise _ai_unavailable(error) from error

    result["photo_url"] = None
    _log_vision(result, background)
    return result


@app.get("/api/v1/admin/overview")
def admin_overview(request: Request) -> dict[str, Any]:
    rate_limiter.check(
        f"admin:{client_key(request)}", limit=settings.rate_limit_admin_per_minute
    )
    authorize_admin(request, settings)

    logs = list(RECENT_PROVIDER_LOGS)
    deliberations = list(RECENT_DELIBERATIONS)
    profiles: list[dict[str, Any]] = []

    if supabase_service.enabled:
        db_logs = supabase_service.fetch_rows("ai_provider_logs", order="created_at.desc", limit=100)
        db_delibs = supabase_service.fetch_rows(
            "agent_deliberations",
            select="id,summary,daily_calorie_target_kcal,daily_protein_target_g,"
            "medical_veto_triggered,medical_adjustment_note,execution_metrics,created_at",
            order="created_at.desc",
            limit=50,
        )
        # Data admin hanya memuat metadata akun. Riwayat medis dan alergi tidak diekspos.
        db_profiles = supabase_service.fetch_rows(
            "profiles", select="id,display_name,created_at", limit=100
        )
        if db_logs is not None:
            logs = db_logs
        if db_delibs is not None:
            deliberations = db_delibs
        if db_profiles is not None:
            profiles = db_profiles

    total_calls = len(logs)
    gemini_calls = sum(1 for l in logs if l.get("provider") == "gemini")
    openrouter_calls = sum(1 for l in logs if l.get("provider") == "openrouter")
    fallback_count = sum(1 for l in logs if l.get("fallback_triggered"))
    veto_count = sum(1 for d in deliberations if d.get("medical_veto_triggered"))
    avg_latency = (
        round(sum(int(l.get("latency_ms") or 0) for l in logs) / total_calls)
        if total_calls
        else 0
    )

    return {
        "config": _get_config_status().model_dump(),
        "metrics": {
            "total_users": account_store().count_users(),
            "total_deliberations": len(deliberations),
            "total_agent_calls": total_calls,
            "gemini_calls": gemini_calls,
            "openrouter_calls": openrouter_calls,
            "fallback_count": fallback_count,
            "medical_veto_count": veto_count,
            "avg_latency_ms": avg_latency,
        },
        "recent_deliberations": deliberations[:15],
        "recent_logs": logs[:30],
        "users": [{"display_name": p.get("display_name"), "created_at": p.get("created_at")} for p in profiles[:20]],
    }
