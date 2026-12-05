"""Tests for HabitFit LLMGateway failover, coordinator, and FastAPI endpoints."""

from __future__ import annotations

import json
import pytest
from fastapi import HTTPException

from ai.gemini_client import GeminiError
from ai.habitfit import HabitFitCoordinator
from ai.llm_gateway import LLMGateway
from ai.openrouter_client import ChatResponse
from backend.main import (
    admin_overview,
    analyze_food_vision_base64,
    consult_multi_agent,
    get_config_status,
)
from backend.schemas import ConsultationRequest, FoodVisionBase64Request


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
    coordinator = HabitFitCoordinator(client=gateway)
    plan = coordinator.create_daily_plan(
        profile={
            "age": 22,
            "sex": "male",
            "height_cm": 170,
            "weight_kg": 72,
            "goal": "turunkan berat badan",
            "medical_history": ["maag"],
            "food_allergies": ["kacang", "seafood"],
        },
        daily_context={"available_minutes": 30},
    )
    assert plan["daily_calorie_target_kcal"] == 2300
    assert plan["medical_veto_triggered"] is True
    assert plan["fallback_triggered"] is True
    assert len(plan["deliberation_feed"]) == 5


def test_backend_handlers_and_validation():
    status = get_config_status()
    assert status.status == "ok"

    with pytest.raises(HTTPException) as exc_info:
        consult_multi_agent(ConsultationRequest(profile={"age": 10}, daily_context={}))
    assert exc_info.value.status_code == 422

    with pytest.raises(HTTPException) as vision_exc:
        analyze_food_vision_base64(FoodVisionBase64Request(image_base64="not-valid-base64!!!"))
    assert vision_exc.value.status_code in {422, 503}

    overview = admin_overview()
    assert "metrics" in overview
    assert "config" in overview
