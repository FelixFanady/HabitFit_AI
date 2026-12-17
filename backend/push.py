"""Web Push: pengingat agenda tetap muncul walau aplikasi HabitFit ditutup.

Klien mengirim daftar pengingat (jam + judul) setiap agendanya berubah. Penjadwal di server
memeriksa setiap 30 detik dan mengirim notifikasi lewat layanan push browser memakai kunci VAPID.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
import json
import logging
import re
import threading
from typing import Any

from .accounts import Database
from .config import Settings

logger = logging.getLogger("habitfit.push")

CHECK_EVERY_SECONDS = 30
# Pengingat masih dikirim bila server telat memeriksa, paling lama sekian menit.
SEND_WINDOW_MINUTES = 10
MAX_REMINDERS = 40
_TIME_RE = re.compile(r"^(\d{1,2})[.:](\d{2})$")
_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def _minutes(time_label: str) -> int | None:
    match = _TIME_RE.match(time_label.strip())
    if not match:
        return None
    hours, minutes = int(match.group(1)), int(match.group(2))
    return hours * 60 + minutes if hours < 24 and minutes < 60 else None


def sanitize_reminders(raw: Any) -> list[dict[str, Any]]:
    """Validasi daftar pengingat dari klien. Data yang aneh dibuang, bukan ditolak."""
    result: list[dict[str, Any]] = []
    for entry in raw if isinstance(raw, list) else []:
        if not isinstance(entry, dict):
            continue
        time_label = str(entry.get("time") or "")
        title = " ".join(str(entry.get("title") or "").split())[:80]
        if _minutes(time_label) is None or not title:
            continue
        repeat = "once" if entry.get("repeat") == "once" else "daily"
        date = str(entry.get("date") or "")
        done = str(entry.get("done_date") or "")
        result.append(
            {
                "id": str(entry.get("id") or title)[:64],
                "time": time_label.replace(".", ":"),
                "title": title,
                "repeat": repeat,
                "date": date if _DATE_RE.match(date) else "",
                "done_date": done if _DATE_RE.match(done) else "",
            }
        )
        if len(result) >= MAX_REMINDERS:
            break
    return result


def due_reminders(reminders: list[dict[str, Any]], local_now: datetime) -> list[dict[str, Any]]:
    """Pengingat yang jamnya baru tiba pada waktu lokal pengguna dan belum dicentang hari ini."""
    today = local_now.date().isoformat()
    now_minutes = local_now.hour * 60 + local_now.minute
    due = []
    for item in reminders:
        at = _minutes(str(item.get("time") or ""))
        if at is None or item.get("done_date") == today:
            continue
        if item.get("repeat") == "once" and item.get("date") != today:
            continue
        if at <= now_minutes < at + SEND_WINDOW_MINUTES:
            due.append(item)
    return due


def local_time(tz_offset_minutes: int, now: datetime | None = None) -> datetime:
    current = now or datetime.now(timezone.utc)
    return (current + timedelta(minutes=tz_offset_minutes)).replace(tzinfo=None)


def send_push(settings: Settings, subscription: dict[str, Any], payload: dict[str, Any]) -> str:
    """Kirim satu notifikasi. Mengembalikan "ok", "gone" (langganan sudah tidak berlaku), atau "error"."""
    try:
        from pywebpush import WebPushException, webpush  # impor lambat: opsional di dev/tes
    except ImportError:
        logger.warning("pywebpush belum terpasang. Jalankan: pip install -r requirements.txt")
        return "error"
    try:
        webpush(
            subscription_info={
                "endpoint": subscription["endpoint"],
                "keys": {"p256dh": subscription["p256dh"], "auth": subscription["auth"]},
            },
            data=json.dumps(payload, ensure_ascii=False),
            vapid_private_key=settings.vapid_private_key,
            vapid_claims={"sub": settings.vapid_subject or "mailto:admin@habitfit.local"},
            ttl=600,
        )
        return "ok"
    except WebPushException as error:
        status = getattr(getattr(error, "response", None), "status_code", None)
        if status in (404, 410):
            return "gone"
        logger.warning("Push gagal (%s): %s", status, error)
        return "error"


def reminder_payload(item: dict[str, Any]) -> dict[str, Any]:
    return {
        "title": f"{item['time'].replace(':', '.')} · {item['title']}",
        "body": "Waktunya agenda HabitFit. Buka untuk mencentang bila sudah selesai.",
        "tag": f"agenda-{item['id']}",
        "url": "/",
    }


def run_once(settings: Settings, database: Database, now: datetime | None = None) -> int:
    """Satu putaran penjadwal. Mengembalikan jumlah notifikasi yang terkirim."""
    sent = 0
    for sub in database.push_subscriptions():
        local_now = local_time(int(sub.get("tz_offset_minutes") or 0), now)
        for item in due_reminders(sub.get("reminders") or [], local_now):
            key = f"{item['id']}@{item['time']}"
            if not database.claim_push(int(sub["id"]), key, local_now.date().isoformat()):
                continue
            result = send_push(settings, sub, reminder_payload(item))
            if result == "gone":
                database.delete_push_subscription(str(sub["endpoint"]))
                break
            if result == "ok":
                sent += 1
    return sent


class PushScheduler:
    """Benang latar yang memeriksa pengingat setiap 30 detik selama server berjalan."""

    def __init__(self, settings: Settings, database: Database) -> None:
        self.settings = settings
        self.database = database
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None

    def start(self) -> None:
        if self._thread and self._thread.is_alive():
            return
        self._stop.clear()
        self._thread = threading.Thread(target=self._loop, name="habitfit-push", daemon=True)
        self._thread.start()
        logger.info("Penjadwal Web Push berjalan.")

    def stop(self) -> None:
        self._stop.set()

    def _loop(self) -> None:
        while not self._stop.wait(CHECK_EVERY_SECONDS):
            try:
                run_once(self.settings, self.database)
            except Exception:  # noqa: BLE001 - penjadwal tidak boleh mati karena satu galat
                logger.exception("Putaran penjadwal push gagal.")
