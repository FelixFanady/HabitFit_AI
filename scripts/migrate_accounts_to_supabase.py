"""Pindahkan akun lama dari SQLite (data/habitfit.db) ke Supabase.

Jalankan SETELAH migrasi SQL 003 dipasang dan SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY terisi di .env.

    py -3 scripts/migrate_accounts_to_supabase.py            # uji coba, tidak menulis apa pun
    py -3 scripts/migrate_accounts_to_supabase.py --apply    # pindahkan sungguhan

Yang dipindahkan: email, hash kata sandi, dan tanggal daftar. Kata sandi tidak pernah dibaca
sebagai teks asli. Sesi lama tidak ikut, jadi pengguna cukup masuk lagi. Langganan notifikasi push
di SQLite diarahkan ke id akun baru. Aman dijalankan ulang.
"""

from __future__ import annotations

import argparse
from contextlib import closing
from pathlib import Path
import sqlite3
import sys
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend.config import get_settings  # noqa: E402
from backend.supabase_service import SupabaseError, SupabaseService  # noqa: E402


def migrate(db_path: str | Path, service: Any, *, apply: bool) -> dict[str, int]:
    stats = {"users": 0, "created": 0, "existing": 0, "push_updated": 0}
    with closing(sqlite3.connect(str(db_path))) as conn:
        conn.row_factory = sqlite3.Row
        has_users = conn.execute(
            "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'users'"
        ).fetchone()
        users = conn.execute("SELECT * FROM users ORDER BY id").fetchall() if has_users else []
        new_ids: dict[str, str] = {}

        for row in users:
            stats["users"] += 1
            email = str(row["email"]).strip().lower()
            found = service.select("app_users", columns="id", filters=[("email", "eq", email)], limit=1)
            if found:
                new_ids[str(row["id"])] = str(found[0]["id"])
                stats["existing"] += 1
                continue
            stats["created"] += 1
            if not apply:
                continue
            created = service.insert(
                "app_users",
                [
                    {
                        "email": email,
                        "password_hash": row["password_hash"],
                        "created_at": row["created_at"],
                    }
                ],
                returning=True,
            )
            user_id = str(created[0]["id"])
            new_ids[str(row["id"])] = user_id
            service.upsert(
                "profiles",
                [{"id": user_id, "email": email, "display_name": email.split("@")[0][:80]}],
                on_conflict="id",
            )

        if apply:
            with conn:
                for old_id, new_id in new_ids.items():
                    # Id lama berupa angka. Id UUID (sudah dipindah) berisi tanda hubung dan tidak disentuh.
                    cursor = conn.execute(
                        "UPDATE push_subscriptions SET user_id = ? WHERE user_id = ?", (new_id, old_id)
                    )
                    stats["push_updated"] += cursor.rowcount
    return stats


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--apply", action="store_true", help="tulis ke Supabase (tanpa ini hanya uji coba)")
    args = parser.parse_args()

    settings = get_settings()
    service = SupabaseService(settings)
    if not service.enabled:
        print("SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY belum diisi di .env.")
        return 1
    if not Path(settings.db_path).exists():
        print(f"Tidak ada database lama di {settings.db_path}. Tidak ada yang dipindahkan.")
        return 0
    try:
        stats = migrate(settings.db_path, service, apply=args.apply)
    except SupabaseError as error:
        print(f"Gagal: {error}. Pastikan migrasi 003 sudah dijalankan dan kunci service-role benar.")
        return 1
    mode = "DIPINDAHKAN" if args.apply else "UJI COBA (tambahkan --apply untuk memindahkan)"
    print(f"{mode}: {stats['users']} akun di SQLite, {stats['created']} baru, "
          f"{stats['existing']} sudah ada di Supabase, {stats['push_updated']} langganan push diarahkan.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
