"""HabitFit AI FastAPI Backend: Multi-Agent Orchestration, Food Vision, and Admin Telemetry."""

from __future__ import annotations

import base64
from collections import deque
from datetime import datetime, timezone
import json
from typing import Any

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from ai.habitfit import HabitFitCoordinator
from ai.input_contract import InputValidationError, validate_payload
from ai.openrouter_client import OpenRouterError

from .config import get_settings
from .schemas import ConfigStatusResponse, ConsultationRequest, FoodVisionBase64Request
from .supabase_service import SupabaseService

settings = get_settings()
supabase_service = SupabaseService(settings)

# In-memory telemetry buffer so the Admin Dashboard works out-of-the-box even before Supabase is linked.
RECENT_PROVIDER_LOGS: deque[dict[str, Any]] = deque(maxlen=100)
RECENT_DELIBERATIONS: deque[dict[str, Any]] = deque(maxlen=50)

app = FastAPI(
    title="HabitFit AI Backend",
    description="Multi-Agent System API (Gemini Primary + OpenRouter Fallback + Supabase)",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(settings.cors_origins) if "*" not in settings.cors_origins else ["*"],
    # Flutter Web uses a changing localhost port in debug mode (for example 60760).
    # Keep configured origins while allowing local development ports only.
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _record_plan_telemetry(
    plan: dict[str, Any],
    *,
    user_id: str | None,
    profile: dict[str, Any],
) -> None:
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

    deliberation_record = {
        "user_id": user_id,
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

    # Fire-and-forget async persistence handled in endpoints via await.
    plan["_pending_provider_rows"] = provider_rows
    plan["_pending_deliberation_record"] = deliberation_record


@app.get("/health")
@app.get("/api/v1/config/status", response_model=ConfigStatusResponse)
def get_config_status() -> ConfigStatusResponse:
    return ConfigStatusResponse(
        status="ok",
        gemini_configured=settings.gemini_configured,
        openrouter_configured=settings.openrouter_configured,
        supabase_configured=settings.supabase_configured,
        ai_ready=settings.gemini_configured or settings.openrouter_configured,
    )


@app.post("/api/v1/ai/consult")
@app.post("/api/v1/ai/deliberate")
def consult_multi_agent(req: ConsultationRequest) -> dict[str, Any]:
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
        raise HTTPException(status_code=503, detail=str(error)) from error

    _record_plan_telemetry(plan, user_id=req.user_id, profile=validated["profile"])
    provider_rows = plan.pop("_pending_provider_rows", [])
    delib_record = plan.pop("_pending_deliberation_record", None)

    if supabase_service.enabled:
        supabase_service.insert_rows("ai_provider_logs", provider_rows)
        if req.user_id and delib_record:
            supabase_service.insert_rows(
                "agent_deliberations",
                [
                    {
                        "user_id": req.user_id,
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


@app.post("/api/v1/ai/food-vision")
async def analyze_food_vision_multipart(
    image: UploadFile = File(...),
    profile_json: str = Form(default="{}"),
    user_id: str | None = Form(default=None),
) -> dict[str, Any]:
    image_bytes = await image.read()
    if not image_bytes:
        raise HTTPException(status_code=400, detail="File foto makanan kosong.")
    try:
        profile = json.loads(profile_json) if profile_json else {}
    except json.JSONDecodeError as error:
        raise HTTPException(status_code=422, detail="profile_json tidak valid.") from error

    mime_type = image.content_type or "image/jpeg"
    try:
        result = HabitFitCoordinator().analyze_food_photo(
            image_bytes=image_bytes,
            mime_type=mime_type,
            profile=profile,
        )
    except OpenRouterError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error

    photo_url: str | None = None
    if user_id and supabase_service.enabled:
        photo_url = supabase_service.upload_food_photo(
            user_id=user_id,
            image_bytes=image_bytes,
            mime_type=mime_type,
        )
    result["photo_url"] = photo_url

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
    return result


@app.post("/api/v1/ai/food-vision-base64")
def analyze_food_vision_base64(req: FoodVisionBase64Request) -> dict[str, Any]:
    try:
        raw_b64 = req.image_base64.split(",", 1)[-1]
        image_bytes = base64.b64decode(raw_b64)
    except ValueError as error:
        raise HTTPException(status_code=422, detail="Base64 gambar tidak valid.") from error

    try:
        result = HabitFitCoordinator().analyze_food_photo(
            image_bytes=image_bytes,
            mime_type=req.mime_type,
            profile=req.profile,
        )
    except OpenRouterError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error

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
    return result


@app.get("/api/v1/admin/overview")
def admin_overview() -> dict[str, Any]:
    logs = list(RECENT_PROVIDER_LOGS)
    deliberations = list(RECENT_DELIBERATIONS)
    profiles: list[dict[str, Any]] = []

    if supabase_service.enabled:
        db_logs = supabase_service.fetch_rows("ai_provider_logs", order="created_at.desc", limit=100)
        db_delibs = supabase_service.fetch_rows("agent_deliberations", order="created_at.desc", limit=50)
        db_profiles = supabase_service.fetch_rows("profiles", select="id,display_name,goal,medical_history,food_allergies,created_at", limit=100)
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
        "config": get_config_status().model_dump(),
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
        "users": profiles[:20],
    }
