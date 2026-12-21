"""Penjaga keamanan deterministik di atas keluaran LLM.

Medical AI memberi pertimbangan berbasis LLM. Modul ini menambahkan batas keras yang tidak
bergantung pada model: rentang kalori dan protein yang masuk akal serta pemeriksaan alergen.
Setiap koreksi dicatat di `safety_adjustments` agar tetap transparan bagi pengguna.
"""

from __future__ import annotations

import re
from typing import Any

MIN_KCAL = {"male": 1500, "female": 1200}
DEFAULT_MIN_KCAL = 1500
MAX_KCAL = 4500
PROTEIN_G_PER_KG_RANGE = (0.8, 2.2)
VALID_SAFETY_STATUS = {"safe", "caution", "veto"}

# Kata kunci yang dianggap termasuk dalam suatu alergi umum di dapur Indonesia.
ALLERGEN_ALIASES: dict[str, tuple[str, ...]] = {
    "kacang": ("kacang", "peanut", "bumbu kacang", "sambal kacang"),
    "seafood": ("seafood", "udang", "kepiting", "cumi", "kerang", "lobster", "ikan", "tuna", "salmon"),
    "udang": ("udang", "shrimp", "rebon"),
    "ikan": ("ikan", "tuna", "salmon", "tongkol", "kembung", "lele", "nila", "bandeng"),
    "susu": ("susu", "keju", "yogurt", "yoghurt", "mentega", "dairy"),
    "telur": ("telur", "egg"),
    "gluten": ("gluten", "gandum", "terigu", "roti", "mie"),
    "kedelai": ("kedelai", "tahu", "tempe", "kecap", "edamame", "soy"),
}

_NEGATION = r"(?:tanpa|bebas|hindari|non|tidak\s+(?:ada|mengandung)|free)"


def _to_number(value: Any) -> float | None:
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return float(value)
    if isinstance(value, str):
        match = re.search(r"\d+(?:[.,]\d+)?", value)
        if match:
            return float(match.group(0).replace(",", "."))
    return None


def allergen_terms(allergies: Any) -> set[str]:
    terms: set[str] = set()
    for item in allergies or []:
        text = str(item).strip().lower()
        if not text:
            continue
        terms.add(text)
        for key, aliases in ALLERGEN_ALIASES.items():
            if key in text or text in aliases:
                terms.update(aliases)
    return terms


def find_allergen_hits(text: str, terms: set[str]) -> list[str]:
    """Cari alergen dalam teks. Frasa seperti "tanpa kacang" tidak dihitung."""
    lowered = text.lower()
    hits: list[str] = []
    for term in sorted(terms):
        for match in re.finditer(r"(?<![a-z])" + re.escape(term), lowered):
            prefix = lowered[: match.start()][-30:]
            if re.search(_NEGATION + r"\W+(?:\w+\W+){0,2}$", prefix):
                continue
            hits.append(term)
            break
    return hits


def _append_unique(items: list[str], message: str) -> None:
    if message not in items:
        items.append(message)


