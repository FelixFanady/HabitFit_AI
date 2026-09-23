"""Input validation for the HabitFit demo payload.

This validates a small stable core while deliberately allowing additional optional
fields as the product evolves. It is not a substitute for API-level validation,
consent capture, encryption, or clinician review in a production backend.
"""

from __future__ import annotations

from numbers import Real
from typing import Any


class InputValidationError(ValueError):
    """Raised when a demo payload has missing or implausible core data."""


CORE_PROFILE_FIELDS = ("age", "sex", "height_cm", "weight_kg", "goal")
LIST_FIELDS = (
    "food_allergies",
    "medication_allergies",
    "medical_history",
    "family_history",
    "current_medications",
    "supplements",
    "injuries_or_limitations",
    "dietary_preferences",
    "dietary_restrictions",
    "symptoms_today",
)


def _require_mapping(value: Any, field: str) -> dict[str, Any]:
    if not isinstance(value, dict):
        raise InputValidationError(f"'{field}' harus berupa objek JSON.")
    return value


def _require_number(
    value: Any, field: str, *, minimum: float, maximum: float
) -> None:
    if isinstance(value, bool) or not isinstance(value, Real):
        raise InputValidationError(f"'{field}' harus berupa angka.")
    if not minimum <= value <= maximum:
        raise InputValidationError(
            f"'{field}' harus berada antara {minimum:g} dan {maximum:g}."
        )


def _validate_optional_list(container: dict[str, Any], field: str) -> None:
    if field in container and container[field] is not None and not isinstance(container[field], list):
        raise InputValidationError(f"'{field}' harus berupa array JSON bila diisi.")


def validate_payload(payload: Any) -> dict[str, Any]:
    """Validate essential values while preserving all optional extensible fields."""
    document = _require_mapping(payload, "payload")
    profile = _require_mapping(document.get("profile"), "profile")
    daily_context = _require_mapping(document.get("daily_context"), "daily_context")

    missing = [field for field in CORE_PROFILE_FIELDS if profile.get(field) in (None, "")]
    if missing:
        raise InputValidationError("profile wajib memuat: " + ", ".join(missing))

    _require_number(profile["age"], "profile.age", minimum=13, maximum=120)
    _require_number(profile["height_cm"], "profile.height_cm", minimum=80, maximum=250)
    _require_number(profile["weight_kg"], "profile.weight_kg", minimum=20, maximum=400)

    if "target_weight_kg" in profile and profile["target_weight_kg"] is not None:
        _require_number(profile["target_weight_kg"], "profile.target_weight_kg", minimum=20, maximum=400)
    if "work_or_study_hours_per_day" in profile and profile["work_or_study_hours_per_day"] is not None:
        _require_number(
            profile["work_or_study_hours_per_day"],
            "profile.work_or_study_hours_per_day",
            minimum=0,
            maximum=24,
        )

    for field in LIST_FIELDS:
        _validate_optional_list(profile, field)
        _validate_optional_list(daily_context, field)

    if daily_context.get("available_minutes") is not None:
        _require_number(
            daily_context["available_minutes"],
            "daily_context.available_minutes",
            minimum=0,
            maximum=1440,
        )
    if daily_context.get("hydration_liters") is not None:
        _require_number(
            daily_context["hydration_liters"],
            "daily_context.hydration_liters",
            minimum=0,
            maximum=20,
        )
    if daily_context.get("pain_level") is not None:
        _require_number(daily_context["pain_level"], "daily_context.pain_level", minimum=0, maximum=10)
    if daily_context.get("energy_level") is not None:
        _require_number(daily_context["energy_level"], "daily_context.energy_level", minimum=1, maximum=10)

    sleep = daily_context.get("sleep_last_night")
    if sleep is not None:
        sleep = _require_mapping(sleep, "daily_context.sleep_last_night")
        if "hours" in sleep:
            _require_number(sleep["hours"], "daily_context.sleep_last_night.hours", minimum=0, maximum=24)

    return document
