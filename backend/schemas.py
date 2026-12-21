"""Pydantic request and response schemas for HabitFit API."""

from __future__ import annotations

from typing import Any
from pydantic import BaseModel, Field


class ConsultationRequest(BaseModel):
    profile: dict[str, Any]
    daily_context: dict[str, Any] = Field(default_factory=dict)
    privacy: dict[str, Any] = Field(default_factory=dict)


class SingleAgentConsultationRequest(BaseModel):
    agent: str = Field(min_length=2, max_length=32)
    profile: dict[str, Any]
    daily_context: dict[str, Any] = Field(default_factory=dict)
    privacy: dict[str, Any] = Field(default_factory=dict)


class SynthesizeConsultationRequest(BaseModel):
    profile: dict[str, Any]
    daily_context: dict[str, Any] = Field(default_factory=dict)
    privacy: dict[str, Any] = Field(default_factory=dict)
    specialist_results: list[dict[str, Any]] = Field(default_factory=list, max_length=10)


class FoodVisionBase64Request(BaseModel):
    image_base64: str
    mime_type: str = "image/jpeg"
    profile: dict[str, Any] = Field(default_factory=dict)
    privacy: dict[str, Any] = Field(default_factory=dict)


class WorkoutRequest(BaseModel):
    profile: dict[str, Any]
    privacy: dict[str, Any] = Field(default_factory=dict)
    routine: dict[str, Any] = Field(default_factory=dict)


class DailyMealsRequest(BaseModel):
    profile: dict[str, Any]
    privacy: dict[str, Any] = Field(default_factory=dict)
    date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    targets: dict[str, Any] = Field(default_factory=dict)
    avoid: list[str] = Field(default_factory=list, max_length=10)


class PantryRequest(BaseModel):
    profile: dict[str, Any]
    privacy: dict[str, Any] = Field(default_factory=dict)
    ingredients: list[str] = Field(default_factory=list, max_length=30)
    targets: dict[str, Any] = Field(default_factory=dict)
    image_base64: str | None = None
    mime_type: str = "image/jpeg"


class WeeklyReviewRequest(BaseModel):
    profile: dict[str, Any]
    privacy: dict[str, Any] = Field(default_factory=dict)
    days: list[dict[str, Any]] = Field(default_factory=list, max_length=7)
    targets: dict[str, Any] = Field(default_factory=dict)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=600)
    client_id: str | None = Field(default=None, max_length=64)
    history: list[dict[str, str]] = Field(default_factory=list, max_length=8)
    profile: dict[str, Any]
    privacy: dict[str, Any] = Field(default_factory=dict)
    user_context: dict[str, Any] = Field(default_factory=dict)


class PushKeys(BaseModel):
    p256dh: str = Field(max_length=200)
    auth: str = Field(max_length=100)


class PushSubscription(BaseModel):
    endpoint: str = Field(max_length=1000)
    keys: PushKeys


class PushSubscribeRequest(BaseModel):
    subscription: PushSubscription
    tz_offset_minutes: int = Field(default=420, ge=-720, le=840)
    reminders: list[dict[str, Any]] = Field(default_factory=list, max_length=60)


class PushUnsubscribeRequest(BaseModel):
    endpoint: str = Field(max_length=1000)


class Credentials(BaseModel):
    email: str = Field(max_length=254)
    password: str = Field(max_length=128)


class AuthResponse(BaseModel):
    token: str
    email: str


class ConfigStatusResponse(BaseModel):
    status: str
    gemini_configured: bool
    openrouter_configured: bool
    supabase_configured: bool
    ai_ready: bool
