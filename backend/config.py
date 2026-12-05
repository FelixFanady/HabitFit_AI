"""Backend configuration loader (reads root .env without exposing secrets)."""

from __future__ import annotations

from dataclasses import dataclass
import os
from pathlib import Path

from ai.openrouter_client import load_dotenv


def _is_placeholder(value: str) -> bool:
    normalized = value.strip().lower()
    return not normalized or "your-" in normalized or "your_" in normalized


@dataclass(frozen=True)
class Settings:
    gemini_api_key: str
    openrouter_api_key: str
    supabase_url: str
    supabase_anon_key: str
    supabase_service_role_key: str
    admin_secret: str
    cors_origins: tuple[str, ...]
    backend_port: int

    @property
    def gemini_configured(self) -> bool:
        return not _is_placeholder(self.gemini_api_key)

    @property
    def openrouter_configured(self) -> bool:
        return not _is_placeholder(self.openrouter_api_key)

    @property
    def supabase_configured(self) -> bool:
        return (
            not _is_placeholder(self.supabase_url)
            and (
                not _is_placeholder(self.supabase_service_role_key)
                or not _is_placeholder(self.supabase_anon_key)
            )
        )


def get_settings() -> Settings:
    project_root = Path(__file__).resolve().parents[1]
    load_dotenv(project_root / ".env")
    raw_origins = os.getenv(
        "BACKEND_CORS_ORIGINS",
        "http://localhost:3000,http://localhost:8080,http://127.0.0.1:3000",
    )
    origins = tuple(o.strip() for o in raw_origins.split(",") if o.strip())
    return Settings(
        gemini_api_key=os.getenv("GEMINI_API_KEY", ""),
        openrouter_api_key=os.getenv("OPENROUTER_API_KEY", ""),
        supabase_url=os.getenv("SUPABASE_URL", "").rstrip("/"),
        supabase_anon_key=os.getenv("SUPABASE_ANON_KEY", ""),
        supabase_service_role_key=os.getenv("SUPABASE_SERVICE_ROLE_KEY", ""),
        admin_secret=os.getenv("HABITFIT_ADMIN_SECRET", "change-this-admin-secret"),
        cors_origins=origins or ("*",),
        backend_port=int(os.getenv("BACKEND_PORT", "8000")),
    )
