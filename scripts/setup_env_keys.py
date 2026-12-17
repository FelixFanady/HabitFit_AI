"""Lengkapi .env untuk fitur push dan YouTube tanpa menimpa nilai yang sudah ada.

Jalankan:  py -3 scripts/setup_env_keys.py
- Membuat pasangan kunci VAPID baru bila VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY belum ada.
- Menambahkan baris kosong untuk YOUTUBE_API_KEY agar tinggal diisi.
Kunci privat tidak pernah dicetak ke layar.
"""

from __future__ import annotations

from pathlib import Path
import sys

ENV_PATH = Path(__file__).resolve().parents[1] / ".env"


def existing_keys(text: str) -> set[str]:
    keys = set()
    for line in text.splitlines():
        stripped = line.strip()
        if stripped and not stripped.startswith("#") and "=" in stripped:
            keys.add(stripped.split("=", 1)[0].strip())
    return keys


def vapid_pair() -> tuple[str, str]:
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from generate_vapid_keys import _b64url  # noqa: PLC0415
    from cryptography.hazmat.primitives import serialization
    from cryptography.hazmat.primitives.asymmetric import ec

    private_key = ec.generate_private_key(ec.SECP256R1())
    private_raw = private_key.private_numbers().private_value.to_bytes(32, "big")
    public_raw = private_key.public_key().public_bytes(
        serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint
    )
    return _b64url(public_raw), _b64url(private_raw)


def main() -> int:
    if not ENV_PATH.exists():
        print(f".env tidak ditemukan di {ENV_PATH}")
        return 1
    text = ENV_PATH.read_text(encoding="utf-8")
    keys = existing_keys(text)
    blocks: list[str] = []

    if not {"VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY"} & keys:
        try:
            public, private = vapid_pair()
        except ImportError:
            print("Paket 'cryptography' belum ada. Jalankan: py -3 -m pip install -r backend/requirements.txt")
            return 1
        blocks.append(
            "# Notifikasi push (Web Push / VAPID). Jangan diganti setelah produksi berjalan.\n"
            f"VAPID_PUBLIC_KEY={public}\nVAPID_PRIVATE_KEY={private}\n"
            "VAPID_SUBJECT=mailto:admin@habitfit.app"
        )
        print(f"VAPID dibuat. Kunci publik: {public[:12]}... (kunci privat tidak ditampilkan)")
    else:
        print("VAPID sudah ada, tidak diubah.")

    if "YOUTUBE_API_KEY" not in keys:
        blocks.append("# YouTube Data API v3: tempel API key di sini.\nYOUTUBE_API_KEY=")
        print("Baris YOUTUBE_API_KEY= ditambahkan, tinggal diisi.")

    if blocks:
        separator = "" if text.endswith("\n") else "\n"
        ENV_PATH.write_text(text + separator + "\n" + "\n\n".join(blocks) + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