def apply_safety_guard(plan: dict[str, Any], profile: dict[str, Any]) -> dict[str, Any]:
    """Koreksi rencana harian bila melanggar batas keras. Mengembalikan dict yang sama."""
    adjustments: list[str] = []
    sex = str(profile.get("sex", "")).lower()
    floor = MIN_KCAL.get(sex, DEFAULT_MIN_KCAL)

    kcal = _to_number(plan.get("daily_calorie_target_kcal"))
    if kcal is not None:
        corrected = int(round(min(MAX_KCAL, max(floor, kcal))))
        if corrected != int(round(kcal)):
            adjustments.append(
                f"Target kalori {int(round(kcal))} kkal berada di luar batas aman "
                f"({floor}-{MAX_KCAL} kkal), disesuaikan menjadi {corrected} kkal."
            )
        plan["daily_calorie_target_kcal"] = corrected

    weight = _to_number(profile.get("weight_kg"))
    protein = _to_number(plan.get("daily_protein_target_g"))
    if protein is not None:
        if weight:
            low = int(round(PROTEIN_G_PER_KG_RANGE[0] * weight))
            high = int(round(PROTEIN_G_PER_KG_RANGE[1] * weight))
            corrected_protein = int(round(min(high, max(low, protein))))
            if corrected_protein != int(round(protein)):
                adjustments.append(
                    f"Target protein {int(round(protein))} g di luar rentang aman "
                    f"({low}-{high} g), disesuaikan menjadi {corrected_protein} g."
                )
        else:
            corrected_protein = int(round(max(0, protein)))
        plan["daily_protein_target_g"] = corrected_protein

    terms = allergen_terms(profile.get("food_allergies"))
    today_plan = plan.get("today_plan")
    if terms and isinstance(today_plan, dict) and isinstance(today_plan.get("nutrition"), list):
        kept: list[Any] = []
        for entry in today_plan["nutrition"]:
            hits = find_allergen_hits(str(entry), terms) if isinstance(entry, str) else []
            if hits:
                adjustments.append(
                    f'Menu "{entry}" dihapus karena mengandung bahan terkait alergi ({hits[0]}).'
                )
            else:
                kept.append(entry)
        today_plan["nutrition"] = kept

    plan["medical_veto_triggered"] = bool(plan.get("medical_veto_triggered", False))
    if adjustments:
        plan["medical_veto_triggered"] = True
        note = str(plan.get("medical_adjustment_note") or "").strip()
        guard_note = "Penjaga keamanan sistem: " + " ".join(adjustments)
        plan["medical_adjustment_note"] = f"{note} {guard_note}".strip()
        safety_notes = plan.get("safety_notes")
        if not isinstance(safety_notes, list):
            safety_notes = []
        for message in adjustments:
            _append_unique(safety_notes, message)
        plan["safety_notes"] = safety_notes
    plan["safety_adjustments"] = adjustments
    return plan


def guard_food_result(result: dict[str, Any], profile: dict[str, Any] | None) -> dict[str, Any]:
    """Normalisasi hasil Food Vision AI dan paksa status `veto` bila ada alergen."""
    profile = profile or {}
    for key, upper in (("calories_kcal", 5000), ("protein_g", 500), ("carbs_g", 1000), ("fat_g", 500)):
        number = _to_number(result.get(key))
        if number is None:
            result[key] = 0
        else:
            bounded = min(upper, max(0, number))
            result[key] = int(round(bounded)) if key == "calories_kcal" else round(bounded, 1)

    status = str(result.get("medical_safety_status", "")).lower()
    if status not in VALID_SAFETY_STATUS:
        status = "caution"
    result["food_name"] = str(result.get("food_name") or "Makanan tidak dikenali")

    combined_text = " ".join(
        [
            result["food_name"],
            str(result.get("medical_warning") or ""),
            str(result.get("nutrition_note") or ""),
        ]
    ).lower()
    explicit_is_food = result.get("is_food")
    is_food = True
    if explicit_is_food is False:
        is_food = False
    elif result.get("calories_kcal", 0) == 0 and any(
        phrase in combined_text
        for phrase in ("bukan makanan", "tidak ada makanan", "tidak terdeteksi makanan", "no food")
    ):
        is_food = False
    result["is_food"] = is_food

    if not is_food:
        result["calories_kcal"] = 0
        result["protein_g"] = 0
        result["carbs_g"] = 0
        result["fat_g"] = 0
        result["medical_safety_status"] = "veto"
        result["is_safe"] = False
        if not result.get("medical_warning"):
            result["medical_warning"] = "Foto ini bukan makanan atau minuman."
        return result

    ingredients = result.get("detected_ingredients")
    haystack = " ".join(
        [result["food_name"]] + [str(i) for i in ingredients] if isinstance(ingredients, list)
        else [result["food_name"]]
    )
    terms = allergen_terms(profile.get("food_allergies"))
    hits = find_allergen_hits(haystack, terms) if terms else []
    warning = str(result.get("medical_warning") or "")
    if hits:
        status = "veto"
        warning = (
            f"Terdeteksi bahan terkait alergi kamu ({hits[0]}). Hindari makanan ini. " + warning
        ).strip()
        result["allergen_hits"] = hits
    result["medical_safety_status"] = status
    result["is_safe"] = status == "safe"
    result["medical_warning"] = warning
    return result
