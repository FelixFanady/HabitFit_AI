"""Otorisasi admin dan rate limiting untuk HabitFit API.

Aplikasi pengguna tidak memakai akun, jadi endpoint AI dilindungi oleh persetujuan data
(`privacy.health_data_consent`), validasi input, dan rate limit per alamat klien.
"""

from __future__ import annotations

from collections import defaultdict, deque
from dataclasses import dataclass
import hmac
import threading
import time

from fastapi import HTTPException, Request

from .config import Settings


@dataclass(frozen=True)
class AuthUser:
    """Identitas pemanggil. Admin lewat X-Admin-Secret tidak punya akun, jadi `user_id` kosong."""

    user_id: str | None = None
    email: str | None = None


class RateLimiter:
    """Sliding-window limiter di memori (per proses)."""

    def __init__(self) -> None:
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def check(self, key: str, *, limit: int, window_seconds: float = 60.0) -> None:
        now = time.monotonic()
        with self._lock:
            hits = self._hits[key]
            while hits and now - hits[0] >= window_seconds:
                hits.popleft()
            if len(hits) >= limit:
                retry_after = max(1, int(window_seconds - (now - hits[0])) + 1)
                raise HTTPException(
                    status_code=429,
                    detail="Terlalu banyak permintaan. Coba lagi sebentar lagi.",
                    headers={"Retry-After": str(retry_after)},
                )
            hits.append(now)

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


def client_key(request: Request) -> str:
    host = request.client.host if request.client else "unknown"
    return f"ip:{host}"


def authorize_admin(request: Request, settings: Settings) -> None:
    if not settings.admin_enabled:
        raise HTTPException(
            status_code=503,
            detail="Endpoint admin nonaktif. Isi HABITFIT_ADMIN_SECRET (bukan nilai default) di .env.",
        )
    provided = request.headers.get("x-admin-secret", "")
    if not hmac.compare_digest(provided.encode("utf-8"), settings.admin_secret.strip().encode("utf-8")):
        raise HTTPException(status_code=403, detail="Akses admin ditolak.")
