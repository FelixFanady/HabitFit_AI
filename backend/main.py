"""HabitFit AI FastAPI Backend: Multi-Agent Orchestration, Food Vision, and Admin Telemetry."""

from __future__ import annotations

import base64
import binascii
from collections import deque
from datetime import datetime, timezone
import json
import logging
from typing import Any

from fastapi import Depends, FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from ai.habitfit import HabitFitCoordinator
from ai.input_contract import InputValidationError, validate_payload
from ai.openrouter_client import OpenRouterError

from .config import ALLOWED_IMAGE_MIME_TYPES, get_settings
from .schemas import ConfigStatusResponse, ConsultationRequest, FoodVisionBase64Request
from .security import AuthUser, RateLimiter, authenticate, authorize_admin, client_key
from .supabase_service import SupabaseService

logger = logging.getLogger("habitfit.api")

settings = get_settings()
supabase_service = SupabaseService(settings)
rate_limiter = RateLimiter()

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
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Admin-Secret"],
)


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def current_user(request: Request) -> AuthUser:
    """Dependency: verifikasi JWT Supabase (wajib bila Supabase terhubung).

    Dashboard admin memakai X-Admin-Secret untuk uji konsultasi dengan profil sintetis.
    """
    if request.headers.get("x-admin-secret"):
        authorize_admin(request, settings)
        return AuthUser(user_id=None)
    return authenticate(request, settings)


def _limit(request: Request, user: AuthUser, *, scope: str, per_minute: int) -> None:
    rate_limiter.check(f"{scope}:{client_key(request, user)}", limit=per_minute)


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
    user_id: str | None,
    profile: dict[str, Any],
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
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
    return provider_rows, deliberation_record


def _get_config_status() -> ConfigStatusResponse:
    return ConfigStatusResponse(
        status="ok",
        gemini_configured=settings.gemini_configured,
        openrouter_configured=settings.openrouter_configured,
        supabase_configured=settings.supabase_configured,
        ai_ready=settings.gemini_configured or settings.openrouter_configured,
        auth_required=settings.auth_required,
    )


@app.get("/health")
@app.get("/api/v1/config/status", response_model=ConfigStatusResponse)
def get_config_status() -> ConfigStatusResponse:
    return _get_config_status()


@app.post("/api/v1/ai/consult")
@app.post("/api/v1/ai/deliberate")
def consult_multi_agent(
    req: ConsultationRequest,
    request: Request,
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

    provider_rows, _ = _record_plan_telemetry(plan, user_id=user.user_id, profile=validated["profile"])

    if supabase_service.enabled:
        supabase_service.insert_rows("ai_provider_logs", provider_rows)
        if user.user_id:
            supabase_service.insert_rows(
                "agent_deliberations",
                [
                    {
                        "user_id": user.user_id,
                        "summary": plan.get("summary", ""),
                        "daily_calorie_target_kcal": plan.get("daily_calorie_target_kcal"),
                        "daily_protein_target_g": plan.get("daily_protein_target_g"),
                        "medical_veto_triggered": bool(plan.get("medical_veto_triggered", False)),
                        "medical_adjustment_note": plan.get("medical_adjustment_note", ""),
                        "agent_reasoning": plan.get("agent_reasoning", {}),
                        "today_plan": plan.get("today_plan", {}),
                        "safety_notes": plan.get("safety_notes", []),
                        "execution_metrics": plan.get("execution_metrics", {}),
                    }
                ],
            )

    return plan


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


def _log_vision(result: dict[str, Any]) -> None:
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
        supabase_service.insert_rows("ai_provider_logs", [log_entry])


@app.post("/api/v1/ai/food-vision")
async def analyze_food_vision_multipart(
    request: Request,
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

    photo_url: str | None = None
    if user.user_id and supabase_service.enabled:
        photo_url = supabase_service.upload_food_photo(
            user_id=user.user_id,
            image_bytes=image_bytes,
            mime_type=mime_type,
        )
    result["photo_url"] = photo_url
    _log_vision(result)
    return result


@app.post("/api/v1/ai/food-vision-base64")
def analyze_food_vision_base64(
    req: FoodVisionBase64Request,
    request: Request,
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
    _log_vision(result)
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
            "total_users": len(profiles),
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
