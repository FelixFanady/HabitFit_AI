"""Normalisasi jadwal latihan mingguan dari keluaran model."""

from __future__ import annotations

import re
from typing import Any

DAYS = ("Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu")
_DAY_ALIASES = {
    "senin": "Senin", "monday": "Senin", "mon": "Senin",
    "selasa": "Selasa", "tuesday": "Selasa", "tue": "Selasa",
    "rabu": "Rabu", "wednesday": "Rabu", "wed": "Rabu",
    "kamis": "Kamis", "thursday": "Kamis", "thu": "Kamis",
    "jumat": "Jumat", "jum'at": "Jumat", "friday": "Jumat", "fri": "Jumat",
    "sabtu": "Sabtu", "saturday": "Sabtu", "sat": "Sabtu",
    "minggu": "Minggu", "ahad": "Minggu", "sunday": "Minggu", "sun": "Minggu",
}
_TIME_RE = re.compile(r"^\s*(\d{1,2})\s*[:.]\s*(\d{2})\s*$")
MAX_ITEMS = 7
MAX_TITLE_CHARS = 40
MIN_MINUTES, MAX_MINUTES, DEFAULT_MINUTES = 5, 180, 30


def _kind(title: str, declared: Any) -> str:
    text = f"{declared or ''} {title}".lower()
    if re.search(r"sepeda|bike|cycl", text):
        return "bike"
    if re.search(r"beban|strength|gym|angkat|otot|yoga|pilates|core", text):
        return "strength"
    return "run"


def normalize_weekly_schedule(raw: Any) -> list[dict[str, Any]]:
    """Ubah `weekly_schedule` dari model menjadi daftar rapi dan aman.

    Entri dengan hari atau jam tidak valid dibuang. Judul dipendekkan, durasi dibatasi
    5 sampai 180 menit, satu sesi per hari (entri pertama menang).
    """
    if not isinstance(raw, list):
        return []
    result: list[dict[str, Any]] = []
    used_days: set[str] = set()
    for entry in raw:
        if not isinstance(entry, dict):
            continue
        day = _DAY_ALIASES.get(str(entry.get("day", "")).strip().lower())
        match = _TIME_RE.match(str(entry.get("time", "")))
        title = " ".join(re.sub(r"[*_`#]+", "", str(entry.get("title", ""))).split())
        if not day or not match or not title or day in used_days:
            continue
        hour, minute = int(match.group(1)), int(match.group(2))
        if hour > 23 or minute > 59:
            continue
        try:
            minutes = int(float(entry.get("duration_minutes", DEFAULT_MINUTES)))
        except (TypeError, ValueError):
            minutes = DEFAULT_MINUTES
        minutes = min(MAX_MINUTES, max(MIN_MINUTES, minutes))
        if len(title) > MAX_TITLE_CHARS:
            title = title[: MAX_TITLE_CHARS - 1].rsplit(" ", 1)[0].rstrip(",;:- ") + "…"
        used_days.add(day)
        result.append(
            {
                "day": day,
                "title": title[0].upper() + title[1:],
                "time": f"{hour:02d}:{minute:02d}",
                "duration_minutes": minutes,
                "type": _kind(title, entry.get("type")),
            }
        )
        if len(result) >= MAX_ITEMS:
            break
    order = {name: i for i, name in enumerate(DAYS)}
    return sorted(result, key=lambda item: order[item["day"]])
