"""Autentikasi, otorisasi admin, dan rate limiting untuk HabitFit API."""

from __future__ import annotations

from collections import defaultdict, deque
from dataclasses import dataclass
import hmac
import threading
import time

from fastapi import HTTPException, Request
import httpx

from .config import Settings


@dataclass(frozen=True)
class AuthUser:
    """Identitas pemanggil. `user_id` kosong untuk pemanggil anonim (mode lokal)."""

    user_id: str | None = None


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


class _TokenCache:
    """Cache singkat hasil verifikasi JWT agar tidak memanggil Supabase di setiap request."""

    def __init__(self, ttl_seconds: float = 60.0) -> None:
        self._ttl = ttl_seconds
        self._items: dict[str, tuple[float, str]] = {}
        self._lock = threading.Lock()

    def get(self, token: str) -> str | None:
        with self._lock:
            item = self._items.get(token)
            if item and item[0] > time.monotonic():
                return item[1]
            self._items.pop(token, None)
            return None

    def put(self, token: str, user_id: str) -> None:
        with self._lock:
            if len(self._items) > 1000:
                self._items.clear()
            self._items[token] = (time.monotonic() + self._ttl, user_id)


_token_cache = _TokenCache()


def _bearer_token(request: Request) -> str | None:
    header = request.headers.get("authorization", "")
    scheme, _, token = header.partition(" ")
    if scheme.lower() == "bearer" and token.strip():
        return token.strip()
    return None


def verify_supabase_token(token: str, settings: Settings) -> str | None:
    """Kembalikan user id jika JWT valid menurut Supabase Auth, selain itu None."""
    cached = _token_cache.get(token)
    if cached:
        return cached
    api_key = (
        settings.supabase_anon_key
        if settings.supabase_anon_key and "your-" not in settings.supabase_anon_key.lower()
        else settings.supabase_service_role_key
    )
    try:
        with httpx.Client(timeout=8.0) as client:
            resp = client.get(
                f"{settings.supabase_url}/auth/v1/user",
                headers={"apikey": api_key, "Authorization": f"Bearer {token}"},
            )
    except httpx.HTTPError:
        raise HTTPException(status_code=503, detail="Verifikasi sesi sementara gagal. Coba lagi.")
    if resp.status_code != 200:
        return None
    user_id = resp.json().get("id")
    if not isinstance(user_id, str) or not user_id:
        return None
    _token_cache.put(token, user_id)
    return user_id


def authenticate(request: Request, settings: Settings) -> AuthUser:
    token = _bearer_token(request)
    if settings.auth_required:
        if not token:
            raise HTTPException(
                status_code=401,
                detail="Masuk dulu untuk memakai fitur AI.",
                headers={"WWW-Authenticate": "Bearer"},
            )
        user_id = verify_supabase_token(token, settings)
        if not user_id:
            raise HTTPException(
                status_code=401,
                detail="Sesi tidak valid atau sudah berakhir. Masuk kembali.",
                headers={"WWW-Authenticate": "Bearer"},
            )
        return AuthUser(user_id=user_id)
    return AuthUser(user_id=None)


def client_key(request: Request, user: AuthUser | None = None) -> str:
    if user and user.user_id:
        return f"user:{user.user_id}"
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
