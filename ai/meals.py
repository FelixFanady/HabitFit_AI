"""Normalisasi saran menu dari Nutrition AI."""

from __future__ import annotations

import re
from typing import Any

from .safety import allergen_terms, find_allergen_hits

MAX_MEALS = 5
MAX_NAME_CHARS = 40
MIN_KCAL, MAX_KCAL = 20, 1500
MAX_PROTEIN_G = 150


def _number(value: Any) -> float | None:
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return float(value)
    if isinstance(value, str):
        match = re.search(r"\d+(?:[.,]\d+)?", value)
        if match:
            return float(match.group(0).replace(",", "."))
    return None


def normalize_meal_suggestions(raw: Any, allergies: Any = None) -> list[dict[str, Any]]:
    """Rapikan `meal_suggestions` dari model dan buang menu yang memuat alergen pengguna.

    Penyaringan alergen bersifat deterministik, tidak bergantung pada kepatuhan model.
    """
    if not isinstance(raw, list):
        return []
    terms = allergen_terms(allergies)
    seen: set[str] = set()
    result: list[dict[str, Any]] = []
    for entry in raw:
        if not isinstance(entry, dict):
            continue
        name = " ".join(re.sub(r"[*_`#]+", "", str(entry.get("name", ""))).split())
        kcal = _number(entry.get("calories_kcal"))
        protein = _number(entry.get("protein_g"))
        if not name or kcal is None or not (MIN_KCAL <= kcal <= MAX_KCAL):
            continue
        if len(name) > MAX_NAME_CHARS:
            name = name[: MAX_NAME_CHARS - 1].rsplit(" ", 1)[0].rstrip(",;:- ") + "…"
        name = name[0].upper() + name[1:]
        key = name.lower()
        if key in seen or (terms and find_allergen_hits(name, terms)):
            continue
        seen.add(key)
        result.append(
            {
                "name": name,
                "calories_kcal": int(round(kcal)),
                "protein_g": round(min(MAX_PROTEIN_G, max(0.0, protein or 0.0)), 1),
            }
        )
        if len(result) >= MAX_MEALS:
            break
    return result
