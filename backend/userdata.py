"""Data pengguna (profil, jadwal, nutrisi, berat, rencana AI) di Supabase.

Aplikasi mengirim dan menerima satu "snapshot" (bentuk yang sama dengan `PersistedState` di
frontend). Modul ini memecahnya ke tabel-tabel terpisah dan menyusunnya kembali. Semua isi dari
klien divalidasi dan dipotong ke batas wajar di sini, karena klien tidak dipercaya.
"""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
import hashlib
import json
import math
import re
from typing import Any, Callable

from .supabase_service import Filter, SupabaseError, SupabaseService

MAX_STATE_BYTES = 1_000_000
_ID_RE = re.compile(r"^[A-Za-z0-9_.:\-]{1,64}$")
_TIME_RE = re.compile(r"^\d{1,2}:\d{2}$")
_DOMAINS = frozenset({"coordinator", "nutrition", "medical", "fitness", "behavioral", "progress"})
_TABS = ("beranda", "jadwal", "nutrisi", "progres", "profil")
_SAFETY = frozenset({"safe", "caution", "veto"})
_MEAL_LOOKBACK_DAYS = 3
_DELETE_CHUNK = 50
# PostgREST (Supabase) mengembalikan paling banyak 1000 baris per permintaan.
_MAX_ROWS = 1000


class StateError(ValueError):
    """Snapshot dari klien tidak valid. Pesannya aman ditampilkan."""


# --- Pembersih nilai ------------------------------------------------------------------


def _obj(value: Any) -> dict[str, Any]:
    return value if isinstance(value, dict) else {}


def _list(value: Any, limit: int) -> list[Any]:
    return value[:limit] if isinstance(value, list) else []


def _text(value: Any, limit: int, default: str = "") -> str:
    if isinstance(value, bool) or not isinstance(value, (str, int, float)):
        return default
    return " ".join(str(value).split())[:limit]


def _num(value: Any, lo: float, hi: float, *, strict: bool = False) -> float | None:
    """Angka dalam rentang [lo, hi]. Di luar rentang: dipotong, atau None bila `strict`."""
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    number = float(value)
    if math.isnan(number) or math.isinf(number):
        return None
    if strict and not lo <= number <= hi:
        return None
    return round(min(max(number, lo), hi), 2)


def _int(value: Any, lo: int, hi: int, *, strict: bool = False) -> int | None:
    number = _num(value, lo, hi, strict=strict)
    return None if number is None else int(round(number))


