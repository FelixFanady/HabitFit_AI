"""Isi kunci VAPID (notifikasi push) di .env tanpa menimpa nilai yang sudah terisi.

Jalankan:  py -3 scripts/setup_env_keys.py
- Baris VAPID_PUBLIC_KEY= / VAPID_PRIVATE_KEY= yang kosong diisi pasangan kunci baru.
- Bila barisnya belum ada, ditambahkan di akhir file.
Kunci privat tidak pernah dicetak ke layar.
"""

from __future__ import annotations

from pathlib import Path
import sys

ENV_PATH = Path(__file__).resolve().parents[1] / ".env"
VAPID_KEYS = ("VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY")


def parse(lines: list[str]) -> dict[str, tuple[int, str]]:
    """Nama kunci -> (nomor baris, nilai) untuk baris KEY=VALUE."""
    found: dict[str, tuple[int, str]] = {}
    for index, line in enumerate(lines):
        stripped = line.strip()
        if stripped and not stripped.startswith("#") and "=" in stripped:
            key, value = stripped.split("=", 1)
            found.setdefault(key.strip(), (index, value.strip()))
    return found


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
        print(f".env tidak ditemukan di {ENV_PATH}. Salin dulu .env.example menjadi .env.")
        return 1
    lines = ENV_PATH.read_text(encoding="utf-8").splitlines()
    found = parse(lines)
    if all(found.get(key, (0, ""))[1] for key in VAPID_KEYS):
        print("VAPID sudah terisi, tidak diubah.")
        return 0
    try:
        public, private = vapid_pair()
    except ImportError:
        print("Paket 'cryptography' belum ada. Jalankan: py -3 -m pip install -r backend/requirements.txt")
        return 1
    for key, value in zip(VAPID_KEYS, (public, private)):
        if key in found:
            lines[found[key][0]] = f"{key}={value}"
        else:
            lines.append(f"{key}={value}")
    if "VAPID_SUBJECT" not in found:
        lines.append("VAPID_SUBJECT=mailto:admin@example.com")
    ENV_PATH.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"VAPID dibuat. Kunci publik: {public[:12]}... (kunci privat tidak ditampilkan)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
