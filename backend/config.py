"""Backend configuration loader (reads root .env without exposing secrets)."""

from __future__ import annotations

from dataclasses import dataclass
import os
from pathlib import Path

from ai.openrouter_client import load_dotenv

DEFAULT_ADMIN_SECRET = "change-this-admin-secret"
DEFAULT_CORS_ORIGINS = (
    "http://localhost:3000,http://localhost:5173,http://localhost:4173,"
    "http://127.0.0.1:3000,http://127.0.0.1:5173,http://127.0.0.1:4173"
)
ALLOWED_IMAGE_MIME_TYPES = frozenset(
    {"image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"}
)


def _is_placeholder(value: str) -> bool:
    normalized = value.strip().lower()
    return not normalized or "your-" in normalized or "your_" in normalized


def _int_env(name: str, default: int, *, minimum: int = 1) -> int:
    try:
        return max(minimum, int(os.getenv(name, str(default))))
    except ValueError:
        return default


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
    # Batas keamanan. Nilai default dipilih agar aman untuk free tier API key.
    rate_limit_ai_per_minute: int = 6
    rate_limit_vision_per_minute: int = 10
    rate_limit_admin_per_minute: int = 30
    max_image_bytes: int = 5 * 1024 * 1024
    rate_limit_auth_per_minute: int = 10
    db_path: str = ""
    # Web Push (VAPID). Buat pasangan kunci dengan scripts/generate_vapid_keys.py.
    vapid_public_key: str = ""
    vapid_private_key: str = ""
    vapid_subject: str = ""
    push_scheduler_enabled: bool = True
    # YouTube Data API v3 untuk memutar video tutorial di dalam aplikasi.
    youtube_api_key: str = ""

    @property
    def push_configured(self) -> bool:
        return not _is_placeholder(self.vapid_public_key) and not _is_placeholder(self.vapid_private_key)

    @property
    def youtube_configured(self) -> bool:
        return not _is_placeholder(self.youtube_api_key)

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

    @property
    def supabase_service_configured(self) -> bool:
        """Backend writes (telemetry, storage) need the service-role key, not the anon key."""
        return not _is_placeholder(self.supabase_url) and not _is_placeholder(
            self.supabase_service_role_key
        )

    @property
    def admin_enabled(self) -> bool:
        secret = self.admin_secret.strip()
        return bool(secret) and secret != DEFAULT_ADMIN_SECRET and not _is_placeholder(secret)

    @property
    def admin_secret_is_weak(self) -> bool:
        return self.admin_enabled and len(self.admin_secret.strip()) < 16


def get_settings() -> Settings:
    project_root = Path(__file__).resolve().parents[1]
    load_dotenv(project_root / ".env")
    raw_origins = os.getenv("BACKEND_CORS_ORIGINS", DEFAULT_CORS_ORIGINS)
    origins = tuple(
        o.strip().rstrip("/") for o in raw_origins.split(",") if o.strip() and o.strip() != "*"
    )
    return Settings(
        gemini_api_key=os.getenv("GEMINI_API_KEY", ""),
        openrouter_api_key=os.getenv("OPENROUTER_API_KEY", ""),
        supabase_url=os.getenv("SUPABASE_URL", "").rstrip("/"),
        supabase_anon_key=os.getenv("SUPABASE_ANON_KEY", ""),
        supabase_service_role_key=os.getenv("SUPABASE_SERVICE_ROLE_KEY", ""),
        admin_secret=os.getenv("HABITFIT_ADMIN_SECRET", ""),
        cors_origins=origins or tuple(DEFAULT_CORS_ORIGINS.split(",")),
        backend_port=int(os.getenv("BACKEND_PORT", "8000")),
        rate_limit_ai_per_minute=_int_env("HABITFIT_RATE_LIMIT_AI_PER_MIN", 6),
        rate_limit_vision_per_minute=_int_env("HABITFIT_RATE_LIMIT_VISION_PER_MIN", 10),
        rate_limit_admin_per_minute=_int_env("HABITFIT_RATE_LIMIT_ADMIN_PER_MIN", 30),
        max_image_bytes=_int_env("HABITFIT_MAX_IMAGE_BYTES", 5 * 1024 * 1024, minimum=1024),
        rate_limit_auth_per_minute=_int_env("HABITFIT_RATE_LIMIT_AUTH_PER_MIN", 10),
        db_path=os.getenv("HABITFIT_DB_PATH", "").strip() or str(project_root / "data" / "habitfit.db"),
        vapid_public_key=os.getenv("VAPID_PUBLIC_KEY", "").strip(),
        vapid_private_key=os.getenv("VAPID_PRIVATE_KEY", "").strip(),
        vapid_subject=os.getenv("VAPID_SUBJECT", "").strip(),
        push_scheduler_enabled=os.getenv("HABITFIT_PUSH_SCHEDULER", "1").strip() != "0",
        youtube_api_key=os.getenv("YOUTUBE_API_KEY", "").strip(),
    )
