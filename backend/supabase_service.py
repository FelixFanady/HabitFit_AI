"""Lightweight Supabase REST & Storage integration using httpx.

Layanan ini hanya dipakai backend dengan service-role key (menulis telemetri, mengunggah foto,
membaca data admin). Kunci anon tidak dipakai di sini karena RLS menolak tulis tanpa sesi pengguna.
"""

from __future__ import annotations

import logging
from typing import Any
import uuid

import httpx

from .config import Settings

logger = logging.getLogger("habitfit.supabase")

PHOTO_BUCKET = "food-photos"
SIGNED_URL_TTL_SECONDS = 60 * 60 * 24 * 7
_MIME_EXTENSIONS = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/heic": "heic",
    "image/heif": "heif",
}


class SupabaseService:
    """Optional Supabase PostgREST + Storage client for backend logging and admin reads."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self._key = settings.supabase_service_role_key if settings.supabase_service_configured else ""

    @property
    def enabled(self) -> bool:
        return settings_ready(self.settings) and bool(self._key)

    def _headers(self, prefer: str | None = None) -> dict[str, str]:
        headers = {
            "apikey": self._key,
            "Authorization": f"Bearer {self._key}",
            "Content-Type": "application/json",
        }
        if prefer:
            headers["Prefer"] = prefer
        return headers

    def insert_rows(self, table: str, rows: list[dict[str, Any]]) -> bool:
        if not self.enabled or not rows:
            return False
        url = f"{self.settings.supabase_url}/rest/v1/{table}"
        try:
            with httpx.Client(timeout=10.0) as client:
                resp = client.post(
                    url,
                    headers=self._headers(prefer="return=minimal"),
                    json=rows,
                )
                if resp.status_code >= 300:
                    logger.warning("Supabase insert %s gagal: HTTP %s", table, resp.status_code)
                return resp.status_code < 300
        except httpx.HTTPError as error:
            logger.warning("Supabase insert %s gagal: %s", table, error.__class__.__name__)
            return False

    def fetch_rows(
        self,
        table: str,
        *,
        select: str = "*",
        order: str | None = None,
        limit: int = 50,
    ) -> list[dict[str, Any]] | None:
        if not self.enabled:
            return None
        url = f"{self.settings.supabase_url}/rest/v1/{table}"
        params: dict[str, str] = {"select": select, "limit": str(limit)}
        if order:
            params["order"] = order
        try:
            with httpx.Client(timeout=10.0) as client:
                resp = client.get(url, headers=self._headers(), params=params)
                if resp.status_code >= 300:
                    return None
                data = resp.json()
                return data if isinstance(data, list) else None
        except (httpx.HTTPError, ValueError):
            return None

    def upload_food_photo(
        self,
        *,
        user_id: str,
        image_bytes: bytes,
        mime_type: str,
    ) -> str | None:
        """Unggah ke bucket privat dan kembalikan signed URL berumur terbatas."""
        if not self.enabled:
            return None
        ext = _MIME_EXTENSIONS.get(mime_type, "jpg")
        object_path = f"{user_id}/{uuid.uuid4().hex}.{ext}"
        base = f"{self.settings.supabase_url}/storage/v1/object"
        try:
            with httpx.Client(timeout=15.0) as client:
                resp = client.post(
                    f"{base}/{PHOTO_BUCKET}/{object_path}",
                    headers={
                        "apikey": self._key,
                        "Authorization": f"Bearer {self._key}",
                        "Content-Type": mime_type,
                    },
                    content=image_bytes,
                )
                if resp.status_code >= 300:
                    return None
                signed = client.post(
                    f"{base}/sign/{PHOTO_BUCKET}/{object_path}",
                    headers=self._headers(),
                    json={"expiresIn": SIGNED_URL_TTL_SECONDS},
                )
                if signed.status_code >= 300:
                    return None
                signed_path = signed.json().get("signedURL")
                if not isinstance(signed_path, str) or not signed_path:
                    return None
                if signed_path.startswith("http"):
                    return signed_path
                return f"{self.settings.supabase_url}/storage/v1{signed_path}"
        except (httpx.HTTPError, ValueError):
            return None


def settings_ready(settings: Settings) -> bool:
    return settings.supabase_service_configured
