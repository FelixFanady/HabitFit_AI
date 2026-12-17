import { BACKEND_URL } from "./api";
import { todayISO } from "./health";
import { minutesOf } from "./notifications";
import type { AgendaItem } from "../types/habitfit";

/**
 * Web Push: server mengirim pengingat agenda walau aplikasi ditutup. Butuh HTTPS, service worker
 * aktif (build produksi), izin notifikasi, dan kunci VAPID di server. Bila salah satu tidak ada,
 * aplikasi memakai pengingat lokal yang hanya jalan selama aplikasi terbuka.
 */

export interface PushReminder {
  id: string;
  time: string;
  title: string;
  repeat: "daily" | "once";
  date: string;
  done_date?: string;
}

let cachedKey: string | null | undefined;

export function pushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

async function request(path: string, init: RequestInit & { token?: string | null } = {}): Promise<Response | null> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (init.token) headers.Authorization = `Bearer ${init.token}`;
  try {
    return await fetch(`${BACKEND_URL}${path}`, { ...init, headers });
  } catch {
    return null;
  }
}

async function publicKey(): Promise<string | null> {
  if (cachedKey !== undefined) return cachedKey;
  const res = await request("/api/v1/push/public-key", { method: "GET" });
  if (!res?.ok) return null; // Jangan di-cache: server mungkin baru diaktifkan.
  const body = (await res.json().catch(() => ({}))) as { public_key?: string };
  cachedKey = typeof body.public_key === "string" ? body.public_key : null;
  return cachedKey;
}

/** Service worker aktif, atau null bila tidak ada (mis. mode dev) dalam batas waktu. */
async function registration(timeoutMs = 4000): Promise<ServiceWorkerRegistration | null> {
  if (!pushSupported()) return null;
  const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs));
  try {
    return await Promise.race([navigator.serviceWorker.ready, timeout]);
  } catch {
    return null;
  }
}

function keyBytes(base64Url: string): Uint8Array {
  const padded = (base64Url + "=".repeat((4 - (base64Url.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** Daftar pengingat untuk server. Agenda manual hanya hari ini, agenda rencana berulang tiap hari. */
export function buildPushReminders(agendas: AgendaItem[], today = todayISO()): PushReminder[] {
  return agendas
    .filter((a) => minutesOf(a.timeLabel) !== null)
    .map((a) => ({
      id: a.id,
      time: a.timeLabel.replace(".", ":"),
      title: a.title,
      repeat: a.source === "manual" ? "once" : "daily",
      date: today,
      done_date: a.isCompleted ? today : undefined,
    }));
}

/**
 * Langganan push perangkat ini dan kirim daftar pengingat terbaru. Dipanggil lagi setiap agenda
 * berubah. Mengembalikan false bila push tidak tersedia (aplikasi memakai pengingat lokal).
 */
export async function registerPush(token: string, agendas: AgendaItem[]): Promise<boolean> {
  if (!pushSupported() || Notification.permission !== "granted") return false;
  const key = await publicKey();
  if (!key) return false;
  const reg = await registration();
  if (!reg) return false;
  try {
    const subscription =
      (await reg.pushManager.getSubscription()) ??
      (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) as BufferSource }));
    const res = await request("/api/v1/push/subscribe", {
      method: "POST",
      token,
      body: JSON.stringify({
        subscription: subscription.toJSON(),
        tz_offset_minutes: -new Date().getTimezoneOffset(),
        reminders: buildPushReminders(agendas),
      }),
    });
    return Boolean(res?.ok);
  } catch {
    return false;
  }
}

/** Berhenti menerima push di perangkat ini (notifikasi dimatikan, keluar akun, atau hapus data). */
export async function disablePush(token?: string | null): Promise<void> {
  const reg = await registration(1500);
  if (!reg) return;
  try {
    const subscription = await reg.pushManager.getSubscription();
    if (!subscription) return;
    if (token) {
      await request("/api/v1/push/unsubscribe", {
        method: "POST",
        token,
        body: JSON.stringify({ endpoint: subscription.endpoint }),
      });
    }
    await subscription.unsubscribe();
  } catch {
    // Langganan yang gagal dicabut akan dihapus server saat layanan push menolaknya.
  }
}

/** Minta server mengirim notifikasi tes lewat push. */
export async function sendTestPush(token: string): Promise<boolean> {
  const res = await request("/api/v1/push/test", { method: "POST", token, body: "{}" });
  if (!res?.ok) return false;
  const body = (await res.json().catch(() => ({}))) as { ok?: boolean };
  return body.ok === true;
}
