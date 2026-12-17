"""Latihan terpandu dan menu harian: nilai dari model dijepit dan alergen dibuang."""

from __future__ import annotations

from types import SimpleNamespace

import pytest

from ai import coach
from ai.openrouter_client import OpenRouterError


def _chat(content: str):
    def call(**_kwargs):
        return SimpleNamespace(content=content, provider_used="gemini")

    return call


def test_sanitize_routine_clamps_values():
    routine = coach.sanitize_routine({"title": "Jogging", "duration_minutes": 999, "type": "swim"})
    assert routine == {"title": "Jogging", "duration_minutes": 120, "type": "run"}


def test_workout_values_are_clamped_and_query_defaulted():
    raw = {
        "intensity": "ekstrem",
        "exercises": [
            {"name": "**Jumping jack**", "sets": 20, "work_seconds": 5000, "rest_seconds": -5},
            {"name": "jumping jack", "sets": 2},
            "bukan objek",
        ],
    }
    result = coach.normalize_workout(raw, coach.sanitize_routine({"title": "Kardio"}))
    assert result["intensity"] == "Sedang"
    assert len(result["exercises"]) == 1
    move = result["exercises"][0]
    assert move["name"] == "Jumping jack"
    assert (move["sets"], move["work_seconds"], move["rest_seconds"]) == (5, 600, 0)
    assert move["youtube_query"] == "cara Jumping jack yang benar"


def test_workout_without_exercises_is_an_ai_error():
    with pytest.raises(OpenRouterError):
        coach.normalize_workout({"exercises": []}, coach.sanitize_routine({}))


def test_generate_workout_parses_fenced_json():
    content = '```json\n{"exercises": [{"name": "Squat", "youtube_query": "cara squat"}]}\n```'
    result = coach.generate_workout(_chat(content), {"title": "Kekuatan"}, {"age": 22})
    assert result["exercises"][0]["youtube_query"] == "cara squat"
    assert result["provider_used"] == "gemini"


def test_daily_meals_drop_allergens_and_keep_recipe_query():
    raw = {
        "meals": [
            {"name": "Udang saus tiram", "calories_kcal": 400, "protein_g": 30},
            {"name": "Pepes tahu", "meal_type": "Makan siang", "calories_kcal": 350, "protein_g": 20,
             "youtube_query": "resep pepes tahu"},
            {"name": "Sup ayam", "calories_kcal": 300, "protein_g": 25, "meal_type": "Brunch"},
        ]
    }
    meals = coach.normalize_daily_meals(raw, ["udang"])
    assert [m["name"] for m in meals] == ["Pepes tahu", "Sup ayam"]
    assert meals[0]["youtube_query"] == "resep pepes tahu"
    assert meals[0]["meal_type"] == "Makan siang"
    assert meals[1]["meal_type"] == ""
    assert meals[1]["youtube_query"] == "resep Sup ayam"


def test_pantry_drops_meals_using_allergens_and_flags_pantry_items():
    raw = {
        "ingredients": ["telur", "udang", "bayam"],
        "meals": [
            {"name": "Tumis udang bayam", "calories_kcal": 300, "protein_g": 25, "uses": ["Udang", "Bayam"]},
            {"name": "Omelet bayam", "calories_kcal": 280, "protein_g": 18, "uses": ["telur", "bayam"],
             "missing": ["keju"], "cook_minutes": 999},
            {"name": "Nasi goreng", "calories_kcal": 450, "protein_g": 12, "uses": ["telur"],
             "missing": ["Saus tiram udang"]},
        ],
    }
    result = coach.normalize_pantry(raw, ["udang"], typed=["Telur"])
    assert result["ingredients"] == ["Telur", "Udang", "Bayam"]
    assert result["allergen_warnings"] == ["Udang"]
    assert [m["name"] for m in result["meals"]] == ["Omelet bayam"]
    meal = result["meals"][0]
    assert meal["missing"] == ["Keju"]
    assert meal["cook_minutes"] == 180
    assert meal["youtube_query"] == "resep Omelet bayam"


def test_pantry_text_uses_chat_and_photo_uses_vision():
    content = '{"meals": [{"name": "Sup tahu", "calories_kcal": 250, "protein_g": 15}]}'
    calls: list[str] = []

    def chat(**_kwargs):
        calls.append("chat")
        return SimpleNamespace(content=content, provider_used="gemini")

    def vision(**kwargs):
        calls.append("vision")
        assert kwargs["image_bytes"] == b"img"
        return SimpleNamespace(content=content, provider_used="gemini")

    coach.generate_pantry_meals(chat, vision, {}, ingredients=["tahu"], targets={})
    coach.generate_pantry_meals(chat, vision, {}, ingredients=[], targets={}, image_bytes=b"img")
    assert calls == ["chat", "vision"]
    with pytest.raises(OpenRouterError):
        coach.generate_pantry_meals(chat, vision, {}, ingredients=["  "], targets={})


def test_invalid_json_is_an_ai_error():
    with pytest.raises(OpenRouterError):
        coach.generate_daily_meals(_chat("bukan json"), {}, date="2026-12-15", targets={}, avoid=[])
