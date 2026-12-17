"""Buat pasangan kunci VAPID untuk Web Push HabitFit.

Jalankan sekali:  py -3 scripts/generate_vapid_keys.py
Salin dua baris hasilnya ke .env (VAPID_PUBLIC_KEY dan VAPID_PRIVATE_KEY).
Butuh paket `cryptography` (ikut terpasang bersama pywebpush dari backend/requirements.txt).
"""

from __future__ import annotations

import base64

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec


def _b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def main() -> None:
    private_key = ec.generate_private_key(ec.SECP256R1())
    private_raw = private_key.private_numbers().private_value.to_bytes(32, "big")
    public_raw = private_key.public_key().public_bytes(
        serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint
    )
    print(f"VAPID_PUBLIC_KEY={_b64url(public_raw)}")
    print(f"VAPID_PRIVATE_KEY={_b64url(private_raw)}")


if __name__ == "__main__":
    main()
