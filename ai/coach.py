"""Latihan terpandu (Fitness AI) dan menu harian (Nutrition AI) yang dibuat sesuai permintaan.

Model hanya memberi usulan. Semua angka dijepit ke rentang aman dan menu beralergen dibuang
secara deterministik di sini, tidak bergantung pada kepatuhan model.
"""

from __future__ import annotations

import json
import re
from typing import Any, Callable

from .meals import normalize_meal_suggestions
from .openrouter_client import OpenRouterError
from .safety import allergen_terms, find_allergen_hits

MAX_EXERCISES = 8
MAX_DAILY_MEALS = 5
ROUTINE_TYPES = ("run", "bike", "strength")
INTENSITIES = ("Ringan", "Sedang", "Berat")

ChatFn = Callable[..., Any]

WORKOUT_PROMPT = """Kamu adalah Fitness AI di aplikasi HabitFit. Susun satu sesi latihan
terpandu berbahasa Indonesia untuk sesi yang diminta. Latihan harus aman untuk kondisi
medis dan alergi pengguna, cocok untuk pemula sampai menengah, tanpa alat kecuali
disebut, dan total waktunya mendekati durasi sesi. Mulai dengan pemanasan dan akhiri
dengan pendinginan. Jangan mendiagnosis atau menjanjikan hasil.

Kembalikan JSON saja dengan kunci:
- intensity: "Ringan" | "Sedang" | "Berat"
- safety_note: string (1 kalimat pendek, maksimal 15 kata)
- exercises: {name: string (maksimal 4 kata), sets: integer, work_seconds: integer,
  rest_seconds: integer, reps: string (opsional, mis. "12 kali"),
  tip: string (1 kalimat pendek cara melakukan dengan benar),
  youtube_query: string (kata kunci pencarian YouTube untuk tutorial gerakan ini,
  bahasa Indonesia, maksimal 6 kata)}[] (4 sampai 8 gerakan)
"""

MEALS_PROMPT = """Kamu adalah Nutrition AI di aplikasi HabitFit. Usulkan menu makanan
Indonesia untuk satu hari sesuai target kalori dan protein pengguna. Menu wajib bebas dari
alergen pengguna, aman untuk kondisi medisnya, mudah dimasak di rumah, dan berbeda dari
menu yang diminta untuk dihindari. Variasikan bahan setiap hari.

Kembalikan JSON saja dengan kunci:
- meals: {name: string (maksimal 5 kata), meal_type: "Sarapan" | "Makan siang" |
  "Makan malam" | "Camilan", calories_kcal: integer, protein_g: number,
  youtube_query: string (kata kunci pencarian YouTube untuk resep cara memasak menu ini,
  maksimal 6 kata)}[] (4 sampai 5 menu)
"""

MEAL_TYPES = ("Sarapan", "Makan siang", "Makan malam", "Camilan")

PANTRY_PROMPT = """Kamu adalah Nutrition AI di aplikasi HabitFit. Pengguna ingin memasak dari
bahan yang ada di dapurnya. {source} Usulkan 3 sampai 4 menu Indonesia sederhana yang
sebagian besar memakai bahan itu, sehat, sesuai target gizi, aman untuk kondisi medis, dan
TIDAK memakai alergen pengguna sama sekali. Bumbu dasar (garam, gula, minyak, bawang,
air) boleh dianggap tersedia. Jangan mengarang bahan yang tidak terlihat atau tidak disebut.

Kembalikan JSON saja dengan kunci:
- ingredients: string[] (bahan yang terdeteksi atau disebut, nama singkat bahasa Indonesia)
- meals: {{name: string (maksimal 5 kata), calories_kcal: integer, protein_g: number,
  cook_minutes: integer, uses: string[] (bahan dari dapur yang dipakai),
  missing: string[] (bahan tambahan yang perlu dibeli, boleh kosong, maksimal 3),
  youtube_query: string (kata kunci pencarian YouTube untuk resep menu ini, maksimal 6 kata)}}[]
"""
PANTRY_FROM_PHOTO = "Kenali dulu bahan makanan yang terlihat di foto dapur atau kulkas ini."
PANTRY_FROM_TEXT = "Bahan yang dimiliki pengguna ada di pesan."
MAX_PANTRY_INGREDIENTS = 15
MAX_PANTRY_MEALS = 4


