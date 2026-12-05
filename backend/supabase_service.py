"""Lightweight Supabase REST & Storage integration using httpx."""

from __future__ import annotations

from typing import Any
import uuid
import httpx

from .config import Settings


class SupabaseService:
    """Optional Supabase PostgREST + Storage client for backend logging and admin reads."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self._key = (
            settings.supabase_service_role_key
            if settings.supabase_service_role_key
            and "your-" not in settings.supabase_service_role_key.lower()
            else settings.supabase_anon_key
        )

    @property
    def enabled(self) -> bool:
        return self.settings.supabase_configured and bool(self._key)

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
                return resp.status_code < 300
        except httpx.HTTPError:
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
        if not self.enabled:
            return None
        ext = "png" if "png" in mime_type else "jpg"
        object_path = f"{user_id}/{uuid.uuid4().hex}.{ext}"
        url = f"{self.settings.supabase_url}/storage/v1/object/food-photos/{object_path}"
        headers = {
            "apikey": self._key,
            "Authorization": f"Bearer {self._key}",
            "Content-Type": mime_type,
        }
        try:
            with httpx.Client(timeout=15.0) as client:
                resp = client.post(url, headers=headers, content=image_bytes)
                if resp.status_code < 300:
                    return f"{self.settings.supabase_url}/storage/v1/object/public/food-photos/{object_path}"
        except httpx.HTTPError:
            pass
        return None
