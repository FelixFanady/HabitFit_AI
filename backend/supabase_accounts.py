"""Akun pengguna di Supabase: email + hash kata sandi (scrypt) dan sesi.

Antarmukanya sama dengan akun SQLite di `accounts.Database`, jadi endpoint tidak perlu tahu
penyimpanannya. Kata sandi tidak pernah disimpan sebagai teks asli. Sesi memakai token acak,
dan yang tersimpan hanya SHA-256 dari token.
"""

from __future__ import annotations

from datetime import datetime, timezone
import logging
import secrets
import threading
import time

from .accounts import (
    _DUMMY_HASH,
    SESSION_TTL,
    AccountError,
    User,
    _token_hash,
    hash_password,
    normalize_email,
    validate_credentials,
    verify_password,
)
from .supabase_service import SupabaseError, SupabaseService

logger = logging.getLogger("habitfit.accounts")

# Hasil pencarian sesi disimpan sebentar di memori agar tiap permintaan tidak memanggil Supabase.
# Setelah logout, entri langsung dihapus. Di proses lain sesi paling lama hidup selama TTL ini.
SESSION_CACHE_TTL_SECONDS = 60.0
SESSION_CACHE_MAX = 2048
_UNAVAILABLE = "Server sedang bermasalah. Coba lagi nanti."


def _now() -> datetime:
    return datetime.now(timezone.utc)


class SupabaseAccounts:
    def __init__(self, service: SupabaseService) -> None:
        self.service = service
        self._cache: dict[str, tuple[float, User]] = {}
        self._lock = threading.Lock()

    # --- Akun -------------------------------------------------------------------------

    def register(self, email: str, password: str) -> tuple[User, str]:
        email, password = validate_credentials(email, password)
        password_hash = hash_password(password)
        try:
            rows = self.service.insert(
                "app_users", [{"email": email, "password_hash": password_hash}], returning=True
            )
        except SupabaseError as error:
            if error.is_conflict:
                raise AccountError(409, "Email sudah terdaftar. Pilih Masuk.") from None
            logger.warning("Daftar akun gagal: %s", error)
            raise AccountError(503, _UNAVAILABLE) from None
        if not rows:
            raise AccountError(503, _UNAVAILABLE)
        user = User(id=str(rows[0]["id"]), email=email)
        # Baris profil dibutuhkan semua tabel data pengguna. Bila gagal di sini, dibuat ulang saat sinkron.
        try:
            self.service.upsert(
                "profiles",
                [{"id": user.id, "email": email, "display_name": email.split("@")[0][:80]}],
                on_conflict="id",
            )
        except SupabaseError as error:
            logger.warning("Profil awal belum dibuat: %s", error)
        return user, self._issue_session(user.id)

    def login(self, email: str, password: str) -> tuple[User, str]:
        email = normalize_email(email)
        try:
            rows = self.service.select(
                "app_users",
                columns="id,email,password_hash",
                filters=[("email", "eq", email)],
                limit=1,
            )
        except SupabaseError as error:
            logger.warning("Masuk gagal: %s", error)
            raise AccountError(503, _UNAVAILABLE) from None
        row = rows[0] if rows else None
        # Email tak terdaftar tetap memakan waktu verifikasi yang sama.
        valid = verify_password(password, str(row["password_hash"]) if row else _DUMMY_HASH)
        if not row or not valid:
            raise AccountError(401, "Email atau kata sandi salah.")
        user = User(id=str(row["id"]), email=str(row["email"]))
        return user, self._issue_session(user.id)

    # --- Sesi -------------------------------------------------------------------------

    def _issue_session(self, user_id: str) -> str:
        token = secrets.token_urlsafe(32)
        now = _now()
        try:
            self.service.delete("app_sessions", [("expires_at", "lt", now.isoformat())])
        except SupabaseError as error:
            logger.info("Pembersihan sesi kedaluwarsa dilewati: %s", error)
        try:
            self.service.insert(
                "app_sessions",
                [
                    {
                        "token_hash": _token_hash(token),
                        "user_id": user_id,
                        "expires_at": (now + SESSION_TTL).isoformat(),
                    }
                ],
            )
        except SupabaseError as error:
            logger.warning("Sesi baru gagal disimpan: %s", error)
            raise AccountError(503, _UNAVAILABLE) from None
        return token

    def user_for_token(self, token: str) -> User | None:
        key = _token_hash(token)
        with self._lock:
            hit = self._cache.get(key)
            if hit and hit[0] > time.monotonic():
                return hit[1]
            self._cache.pop(key, None)
        try:
            sessions = self.service.select(
                "app_sessions",
                columns="user_id",
                filters=[("token_hash", "eq", key), ("expires_at", "gt", _now().isoformat())],
                limit=1,
            )
            if not sessions:
                return None
            users = self.service.select(
                "app_users",
                columns="id,email",
                filters=[("id", "eq", sessions[0]["user_id"])],
                limit=1,
            )
        except SupabaseError as error:
            # Galat sementara bukan berarti sesi berakhir: jangan sampai pengguna terlempar keluar.
            logger.warning("Cek sesi gagal: %s", error)
            raise AccountError(503, _UNAVAILABLE) from None
        if not users:
            return None
        user = User(id=str(users[0]["id"]), email=str(users[0]["email"]))
        with self._lock:
            if len(self._cache) >= SESSION_CACHE_MAX:
                self._cache.clear()
            self._cache[key] = (time.monotonic() + SESSION_CACHE_TTL_SECONDS, user)
        return user

    def logout(self, token: str) -> None:
        key = _token_hash(token)
        with self._lock:
            self._cache.pop(key, None)
        try:
            self.service.delete("app_sessions", [("token_hash", "eq", key)])
        except SupabaseError as error:
            logger.warning("Logout belum menghapus sesi di server: %s", error)

    def count_users(self) -> int:
        try:
            return self.service.count("app_users")
        except SupabaseError:
            return 0

