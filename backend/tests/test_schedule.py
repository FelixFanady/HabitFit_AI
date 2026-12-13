"""Tes normalisasi jadwal mingguan dari model."""

from __future__ import annotations

from ai.schedule import normalize_weekly_schedule


def test_valid_entries_are_cleaned_sorted_and_typed():
    result = normalize_weekly_schedule(
        [
            {"day": "jumat", "title": "**bersepeda santai**", "time": "6.30", "duration_minutes": 40, "type": "bike"},
            {"day": "Monday", "title": "Jogging ringan", "time": "06:00", "duration_minutes": "30"},
            {"day": "Rabu", "title": "Latihan beban ringan", "time": "17:00", "duration_minutes": 45},
        ]
    )
    assert [r["day"] for r in result] == ["Senin", "Rabu", "Jumat"]  # urut hari
    assert result[0] == {"day": "Senin", "title": "Jogging ringan", "time": "06:00", "duration_minutes": 30, "type": "run"}
    assert result[1]["type"] == "strength"
    assert result[2] == {"day": "Jumat", "title": "Bersepeda santai", "time": "06:30", "duration_minutes": 40, "type": "bike"}


def test_invalid_entries_are_dropped():
    result = normalize_weekly_schedule(
        [
            {"day": "Hari Kiamat", "title": "x", "time": "06:00"},
            {"day": "Senin", "title": "Lari", "time": "25:00"},
            {"day": "Selasa", "title": "", "time": "06:00"},
            "bukan dict",
            {"day": "Rabu", "title": "Lari", "time": "bukan jam"},
        ]
    )
    assert result == []


def test_duration_is_clamped_and_one_session_per_day():
    result = normalize_weekly_schedule(
        [
            {"day": "Senin", "title": "Lari", "time": "06:00", "duration_minutes": 9999},
            {"day": "Senin", "title": "Lari lagi", "time": "17:00", "duration_minutes": 30},
            {"day": "Selasa", "title": "Jalan", "time": "06:00", "duration_minutes": 1},
            {"day": "Kamis", "title": "Jalan", "time": "06:00", "duration_minutes": "abc"},
        ]
    )
    assert [(r["day"], r["duration_minutes"]) for r in result] == [("Senin", 180), ("Selasa", 5), ("Kamis", 30)]


def test_long_title_is_shortened_and_non_list_is_ignored():
    result = normalize_weekly_schedule([{"day": "Senin", "title": "Latihan " + "kebugaran menyeluruh " * 5, "time": "06:00"}])
    assert len(result[0]["title"]) <= 40
    assert normalize_weekly_schedule(None) == []
    assert normalize_weekly_schedule({"day": "Senin"}) == []
