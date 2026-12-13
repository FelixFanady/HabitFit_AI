"""Pydantic request and response schemas for HabitFit API."""

from __future__ import annotations

from typing import Any
from pydantic import BaseModel, Field


class ConsultationRequest(BaseModel):
    # Diabaikan server: identitas pengguna diambil dari JWT, bukan dari body request.
    user_id: str | None = Field(default=None, description="Deprecated, diabaikan oleh server")
    profile: dict[str, Any]
    daily_context: dict[str, Any] = Field(default_factory=dict)
    privacy: dict[str, Any] = Field(default_factory=dict)


class FoodVisionBase64Request(BaseModel):
    user_id: str | None = Field(default=None, description="Deprecated, diabaikan oleh server")
    image_base64: str
    mime_type: str = "image/jpeg"
    profile: dict[str, Any] = Field(default_factory=dict)
    privacy: dict[str, Any] = Field(default_factory=dict)


class ConfigStatusResponse(BaseModel):
    status: str
    gemini_configured: bool
    openrouter_configured: bool
    supabase_configured: bool
    ai_ready: bool
    auth_required: bool = False
