import { useEffect, useRef } from "react";
import { todayISO } from "../lib/health";
import { dueAgendas, showSystemNotification } from "../lib/notifications";
import type { AgendaItem } from "../types/habitfit";

const CHECK_EVERY_MS = 30_000;
const SENT_KEY = "habitfit_reminders_sent";

function loadSent(today: string): Set<string> {
  try {
    const raw = JSON.parse(localStorage.getItem(SENT_KEY) ?? "null") as { date?: string; ids?: string[] } | null;
    return raw?.date === today && Array.isArray(raw.ids) ? new Set(raw.ids) : new Set();
  } catch {
    return new Set();
  }
}

function saveSent(today: string, ids: Set<string>) {
  try {
    localStorage.setItem(SENT_KEY, JSON.stringify({ date: today, ids: [...ids] }));
  } catch {
    // Penyimpanan penuh: pengingat mungkin terkirim ulang, tidak fatal.
  }
}

/**
 * Kirim notifikasi saat jam agenda tiba. Berjalan selama aplikasi terbuka atau masih aktif di
 * latar. Notifikasi saat aplikasi benar-benar ditutup butuh Web Push dari server.
 */
export function useAgendaReminders(agendas: AgendaItem[], enabled: boolean) {
  const agendasRef = useRef(agendas);
  agendasRef.current = agendas;

  useEffect(() => {
    if (!enabled) return;
    const check = () => {
      const now = new Date();
      const today = todayISO(now);
      const sent = loadSent(today);
      const due = dueAgendas(agendasRef.current, now, sent);
      if (due.length === 0) return;
      for (const item of due) {
        sent.add(item.id);
        void showSystemNotification(`${item.timeLabel} · ${item.title}`, "Waktunya agenda HabitFit. Centang bila sudah selesai.", item.id);
      }
      saveSent(today, sent);
    };
    check();
    const timer = setInterval(check, CHECK_EVERY_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [enabled]);
}