def _clean(text: Any, max_chars: int) -> str:
    flat = " ".join(re.sub(r"[*_`#|<>]+", "", str(text or "")).split())
    if len(flat) <= max_chars:
        return flat
    return flat[: max_chars - 1].rsplit(" ", 1)[0].rstrip(",;:- ") + "…"


def _int(value: Any, default: int, lo: int, hi: int) -> int:
    if isinstance(value, bool):
        return default
    try:
        number = int(round(float(value)))
    except (TypeError, ValueError):
        return default
    return max(lo, min(hi, number))


def _parse_json(content: str) -> dict[str, Any]:
    cleaned = content.strip()
    fence = re.match(r"^```(?:json)?\s*(.*?)\s*```$", cleaned, flags=re.DOTALL)
    if fence:
        cleaned = fence.group(1).strip()
    try:
        parsed = json.loads(cleaned)
    except json.JSONDecodeError as error:
        raise OpenRouterError("Model tidak mengembalikan JSON yang valid.") from error
    if not isinstance(parsed, dict):
        raise OpenRouterError("JSON dari model bukan objek.")
    return parsed


def sanitize_routine(raw: Any) -> dict[str, Any]:
    """Sesi dari klien: judul, durasi, dan jenis latihan. Nilai di luar batas dijepit."""
    routine = raw if isinstance(raw, dict) else {}
    kind = str(routine.get("type") or routine.get("icon") or "run").lower()
    return {
        "title": _clean(routine.get("title"), 40) or "Latihan harian",
        "duration_minutes": _int(routine.get("duration_minutes"), 30, 5, 120),
        "type": kind if kind in ROUTINE_TYPES else "run",
    }


def normalize_workout(raw: Any, routine: dict[str, Any]) -> dict[str, Any]:
    """Rapikan jawaban Fitness AI menjadi langkah timer yang pasti valid."""
    data = raw if isinstance(raw, dict) else {}
    exercises: list[dict[str, Any]] = []
    seen: set[str] = set()
    for entry in data.get("exercises") or []:
        if not isinstance(entry, dict):
            continue
        name = _clean(entry.get("name"), 32)
        if not name or name.lower() in seen:
            continue
        seen.add(name.lower())
        name = name[0].upper() + name[1:]
        query = _clean(entry.get("youtube_query"), 60) or f"cara {name} yang benar"
        exercises.append(
            {
                "name": name,
                "sets": _int(entry.get("sets"), 1, 1, 5),
                "work_seconds": _int(entry.get("work_seconds"), 40, 10, 600),
                "rest_seconds": _int(entry.get("rest_seconds"), 20, 0, 180),
                "reps": _clean(entry.get("reps"), 20),
                "tip": _clean(entry.get("tip"), 110),
                "youtube_query": query,
            }
        )
        if len(exercises) >= MAX_EXERCISES:
            break
    if not exercises:
        raise OpenRouterError("Fitness AI tidak memberi gerakan latihan.")
    intensity = str(data.get("intensity") or "").capitalize()
    return {
        "title": routine["title"],
        "duration_minutes": routine["duration_minutes"],
        "intensity": intensity if intensity in INTENSITIES else "Sedang",
        "safety_note": _clean(data.get("safety_note"), 120),
        "exercises": exercises,
    }


def normalize_daily_meals(raw: Any, allergies: Any = None) -> list[dict[str, Any]]:
    """Menu harian: validasi gizi dan alergen memakai aturan yang sama dengan saran rencana."""
    data = raw if isinstance(raw, dict) else {}
    meals: list[dict[str, Any]] = []
    seen: set[str] = set()
    for entry in data.get("meals") or []:
        if not isinstance(entry, dict):
            continue
        checked = normalize_meal_suggestions([entry], allergies)
        if not checked:
            continue
        meal = checked[0]
        key = meal["name"].lower()
        if key in seen:
            continue
        seen.add(key)
        meal_type = str(entry.get("meal_type") or "")
        meal["meal_type"] = meal_type if meal_type in MEAL_TYPES else ""
        meal["youtube_query"] = _clean(entry.get("youtube_query"), 60) or f"resep {meal['name']}"
        meals.append(meal)
        if len(meals) >= MAX_DAILY_MEALS:
            break
    if not meals:
        raise OpenRouterError("Nutrition AI tidak memberi menu yang aman.")
    return meals


