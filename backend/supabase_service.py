"""Lightweight Supabase REST & Storage integration using httpx.

Layanan ini hanya dipakai backend dengan service-role key (menulis telemetri, mengunggah foto,
membaca data admin). Kunci anon tidak dipakai di sini karena RLS menolak tulis tanpa sesi pengguna.
"""

from __future__ import annotations

import logging
import threading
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


class SupabaseError(Exception):
    """Permintaan ke Supabase gagal. Pesan aman dicatat di log, tidak dikirim ke pengguna."""

    def __init__(self, message: str, *, status: int | None = None, code: str | None = None) -> None:
        super().__init__(message)
        self.status = status
        self.code = code

    @property
    def is_conflict(self) -> bool:
        return self.status == 409 or self.code == "23505"


# Filter query: (kolom, operator, nilai). Operator: eq, neq, gt, gte, lt, lte, in, not_in, is.
Filter = tuple[str, str, Any]


def _scalar(value: Any) -> str:
    if value is None:
        return "null"
    if isinstance(value, bool):
        return "true" if value else "false"
    return str(value)


def _quoted(value: Any) -> str:
    """Nilai dalam daftar in.(...): dikutip agar koma, kurung dan spasi tidak mengubah filter."""
    text = str(value).replace("\\", "\\\\").replace('"', '\\"')
    return f'"{text}"'


def render_filter(op: str, value: Any) -> str:
    if op in {"eq", "neq", "gt", "gte", "lt", "lte"}:
        return f"{op}.{_scalar(value)}"
    if op == "is":
        return f"is.{_scalar(value)}"
    if op in {"in", "not_in"}:
        listed = ",".join(_quoted(item) for item in value)
        return f"in.({listed})" if op == "in" else f"not.in.({listed})"
    raise ValueError(f"Operator filter tidak dikenal: {op}")


class SupabaseService:
    """Supabase PostgREST + Storage client dengan service-role key (hanya dipakai backend)."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self._key = settings.supabase_service_role_key if settings.supabase_service_configured else ""
        self._client: httpx.Client | None = None
        self._client_lock = threading.Lock()

    @property
    def enabled(self) -> bool:
        return settings_ready(self.settings) and bool(self._key)

    def _headers(self, prefer: str | None = None) -> dict[str, str]:
        headers = {"apikey": self._key, "Content-Type": "application/json"}
        # Kunci gaya baru (sb_secret_...) bukan JWT: cukup di header apikey. Kunci JWT lama
        # tetap butuh header Authorization.
        if not self._key.startswith("sb_"):
            headers["Authorization"] = f"Bearer {self._key}"
        if prefer:
            headers["Prefer"] = prefer
        return headers

    # --- Klien REST generik (akun dan data pengguna). Semua melempar SupabaseError. -----

    def _shared_client(self) -> httpx.Client:
        with self._client_lock:
            if self._client is None:
                self._client = httpx.Client(timeout=10.0)
            return self._client

    def _rest(
        self,
        method: str,
        table: str,
        *,
        params: dict[str, str] | None = None,
        json_body: Any = None,
        prefer: str | None = None,
        extra_headers: dict[str, str] | None = None,
    ) -> httpx.Response:
        if not self.enabled:
            raise SupabaseError("Supabase belum dikonfigurasi.")
        headers = self._headers(prefer)
        if extra_headers:
            headers.update(extra_headers)
        try:
            resp = self._shared_client().request(
                method,
                f"{self.settings.supabase_url}/rest/v1/{table}",
                headers=headers,
                params=params,
                json=json_body,
            )
        except httpx.HTTPError as error:
            raise SupabaseError(f"{table}: {error.__class__.__name__}") from error
        if resp.status_code >= 300:
            code = None
            try:
                body = resp.json()
                code = body.get("code") if isinstance(body, dict) else None
            except ValueError:
                pass
            raise SupabaseError(f"{table}: HTTP {resp.status_code}", status=resp.status_code, code=code)
        return resp

    @staticmethod
    def _filter_params(filters: tuple[Filter, ...] | list[Filter]) -> dict[str, str]:
        # Filter berbeda pada kolom yang sama (mis. rentang tanggal) digabung dengan and=(...).
        params: dict[str, str] = {}
        extra: list[str] = []
        for column, op, value in filters:
            rendered = render_filter(op, value)
            if column in params:
                extra.append(f"{column}.{rendered}")
            else:
                params[column] = rendered
        if extra:
            params["and"] = f"({','.join(extra)})"
        return params

    def select(
        self,
        table: str,
        *,
        columns: str = "*",
        filters: tuple[Filter, ...] | list[Filter] = (),
        order: str | None = None,
        limit: int | None = None,
    ) -> list[dict[str, Any]]:
        params = {"select": columns, **self._filter_params(filters)}
        if order:
            params["order"] = order
        if limit is not None:
            params["limit"] = str(limit)
        data = self._rest("GET", table, params=params).json()
        return data if isinstance(data, list) else []

    def insert(
        self, table: str, rows: list[dict[str, Any]], *, returning: bool = False
    ) -> list[dict[str, Any]]:
        resp = self._rest(
            "POST",
            table,
            json_body=rows,
            prefer="return=representation" if returning else "return=minimal",
        )
        if not returning:
            return []
        data = resp.json()
        return data if isinstance(data, list) else []

    def upsert(self, table: str, rows: list[dict[str, Any]], *, on_conflict: str) -> None:
        if not rows:
            return
        self._rest(
            "POST",
            table,
            params={"on_conflict": on_conflict},
            json_body=rows,
            prefer="resolution=merge-duplicates,return=minimal",
        )

    def delete(self, table: str, filters: tuple[Filter, ...] | list[Filter]) -> None:
        if not filters:
            raise SupabaseError("Hapus tanpa filter ditolak.")
        self._rest("DELETE", table, params=self._filter_params(filters), prefer="return=minimal")

    def count(self, table: str) -> int:
        resp = self._rest(
            "GET",
            table,
            params={"select": "*", "limit": "1"},
            prefer="count=exact",
            extra_headers={"Range-Unit": "items", "Range": "0-0"},
        )
        total = resp.headers.get("content-range", "").rpartition("/")[2]
        return int(total) if total.isdigit() else 0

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
