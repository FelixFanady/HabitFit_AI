import { useEffect, useRef, useState } from "react";
import { todayISO } from "../lib/health";
import { dueAgendas, showSystemNotification } from "../lib/notifications";
import { registerPush } from "../lib/push";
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
 * Pengingat agenda. Bila Web Push tersedia, daftar pengingat dikirim ke server sehingga
 * notifikasi tetap muncul walau aplikasi ditutup. Bila tidak (server belum diatur, mode dev,
 * atau browser tidak mendukung), aplikasi memakai pengingat lokal selama aplikasi terbuka.
 * Mengembalikan `pushActive` agar tampilan bisa menjelaskan mode yang sedang dipakai.
 */
export function useAgendaReminders(
  agendas: AgendaItem[],
  enabled: boolean,
  token?: string | null
): { pushActive: boolean } {
  const agendasRef = useRef(agendas);
  agendasRef.current = agendas;
  const [pushActive, setPushActive] = useState(false);

  // Langganan push saat notifikasi dinyalakan (dan setiap login ulang).
  useEffect(() => {
    if (!enabled || !token) {
      setPushActive(false);
      return;
    }
    let cancelled = false;
    void registerPush(token, agendasRef.current).then((ok) => {
      if (!cancelled) setPushActive(ok);
    });
    return () => {
      cancelled = true;
    };
  }, [enabled, token]);

  // Agenda berubah (ditambah, dicentang, rencana baru): kirim daftar terbaru ke server.
  useEffect(() => {
    if (!pushActive || !token) return;
    const timer = setTimeout(() => {
      void registerPush(token, agendas).then((ok) => {
        if (!ok) setPushActive(false);
      });
    }, 1500);
    return () => clearTimeout(timer);
  }, [agendas, pushActive, token]);

  // Cadangan lokal: hanya bila push tidak aktif, agar tidak ada notifikasi ganda.
  useEffect(() => {
    if (!enabled || pushActive) return;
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
  }, [enabled, pushActive]);

  return { pushActive };
}
