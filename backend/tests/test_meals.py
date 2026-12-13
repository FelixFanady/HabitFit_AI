"""Tes saran menu dari Nutrition AI."""

from __future__ import annotations

from ai.meals import normalize_meal_suggestions


def test_valid_suggestions_are_cleaned():
    result = normalize_meal_suggestions(
        [
            {"name": "**salad ayam panggang**", "calories_kcal": "320 kkal", "protein_g": 28},
            {"name": "Tahu kukus", "calories_kcal": 180.4, "protein_g": "14 g"},
        ]
    )
    assert result == [
        {"name": "Salad ayam panggang", "calories_kcal": 320, "protein_g": 28.0},
        {"name": "Tahu kukus", "calories_kcal": 180, "protein_g": 14.0},
    ]


def test_allergen_meals_are_removed_deterministically():
    result = normalize_meal_suggestions(
        [
            {"name": "Gado-gado bumbu kacang", "calories_kcal": 420, "protein_g": 18},
            {"name": "Udang saus padang", "calories_kcal": 360, "protein_g": 29},
            {"name": "Salad ayam tanpa kacang", "calories_kcal": 300, "protein_g": 25},
            {"name": "Bubur ayam", "calories_kcal": 340, "protein_g": 16},
        ],
        allergies=["Kacang", "Seafood"],
    )
    assert [m["name"] for m in result] == ["Salad ayam tanpa kacang", "Bubur ayam"]


def test_invalid_duplicate_and_excess_entries_are_dropped():
    raw = [{"name": f"Menu {i}", "calories_kcal": 200 + i, "protein_g": 10} for i in range(8)]
    raw += [
        {"name": "Menu 0", "calories_kcal": 300, "protein_g": 5},
        {"name": "", "calories_kcal": 300},
        {"name": "Tanpa kalori"},
        {"name": "Kalori mustahil", "calories_kcal": 99999},
        "bukan dict",
    ]
    result = normalize_meal_suggestions(raw)
    assert len(result) == 5  # batas maksimal
    assert normalize_meal_suggestions(None) == []
    assert normalize_meal_suggestions([{"name": "Kalori mustahil", "calories_kcal": 99999}]) == []
    assert normalize_meal_suggestions([{"name": "Menu", "calories_kcal": 200}, {"name": "menu", "calories_kcal": 250}]) == [
        {"name": "Menu", "calories_kcal": 200, "protein_g": 0.0}
    ]