def _date(value: Any) -> str | None:
    if not isinstance(value, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
        return None
    try:
        date.fromisoformat(value)
    except ValueError:
        return None
    return value


def _cid(value: Any, index: int, salt: str) -> str:
    """Id dari klien yang aman dipakai di filter. Id aneh diganti hash yang stabil."""
    if isinstance(value, str) and _ID_RE.fullmatch(value):
        return value
    return hashlib.sha1(f"{salt}:{index}:{value}".encode("utf-8")).hexdigest()[:32]


def _blob(value: Any, max_bytes: int, what: str) -> Any:
    try:
        size = len(json.dumps(value, ensure_ascii=False, allow_nan=False))
    except (TypeError, ValueError):
        raise StateError(f"{what} tidak valid.") from None
    if size > max_bytes:
        raise StateError(f"{what} terlalu besar.")
    return value


def _strings(value: Any, *, items: int, length: int) -> list[str]:
    result: list[str] = []
    for item in _list(value, items):
        text = _text(item, length)
        if text and text not in result:
            result.append(text)
    return result


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


# --- Pecah snapshot ke baris tabel -----------------------------------------------------


@dataclass
class SplitState:
    profile: dict[str, Any]
    settings: dict[str, Any]
    agenda_date: str | None
    agendas: list[dict[str, Any]]
    meal_dates: list[str]
    meals: list[dict[str, Any]]
    weights: list[dict[str, Any]]
    routines: list[dict[str, Any]]
    intake: list[dict[str, Any]]
    activity: list[dict[str, Any]]
    plan: dict[str, Any] | None
    daily_meals: dict[str, Any] | None
    workouts: list[dict[str, Any]]
    review: dict[str, Any] | None = None


def split_state(user_id: str, email: str, state: Any) -> SplitState:
    if not isinstance(state, dict):
        raise StateError("Data tidak valid.")
    try:
        if len(json.dumps(state, ensure_ascii=False, allow_nan=False)) > MAX_STATE_BYTES:
            raise StateError("Data terlalu besar.")
    except (TypeError, ValueError):
        raise StateError("Data tidak valid.") from None

    now = _now()
    profile = _obj(state.get("profile"))
    wake = _text(profile.get("wakeTime"), 5)
    profile_row: dict[str, Any] = {
        "id": user_id,
        "email": email,
        "display_name": _text(profile.get("displayName"), 80) or email.split("@")[0][:80],
        "sex": "female" if profile.get("sex") == "female" else "male",
        "age": _int(profile.get("age"), 13, 120, strict=True),
        "height_cm": _num(profile.get("heightCm"), 80, 250, strict=True),
        "weight_kg": _num(profile.get("weightKg"), 20, 400, strict=True),
        "target_weight_kg": _num(profile.get("targetWeightKg"), 20, 400, strict=True),
        "goal": _text(profile.get("goal"), 60) or None,
        "activity_level": _choice(profile.get("activityLevel"), ("rendah", "sedang", "tinggi"), "sedang"),
        "diet_preference": _choice(profile.get("dietPreference"), ("bebas", "vegetarian"), "bebas"),
        "wake_time": wake if _TIME_RE.fullmatch(wake) else "05:30",
        "busiest_time": _choice(profile.get("busiestTime"), ("pagi", "siang", "sore", "malam"), "siang"),
        "food_allergies": _strings(profile.get("foodAllergies"), items=30, length=40),
        "medical_history": _strings(profile.get("medicalHistory"), items=30, length=60),
        "health_data_consent": state.get("consent") is True,
        "updated_at": now,
    }

    seen = _obj(state.get("toursSeen"))
    tours = {tab: True for tab in _TABS if seen.get(tab) is True}
    if state.get("homeTourSeen") is True:
        tours["beranda"] = True
    agenda_date = _date(state.get("agendaDate"))
    settings_row: dict[str, Any] = {
        "user_id": user_id,
        "onboarded": state.get("onboarded") is True,
        "intro_seen": state.get("introSeen") is True,
        "tours_seen": tours,
        "celebrated_target": _num(state.get("celebratedTarget"), 0, 999),
        "notifications_enabled": state.get("notificationsEnabled") is True,
        "target_calories": _int(state.get("targetCalories"), 500, 10000),
        "target_protein_g": _int(state.get("targetProteinG"), 0, 1000),
        "medical_veto_triggered": state.get("medicalVetoTriggered") is True,
        "medical_adjustment_detail": _text(state.get("medicalAdjustmentDetail"), 600),
        "coordinator_banner": _text(state.get("coordinatorBanner"), 600),
        "agenda_date": agenda_date,
        "updated_at": now,
    }

    agendas: list[dict[str, Any]] = []
    if agenda_date:
        for index, raw in enumerate(_list(state.get("agendas"), 200)):
            item = _obj(raw)
            title = _text(item.get("title"), 120)
            if not title:
                continue
            agent = item.get("agent")
            agendas.append(
                {
                    "user_id": user_id,
                    "agenda_date": agenda_date,
                    "client_id": _cid(item.get("id"), index, "agenda"),
                    "position": index,
                    "time_label": _text(item.get("timeLabel"), 10, "00.00"),
                    "title": title,
                    "subtitle": _text(item.get("subtitle"), 200),
                    "agent_source": agent if agent in _DOMAINS else "coordinator",
                    "is_completed": item.get("isCompleted") is True,
                    "source": "manual" if item.get("source") == "manual" else "plan",
                }
            )

    meals: list[dict[str, Any]] = []
    meal_dates: set[str] = {agenda_date} if agenda_date else set()
    for index, raw in enumerate(_list(state.get("loggedMeals"), 500)):
        item = _obj(raw)
        logged = _date(item.get("loggedDate"))
        name = _text(item.get("name"), 120)
        if not logged or not name:
            continue
        meal_dates.add(logged)
        status = item.get("safetyStatus")
        meals.append(
            {
                "user_id": user_id,
                "logged_date": logged,
                "client_id": _cid(item.get("id"), index, "meal"),
                "position": index,
                "food_name": name,
                "calories_kcal": _int(item.get("caloriesKcal"), 0, 20000) or 0,
                "protein_g": _num(item.get("proteinG"), 0, 9999) or 0,
                "carbs_g": _num(item.get("carbsG"), 0, 9999) or 0,
                "fat_g": _num(item.get("fatG"), 0, 9999) or 0,
                "medical_safety_status": status if status in _SAFETY else "safe",
                "meal_type": _text(item.get("mealType"), 20) or None,
                "origin": _text(item.get("origin"), 20) or None,
                "note": _text(item.get("note"), 300),
            }
        )

    weights: list[dict[str, Any]] = []
    weight_source = state.get("weightHistory")
    for index, raw in enumerate(weight_source[-_MAX_ROWS:] if isinstance(weight_source, list) else []):
        item = _obj(raw)
        recorded = _date(item.get("isoDate"))
        kg = _num(item.get("weightKg"), 20, 400, strict=True)
        if not recorded or kg is None:
            continue
        weights.append(
            {
                "user_id": user_id,
                "client_id": _cid(item.get("id"), index, "weight"),
                "position": index,
                "recorded_date": recorded,
                "weight_kg": kg,
                "delta_kg": _num(item.get("deltaKg"), -400, 400) or 0,
                "date_label": _text(item.get("dateLabel"), 30),
            }
        )

    plan_row: dict[str, Any] | None = None
    routines: list[dict[str, Any]] = []
    plan = _obj(state.get("aiPlan"))
    if plan:
        for index, raw in enumerate(_list(plan.get("weekly"), 30)):
            item = _obj(raw)
            title = _text(item.get("title"), 80)
            if not title:
                continue
            routines.append(
                {
                    "user_id": user_id,
                    "client_id": _cid(item.get("id"), index, "routine"),
                    "position": index,
                    "title": title,
                    "day_of_week": _text(item.get("dayOfWeek"), 20),
                    "time_label": _text(item.get("timeLabel"), 10, "00.00"),
                    "duration_minutes": _int(item.get("durationMinutes"), 1, 600) or 30,
                    "icon_name": _text(item.get("icon"), 20, "strength"),
                }
            )
        body = {key: value for key, value in plan.items() if key != "weekly"}
        plan_row = {
            "user_id": user_id,
            "source": "ai" if plan.get("source") == "ai" else "local",
            "plan": _blob(body, 120_000, "Rencana AI"),
            "generated_at": _text(plan.get("generatedAt"), 40),
            "updated_at": now,
        }

    intake: list[dict[str, Any]] = []
    raw_intake = _obj(state.get("dailyIntake"))
    for day in sorted((d for d in raw_intake if _date(d)), reverse=True)[:400]:
        entry = _obj(raw_intake[day])
        intake.append(
            {
                "user_id": user_id,
                "intake_date": day,
                "calories_kcal": _int(entry.get("kcal"), 0, 50000) or 0,
                "protein_g": _num(entry.get("protein"), 0, 5000) or 0,
            }
        )

    activity = [
        {"user_id": user_id, "activity_date": day}
        for day in sorted({d for d in _list(state.get("activityDates"), 400) if _date(d)})
    ]

    daily_meals: dict[str, Any] | None = None
    raw_meals = _obj(state.get("dailyMeals"))
    meals_date = _date(raw_meals.get("date"))
    if meals_date and isinstance(raw_meals.get("meals"), list):
        daily_meals = {
            "user_id": user_id,
            "meals_date": meals_date,
            "meals": _blob(_list(raw_meals.get("meals"), 30), 60_000, "Menu harian"),
            "updated_at": now,
        }

    workouts: list[dict[str, Any]] = []
    raw_workouts = _obj(state.get("workoutPlans"))
    for key in list(raw_workouts)[:40]:
        name = _text(key, 200)
        item = raw_workouts[key]
        if name and isinstance(item, dict):
            workouts.append(
                {
                    "user_id": user_id,
                    "workout_key": name,
                    "plan": _blob(item, 40_000, "Sesi latihan"),
                    "updated_at": now,
                }
            )

    review: dict[str, Any] | None = None
    raw_review = _obj(state.get("weeklyReview"))
    review_date = _date(raw_review.get("date"))
    if review_date:
        review = {
            "user_id": user_id,
            "review_date": review_date,
            "review": _blob(raw_review, 20_000, "Evaluasi mingguan"),
            "updated_at": now,
        }

    return SplitState(
        profile=profile_row,
        settings=settings_row,
        agenda_date=agenda_date,
        agendas=agendas,
        meal_dates=sorted(meal_dates),
        meals=meals,
        weights=weights,
        routines=routines,
        intake=intake,
        activity=activity,
        plan=plan_row,
        daily_meals=daily_meals,
        workouts=workouts,
        review=review,
    )


def _choice(value: Any, allowed: tuple[str, ...], default: str) -> str:
    lowered = value.strip().lower() if isinstance(value, str) else ""
    return lowered if lowered in allowed else default


# --- Susun tabel kembali menjadi snapshot -----------------------------------------------


def _clean(mapping: dict[str, Any]) -> dict[str, Any]:
    return {key: value for key, value in mapping.items() if value is not None}


def assemble_state(rows: dict[str, Any]) -> dict[str, Any]:
    profile = _obj(rows.get("profile"))
    settings = _obj(rows.get("settings"))
    state: dict[str, Any] = {
        "version": 2,
        "profile": _clean(
            {
                "displayName": profile.get("display_name"),
                "email": profile.get("email"),
                "sex": profile.get("sex"),
                "age": profile.get("age"),
                "heightCm": profile.get("height_cm"),
                "weightKg": profile.get("weight_kg"),
                "targetWeightKg": profile.get("target_weight_kg"),
                "foodAllergies": profile.get("food_allergies") or [],
                "medicalHistory": profile.get("medical_history") or [],
                "dietPreference": str(profile.get("diet_preference") or "bebas").capitalize(),
                "activityLevel": str(profile.get("activity_level") or "sedang").capitalize(),
                "wakeTime": profile.get("wake_time"),
                "busiestTime": str(profile.get("busiest_time") or "siang").capitalize(),
                "goal": profile.get("goal"),
            }
        ),
        "consent": profile.get("health_data_consent") is True,
        "onboarded": settings.get("onboarded") is True,
        "introSeen": settings.get("intro_seen") is True,
        "toursSeen": _obj(settings.get("tours_seen")),
        "notificationsEnabled": settings.get("notifications_enabled") is True,
        "medicalVetoTriggered": settings.get("medical_veto_triggered") is True,
        "medicalAdjustmentDetail": settings.get("medical_adjustment_detail") or "",
        "coordinatorBanner": settings.get("coordinator_banner") or "",
        "celebratedTarget": settings.get("celebrated_target"),
        "agendaDate": settings.get("agenda_date"),
        "agendas": [
            _clean(
                {
                    "id": row["client_id"],
                    "timeLabel": row["time_label"],
                    "title": row["title"],
                    "subtitle": row.get("subtitle") or "",
                    "agent": row["agent_source"],
                    "isCompleted": row.get("is_completed") is True,
                    "source": row.get("source"),
                }
            )
            for row in rows.get("agendas", [])
        ],
        "loggedMeals": [
            _clean(
                {
                    "id": row["client_id"],
                    "name": row["food_name"],
                    "caloriesKcal": row["calories_kcal"],
                    "proteinG": row["protein_g"],
                    "carbsG": row.get("carbs_g"),
                    "fatG": row.get("fat_g"),
                    "safetyStatus": row.get("medical_safety_status") or "safe",
                    "note": row.get("note") or None,
                    "mealType": row.get("meal_type"),
                    "origin": row.get("origin"),
                    "loggedDate": row["logged_date"],
                }
            )
            for row in rows.get("meals", [])
        ],
        "weightHistory": [
            {
                "id": row["client_id"],
                "isoDate": row["recorded_date"],
                "dateLabel": row.get("date_label") or "",
                "weightKg": row["weight_kg"],
                "deltaKg": row.get("delta_kg") or 0,
            }
            for row in rows.get("weights", [])
        ],
        "activityDates": sorted(row["activity_date"] for row in rows.get("activity", [])),
        "dailyIntake": {
            row["intake_date"]: {"kcal": row["calories_kcal"], "protein": row["protein_g"]}
            for row in rows.get("intake", [])
        },
        "workoutPlans": {row["workout_key"]: row["plan"] for row in rows.get("workouts", [])},
    }
    if settings.get("target_calories") is not None:
        state["targetCalories"] = settings["target_calories"]
    if settings.get("target_protein_g") is not None:
        state["targetProteinG"] = settings["target_protein_g"]

    plan_row = rows.get("plan")
    if plan_row:
        plan = dict(_obj(plan_row.get("plan")))
        plan["weekly"] = [
            {
                "id": row["client_id"],
                "title": row["title"],
                "dayOfWeek": row.get("day_of_week") or "",
                "timeLabel": row["time_label"],
                "durationMinutes": row.get("duration_minutes") or 30,
                "icon": row.get("icon_name") or "strength",
            }
            for row in rows.get("routines", [])
        ]
        state["aiPlan"] = plan
    else:
        state["aiPlan"] = None

    daily_meals = rows.get("daily_meals")
    state["dailyMeals"] = (
        {"date": daily_meals["meals_date"], "meals": daily_meals.get("meals") or []}
        if daily_meals
        else None
    )
    review = rows.get("review")
    state["weeklyReview"] = _obj(review.get("review")) if review else None
    return state


# --- Penyimpanan -----------------------------------------------------------------------


class UserDataStore:
    def __init__(self, service: SupabaseService) -> None:
        self.service = service

    @property
    def enabled(self) -> bool:
        return self.service.enabled

    # -- util -------------------------------------------------------------------------

    def _prune(
        self,
        table: str,
        column: str,
        scope: list[Filter],
        keep: set[str],
    ) -> None:
        """Hapus baris dalam `scope` yang id-nya tidak ada lagi di snapshot."""
        existing = self.service.select(table, columns=column, filters=scope, limit=_MAX_ROWS)
        stale = [str(row[column]) for row in existing if str(row[column]) not in keep]
        for start in range(0, len(stale), _DELETE_CHUNK):
            chunk = stale[start : start + _DELETE_CHUNK]
            self.service.delete(table, [*scope, (column, "in", chunk)])

    def _sync_list(
        self,
        table: str,
        rows: list[dict[str, Any]],
        *,
        on_conflict: str,
        id_column: str,
        scope: list[Filter],
    ) -> None:
        self.service.upsert(table, rows, on_conflict=on_conflict)
        self._prune(table, id_column, scope, {str(row[id_column]) for row in rows})

    # -- simpan -----------------------------------------------------------------------

    def save(self, user_id: str, email: str, state: Any) -> str:
        """Simpan snapshot. Mengembalikan `updated_at` (versi) yang tercatat di server."""
        split = split_state(user_id, email, state)
        uid: Filter = ("user_id", "eq", user_id)
        # Profil harus ada dulu: semua tabel lain menunjuk ke sana.
        self.service.upsert("profiles", [split.profile], on_conflict="id")

        tasks: list[Callable[[], None]] = []
        if split.agenda_date:
            tasks.append(
                lambda: self._sync_list(
                    "daily_agendas",
                    split.agendas,
                    on_conflict="user_id,agenda_date,client_id",
                    id_column="client_id",
                    scope=[uid, ("agenda_date", "eq", split.agenda_date)],
                )
            )
        for day in split.meal_dates:
            tasks.append(
                lambda day=day: self._sync_list(
                    "nutrition_logs",
                    [row for row in split.meals if row["logged_date"] == day],
                    on_conflict="user_id,logged_date,client_id",
                    id_column="client_id",
                    scope=[uid, ("logged_date", "eq", day)],
                )
            )
        tasks.append(
            lambda: self._sync_list(
                "weight_logs",
                split.weights,
                on_conflict="user_id,client_id",
                id_column="client_id",
                scope=[uid],
            )
        )
        tasks.append(
            lambda: self._sync_list(
                "weekly_routines",
                split.routines,
                on_conflict="user_id,client_id",
                id_column="client_id",
                scope=[uid],
            )
        )
        tasks.append(
            lambda: self._sync_list(
                "workout_plans",
                split.workouts,
                on_conflict="user_id,workout_key",
                id_column="workout_key",
                scope=[uid],
            )
        )
        tasks.append(lambda: self.service.upsert("daily_intake", split.intake, on_conflict="user_id,intake_date"))
        tasks.append(lambda: self.service.upsert("activity_days", split.activity, on_conflict="user_id,activity_date"))
        tasks.append(lambda: self._single("ai_plans", split.plan, uid))
        tasks.append(lambda: self._single("daily_meals", split.daily_meals, uid))
        if split.review:
            tasks.append(
                lambda: self.service.upsert("weekly_reviews", [split.review], on_conflict="user_id,review_date")
            )
        self._run(tasks)

        # Pengaturan ditulis terakhir: `updated_at`-nya menjadi versi snapshot yang sudah lengkap.
        self.service.upsert("user_settings", [split.settings], on_conflict="user_id")
        return str(split.settings["updated_at"])

    def _single(self, table: str, row: dict[str, Any] | None, uid: Filter) -> None:
        if row is None:
            self.service.delete(table, [uid])
        else:
            self.service.upsert(table, [row], on_conflict="user_id")

    @staticmethod
    def _run(tasks: list[Callable[[], Any]]) -> list[Any]:
        if not tasks:
            return []
        with ThreadPoolExecutor(max_workers=6) as pool:
            futures = [pool.submit(task) for task in tasks]
            results: list[Any] = []
            failure: SupabaseError | None = None
            for future in futures:
                try:
                    results.append(future.result())
                except SupabaseError as error:
                    failure = failure or error
                    results.append(None)
        if failure:
            raise failure
        return results

    # -- baca -------------------------------------------------------------------------

    def load(self, user_id: str) -> tuple[dict[str, Any] | None, str | None]:
        """Snapshot terakhir dan versinya, atau (None, None) bila pengguna belum pernah menyimpan."""
        uid: Filter = ("user_id", "eq", user_id)
        settings_rows = self.service.select("user_settings", filters=[uid], limit=1)
        if not settings_rows:
            return None, None
        settings = settings_rows[0]
        since = (datetime.now(timezone.utc) - timedelta(days=_MEAL_LOOKBACK_DAYS)).date().isoformat()
        agenda_date = settings.get("agenda_date")

        def table(name: str, **kwargs: Any) -> Callable[[], list[dict[str, Any]]]:
            return lambda: self.service.select(name, filters=[uid], **kwargs)

        def one(name: str, **kwargs: Any) -> Callable[[], dict[str, Any] | None]:
            def run() -> dict[str, Any] | None:
                found = self.service.select(name, filters=[uid], limit=1, **kwargs)
                return found[0] if found else None

            return run

        names = [
            "profile", "agendas", "meals", "weights", "routines", "intake",
            "activity", "plan", "daily_meals", "workouts", "review",
        ]  # fmt: skip
        results = self._run(
            [
                lambda: (self.service.select("profiles", filters=[("id", "eq", user_id)], limit=1) or [None])[0],
                (
                    lambda: self.service.select(
                        "daily_agendas",
                        filters=[uid, ("agenda_date", "eq", agenda_date)],
                        order="position.asc",
                        limit=200,
                    )
                )
                if agenda_date
                else (lambda: []),
                lambda: self.service.select(
                    "nutrition_logs",
                    filters=[uid, ("logged_date", "gte", since)],
                    order="logged_date.asc,position.asc",
                    limit=500,
                ),
                table("weight_logs", order="recorded_date.asc,position.asc", limit=_MAX_ROWS),
                table("weekly_routines", order="position.asc", limit=30),
                table("daily_intake", order="intake_date.desc", limit=400),
                table("activity_days", order="activity_date.desc", limit=400),
                one("ai_plans"),
                one("daily_meals"),
                table("workout_plans", limit=40),
                one("weekly_reviews", order="review_date.desc"),
            ]
        )
        rows = dict(zip(names, results))
        rows["settings"] = settings
        return assemble_state(rows), str(settings.get("updated_at"))

    # -- hapus ------------------------------------------------------------------------

    def delete_all(self, user_id: str, email: str) -> None:
        """Hapus semua data kesehatan pengguna. Akun (email + sandi) tetap ada."""
        # Semua tabel data memakai ON DELETE CASCADE ke profiles.
        self.service.delete("profiles", [("id", "eq", user_id)])
        self.service.upsert(
            "profiles",
            [{"id": user_id, "email": email, "display_name": email.split("@")[0][:80]}],
            on_conflict="id",
        )
