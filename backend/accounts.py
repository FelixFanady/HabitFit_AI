"""Akun pengguna sederhana: email + kata sandi, disimpan di SQLite.

Kata sandi tidak pernah disimpan sebagai teks asli. Yang tersimpan adalah hash scrypt dengan
salt acak. Sesi memakai token acak: server hanya menyimpan SHA-256 dari token, jadi isi
database yang bocor tidak bisa dipakai untuk masuk.
"""

from __future__ import annotations

import base64
from contextlib import closing
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
import hashlib
import hmac
import json
import os
from pathlib import Path
import re
import secrets
import sqlite3

SESSION_TTL = timedelta(days=30)
MIN_PASSWORD_LENGTH = 6
MAX_PASSWORD_LENGTH = 128
_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

_SCRYPT_N = 2**14
_SCRYPT_R = 8
_SCRYPT_P = 1


class AccountError(Exception):
    """Kesalahan akun yang aman ditampilkan ke pengguna."""

    def __init__(self, status_code: int, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.message = message


@dataclass(frozen=True)
class User:
    id: int
    email: str


def normalize_email(email: str) -> str:
    return email.strip().lower()


def validate_credentials(email: str, password: str) -> tuple[str, str]:
    normalized = normalize_email(email)
    if len(normalized) > 254 or not _EMAIL_RE.match(normalized):
        raise AccountError(422, "Format email tidak valid.")
    if not (MIN_PASSWORD_LENGTH <= len(password) <= MAX_PASSWORD_LENGTH):
        raise AccountError(
            422, f"Kata sandi harus {MIN_PASSWORD_LENGTH} sampai {MAX_PASSWORD_LENGTH} karakter."
        )
    return normalized, password


def hash_password(password: str) -> str:
    salt = os.urandom(16)
    digest = hashlib.scrypt(
        password.encode("utf-8"), salt=salt, n=_SCRYPT_N, r=_SCRYPT_R, p=_SCRYPT_P, dklen=32
    )
    return "scrypt${}${}${}${}${}".format(
        _SCRYPT_N,
        _SCRYPT_R,
        _SCRYPT_P,
        base64.b64encode(salt).decode("ascii"),
        base64.b64encode(digest).decode("ascii"),
    )


def verify_password(password: str, stored: str) -> bool:
    try:
        scheme, n, r, p, salt_b64, digest_b64 = stored.split("$")
        if scheme != "scrypt":
            return False
        expected = base64.b64decode(digest_b64)
        actual = hashlib.scrypt(
            password.encode("utf-8"),
            salt=base64.b64decode(salt_b64),
            n=int(n),
            r=int(r),
            p=int(p),
            dklen=len(expected),
        )
    except (ValueError, TypeError):
        return False
    return hmac.compare_digest(actual, expected)


# Dipakai agar login dengan email yang tidak terdaftar memakan waktu sama dengan email terdaftar.
_DUMMY_HASH = hash_password("dummy-password-for-timing")


def _token_hash(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _now() -> datetime:
    return datetime.now(timezone.utc)


class Database:
    def __init__(self, path: str | Path) -> None:
        self.path = str(path)
        Path(self.path).parent.mkdir(parents=True, exist_ok=True)
        with closing(self._connect()) as conn, conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
                    password_hash TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS sessions (
                    token_hash TEXT PRIMARY KEY,
                    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    expires_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
                CREATE TABLE IF NOT EXISTS push_subscriptions (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    endpoint TEXT NOT NULL UNIQUE,
                    p256dh TEXT NOT NULL,
                    auth TEXT NOT NULL,
                    tz_offset_minutes INTEGER NOT NULL DEFAULT 420,
                    reminders_json TEXT NOT NULL DEFAULT '[]',
                    updated_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS push_sent (
                    subscription_id INTEGER NOT NULL REFERENCES push_subscriptions(id) ON DELETE CASCADE,
                    reminder_key TEXT NOT NULL,
                    sent_date TEXT NOT NULL,
                    PRIMARY KEY (subscription_id, reminder_key, sent_date)
                );
                """
            )

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.path, timeout=10)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON")
        return conn

    # --- Akun -----------------------------------------------------------------------

    def register(self, email: str, password: str) -> tuple[User, str]:
        email, password = validate_credentials(email, password)
        password_hash = hash_password(password)
        try:
            with closing(self._connect()) as conn, conn:
                cursor = conn.execute(
                    "INSERT INTO users (email, password_hash, created_at) VALUES (?, ?, ?)",
                    (email, password_hash, _now().isoformat()),
                )
                user = User(id=int(cursor.lastrowid), email=email)
        except sqlite3.IntegrityError:
            raise AccountError(409, "Email sudah terdaftar. Pilih Masuk.") from None
        return user, self._issue_session(user.id)

    def login(self, email: str, password: str) -> tuple[User, str]:
        email = normalize_email(email)
        with closing(self._connect()) as conn:
            row = conn.execute(
                "SELECT id, email, password_hash FROM users WHERE email = ?", (email,)
            ).fetchone()
        stored = row["password_hash"] if row else _DUMMY_HASH
        valid = verify_password(password, stored)
        if not row or not valid:
            raise AccountError(401, "Email atau kata sandi salah.")
        user = User(id=int(row["id"]), email=str(row["email"]))
        return user, self._issue_session(user.id)

    # --- Sesi -----------------------------------------------------------------------

    def _issue_session(self, user_id: int) -> str:
        token = secrets.token_urlsafe(32)
        now = _now()
        with closing(self._connect()) as conn, conn:
            conn.execute("DELETE FROM sessions WHERE expires_at < ?", (now.isoformat(),))
            conn.execute(
                "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
                (_token_hash(token), user_id, (now + SESSION_TTL).isoformat()),
            )
        return token

    def user_for_token(self, token: str) -> User | None:
        with closing(self._connect()) as conn:
            row = conn.execute(
                "SELECT u.id, u.email FROM sessions s JOIN users u ON u.id = s.user_id "
                "WHERE s.token_hash = ? AND s.expires_at > ?",
                (_token_hash(token), _now().isoformat()),
            ).fetchone()
        return User(id=int(row["id"]), email=str(row["email"])) if row else None

    def logout(self, token: str) -> None:
        with closing(self._connect()) as conn, conn:
            conn.execute("DELETE FROM sessions WHERE token_hash = ?", (_token_hash(token),))

    def count_users(self) -> int:
        with closing(self._connect()) as conn:
            return int(conn.execute("SELECT COUNT(*) FROM users").fetchone()[0])

    # --- Web Push ---------------------------------------------------------------------

    def save_push_subscription(
        self,
        user_id: int,
        *,
        endpoint: str,
        p256dh: str,
        auth: str,
        tz_offset_minutes: int,
        reminders: list[dict[str, object]],
    ) -> None:
        with closing(self._connect()) as conn, conn:
            conn.execute(
                "INSERT INTO push_subscriptions "
                "(user_id, endpoint, p256dh, auth, tz_offset_minutes, reminders_json, updated_at) "
                "VALUES (?, ?, ?, ?, ?, ?, ?) "
                "ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id, "
                "p256dh = excluded.p256dh, auth = excluded.auth, "
                "tz_offset_minutes = excluded.tz_offset_minutes, "
                "reminders_json = excluded.reminders_json, updated_at = excluded.updated_at",
                (
                    user_id,
                    endpoint,
                    p256dh,
                    auth,
                    tz_offset_minutes,
                    json.dumps(reminders, ensure_ascii=False),
                    _now().isoformat(),
                ),
            )

    def delete_push_subscription(self, endpoint: str, user_id: int | None = None) -> None:
        with closing(self._connect()) as conn, conn:
            if user_id is None:
                conn.execute("DELETE FROM push_subscriptions WHERE endpoint = ?", (endpoint,))
            else:
                conn.execute(
                    "DELETE FROM push_subscriptions WHERE endpoint = ? AND user_id = ?",
                    (endpoint, user_id),
                )

    def push_subscriptions(self, user_id: int | None = None) -> list[dict[str, object]]:
        query = "SELECT * FROM push_subscriptions"
        params: tuple[object, ...] = ()
        if user_id is not None:
            query += " WHERE user_id = ?"
            params = (user_id,)
        with closing(self._connect()) as conn:
            rows = conn.execute(query, params).fetchall()
        result = []
        for row in rows:
            item = dict(row)
            try:
                item["reminders"] = json.loads(str(item.pop("reminders_json")))
            except ValueError:
                item["reminders"] = []
            result.append(item)
        return result

    def claim_push(self, subscription_id: int, reminder_key: str, sent_date: str) -> bool:
        """Tandai pengingat terkirim. False bila sudah pernah dikirim (aman untuk banyak worker)."""
        with closing(self._connect()) as conn, conn:
            cursor = conn.execute(
                "INSERT OR IGNORE INTO push_sent (subscription_id, reminder_key, sent_date) VALUES (?, ?, ?)",
                (subscription_id, reminder_key, sent_date),
            )
            # Catatan lama dibersihkan relatif terhadap tanggal pengiriman ini.
            cutoff = (date.fromisoformat(sent_date) - timedelta(days=3)).isoformat()
            conn.execute("DELETE FROM push_sent WHERE sent_date < ?", (cutoff,))
            return cursor.rowcount == 1
