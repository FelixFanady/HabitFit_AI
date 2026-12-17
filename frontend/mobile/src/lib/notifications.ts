import type { AgendaItem } from "../types/habitfit";

export type NotificationSupport = "unsupported" | "default" | "granted" | "denied";

/** Pengingat dikirim bila jam agenda sudah lewat paling lama sekian menit. */
export const REMINDER_WINDOW_MINUTES = 5;
const ICON = "/icons/icon-192.png";

export function notificationSupport(): NotificationSupport {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  return Notification.permission as NotificationSupport;
}

export async function requestNotificationPermission(): Promise<NotificationSupport> {
  if (notificationSupport() === "unsupported") return "unsupported";
  try {
    return (await Notification.requestPermission()) as NotificationSupport;
  } catch {
    return notificationSupport();
  }
}

/**
 * Tampilkan notifikasi sistem. Di HP (Android) notifikasi harus lewat service worker,
 * `new Notification()` hanya jalan di desktop.
 */
export async function showSystemNotification(title: string, body: string, tag: string): Promise<boolean> {
  if (notificationSupport() !== "granted") return false;
  const options: NotificationOptions = { body, tag, icon: ICON, badge: ICON };
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    if (registration) {
      await registration.showNotification(title, options);
      return true;
    }
    new Notification(title, options);
    return true;
  } catch {
    return false;
  }
}

/** "07.30" atau "07:30" menjadi menit sejak tengah malam. Null bila tidak dikenali. */
export function minutesOf(timeLabel: string): number | null {
  const match = /^(\d{1,2})[.:](\d{2})$/.exec(timeLabel.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  return h < 24 && m < 60 ? h * 60 + m : null;
}

function nowMinutes(now: Date): number {
  return now.getHours() * 60 + now.getMinutes();
}

/** Agenda yang belum selesai dan jamnya belum lewat, urut dari yang terdekat. */
export function upcomingAgendas(agendas: AgendaItem[], now: Date = new Date()): AgendaItem[] {
  const current = nowMinutes(now);
  return agendas
    .filter((a) => !a.isCompleted && (minutesOf(a.timeLabel) ?? -1) >= current)
    .sort((a, b) => (minutesOf(a.timeLabel) ?? 0) - (minutesOf(b.timeLabel) ?? 0));
}

/** Agenda yang jamnya baru tiba (dalam jendela pengingat) dan belum pernah diingatkan. */
export function dueAgendas(
  agendas: AgendaItem[],
  now: Date,
  alreadyNotified: ReadonlySet<string>
): AgendaItem[] {
  const current = nowMinutes(now);
  return agendas.filter((a) => {
    const at = minutesOf(a.timeLabel);
    if (at === null || a.isCompleted || alreadyNotified.has(a.id)) return false;
    return current >= at && current - at < REMINDER_WINDOW_MINUTES;
  });
}