def _clean_list(values: Any, limit: int, max_chars: int = 30) -> list[str]:
    result: list[str] = []
    seen: set[str] = set()
    for value in values if isinstance(values, list) else []:
        text = _clean(value, max_chars).strip(" .,;:-")
        if not text or text.lower() in seen:
            continue
        seen.add(text.lower())
        result.append(text[0].upper() + text[1:])
        if len(result) >= limit:
            break
    return result


def normalize_pantry(raw: Any, allergies: Any = None, typed: list[str] | None = None) -> dict[str, Any]:
    """Rapikan saran "Siapkan Menu". Menu yang memakai alergen dibuang secara deterministik,
    bahan dapur yang termasuk alergen ditandai agar pengguna tahu bahan itu tidak dipakai."""
    data = raw if isinstance(raw, dict) else {}
    terms = allergen_terms(allergies)
    ingredients = _clean_list([*(typed or []), *(data.get("ingredients") or [])], MAX_PANTRY_INGREDIENTS)
    flagged = [item for item in ingredients if terms and find_allergen_hits(item, terms)]

    meals: list[dict[str, Any]] = []
    for entry in data.get("meals") or []:
        if not isinstance(entry, dict):
            continue
        checked = normalize_meal_suggestions([entry], allergies)
        if not checked:
            continue
        meal = checked[0]
        uses = _clean_list(entry.get("uses"), 6)
        missing = _clean_list(entry.get("missing"), 3)
        if terms and any(find_allergen_hits(item, terms) for item in [*uses, *missing]):
            continue
        if any(m["name"].lower() == meal["name"].lower() for m in meals):
            continue
        meal.update(
            {
                "cook_minutes": _int(entry.get("cook_minutes"), 20, 5, 180),
                "uses": uses,
                "missing": missing,
                "youtube_query": _clean(entry.get("youtube_query"), 60) or f"resep {meal['name']}",
            }
        )
        meals.append(meal)
        if len(meals) >= MAX_PANTRY_MEALS:
            break
    if not meals:
        raise OpenRouterError("Nutrition AI belum menemukan menu aman dari bahan ini.")
    return {"ingredients": ingredients, "allergen_warnings": flagged, "meals": meals}


def _profile_context(profile: dict[str, Any]) -> dict[str, Any]:
    keys = (
        "age",
        "sex",
        "height_cm",
        "weight_kg",
        "target_weight_kg",
        "goal",
        "activity_level",
        "dietary_preferences",
        "food_allergies",
        "medical_history",
    )
    return {key: profile.get(key) for key in keys if profile.get(key) not in (None, "", [])}


def generate_workout(call_chat: ChatFn, routine: Any, profile: dict[str, Any]) -> dict[str, Any]:
    session = sanitize_routine(routine)
    message = (
        f"SESI:\n{json.dumps(session, ensure_ascii=False)}\n\n"
        f"PROFIL:\n{json.dumps(_profile_context(profile), ensure_ascii=False)}"
    )
    completion = call_chat(
        system_prompt=WORKOUT_PROMPT,
        user_message=message,
        model_env_key="OPENROUTER_FITNESS_MODEL",
        temperature=0.3,
        response_mime_type="application/json",
    )
    result = normalize_workout(_parse_json(completion.content), session)
    result["provider_used"] = completion.provider_used
    return result


def generate_pantry_meals(
    call_chat: ChatFn,
    call_vision: ChatFn | None,
    profile: dict[str, Any],
    *,
    ingredients: list[str],
    targets: dict[str, Any],
    image_bytes: bytes | None = None,
    mime_type: str = "image/jpeg",
) -> dict[str, Any]:
    """Saran menu dari isi dapur: foto (Vision) dan/atau daftar bahan yang diketik."""
    typed = _clean_list(ingredients, MAX_PANTRY_INGREDIENTS)
    context = {
        "bahan_diketik": typed,
        "target_kalori_kkal": targets.get("calories_kcal"),
        "target_protein_g": targets.get("protein_g"),
    }
    message = (
        f"DAPUR:\n{json.dumps(context, ensure_ascii=False)}\n\n"
        f"PROFIL:\n{json.dumps(_profile_context(profile), ensure_ascii=False)}"
    )
    if image_bytes:
        if call_vision is None:
            raise OpenRouterError("Analisis foto dapur membutuhkan provider Vision AI.")
        completion = call_vision(
            image_bytes=image_bytes,
            mime_type=mime_type,
            system_prompt=PANTRY_PROMPT.format(source=PANTRY_FROM_PHOTO),
            user_prompt=message,
        )
    else:
        if not typed:
            raise OpenRouterError("Tidak ada bahan untuk diolah.")
        completion = call_chat(
            system_prompt=PANTRY_PROMPT.format(source=PANTRY_FROM_TEXT),
            user_message=message,
            model_env_key="OPENROUTER_NUTRITION_MODEL",
            temperature=0.5,
            response_mime_type="application/json",
        )
    result = normalize_pantry(_parse_json(completion.content), profile.get("food_allergies"), typed)
    result["provider_used"] = completion.provider_used
    return result


