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
