"""Pydantic request and response schemas for HabitFit API."""

from __future__ import annotations

from typing import Any
from pydantic import BaseModel, Field


class ConsultationRequest(BaseModel):
    profile: dict[str, Any]
    daily_context: dict[str, Any] = Field(default_factory=dict)
    privacy: dict[str, Any] = Field(default_factory=dict)


class FoodVisionBase64Request(BaseModel):
    image_base64: str
    mime_type: str = "image/jpeg"
    profile: dict[str, Any] = Field(default_factory=dict)
    privacy: dict[str, Any] = Field(default_factory=dict)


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