WEEKLY_PROMPT = """Kamu adalah Progress AI di aplikasi HabitFit. Evaluasi 7 hari terakhir
pengguna dari data asupan, berat, dan hari aktif. Bicara langsung ke pengguna sebagai "kamu",
hangat dan jujur, tanpa istilah medis dan tanpa menghakimi. Hari tanpa catatan berarti belum
dicatat, bukan tidak makan. Jangan mengarang angka di luar data.

Kembalikan JSON saja dengan kunci:
- summary: string (1 kalimat utuh, maksimal 20 kata, inti minggu ini)
- highlights: string[] (2 sampai 3 frasa singkat maksimal 5 kata, hal yang sudah baik atau perlu dicatat)
- focus: string (1 kalimat utuh maksimal 15 kata, satu fokus untuk minggu depan)
"""


def _sentence(text: Any, max_chars: int) -> str:
    cleaned = _clean(text, max_chars).rstrip("…").strip()
    if cleaned and cleaned[-1] not in ".!?":
        cleaned += "."
    return cleaned[:1].upper() + cleaned[1:]


def normalize_weekly_review(raw: Any) -> dict[str, Any]:
    data = raw if isinstance(raw, dict) else {}
    summary = _sentence(data.get("summary"), 160)
    if not summary:
        raise OpenRouterError("Progress AI tidak memberi evaluasi.")
    return {
        "summary": summary,
        "highlights": _clean_list(data.get("highlights"), 3, 40),
        "focus": _sentence(data.get("focus"), 120),
    }


def generate_weekly_review(
    call_chat: ChatFn,
    profile: dict[str, Any],
    *,
    days: list[dict[str, Any]],
    targets: dict[str, Any],
) -> dict[str, Any]:
    week = [
        {
            "tanggal": str(day.get("date") or "")[:10],
            "kalori_kkal": day.get("kcal"),
            "protein_g": day.get("protein"),
            "berat_kg": day.get("weight"),
            "aktif": bool(day.get("active")),
        }
        for day in days[:7]
        if isinstance(day, dict)
    ]
    context = {
        "target_kalori_kkal": targets.get("calories_kcal"),
        "target_protein_g": targets.get("protein_g"),
        "target_berat_kg": profile.get("target_weight_kg"),
        "tujuh_hari": week,
    }
    message = (
        f"MINGGU_INI:\n{json.dumps(context, ensure_ascii=False)}\n\n"
        f"PROFIL:\n{json.dumps(_profile_context(profile), ensure_ascii=False)}"
    )
    completion = call_chat(
        system_prompt=WEEKLY_PROMPT,
        user_message=message,
        model_env_key="OPENROUTER_PROGRESS_MODEL",
        temperature=0.3,
        response_mime_type="application/json",
    )
    result = normalize_weekly_review(_parse_json(completion.content))
    result["provider_used"] = completion.provider_used
    return result


def generate_daily_meals(
    call_chat: ChatFn,
    profile: dict[str, Any],
    *,
    date: str,
    targets: dict[str, Any],
    avoid: list[str],
) -> dict[str, Any]:
    context = {
        "tanggal": date,
        "target_kalori_kkal": targets.get("calories_kcal"),
        "target_protein_g": targets.get("protein_g"),
        "hindari_menu": [_clean(name, 40) for name in avoid[:10]],
    }
    message = (
        f"HARI_INI:\n{json.dumps(context, ensure_ascii=False)}\n\n"
        f"PROFIL:\n{json.dumps(_profile_context(profile), ensure_ascii=False)}"
    )
    completion = call_chat(
        system_prompt=MEALS_PROMPT,
        user_message=message,
        model_env_key="OPENROUTER_NUTRITION_MODEL",
        temperature=0.6,
        response_mime_type="application/json",
    )
    meals = normalize_daily_meals(_parse_json(completion.content), profile.get("food_allergies"))
    return {"date": date, "meals": meals, "provider_used": completion.provider_used}
