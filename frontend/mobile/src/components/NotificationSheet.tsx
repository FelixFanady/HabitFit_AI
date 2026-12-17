import { useEffect, useState } from "react";
import { BellOff, BellRing, Send, X } from "lucide-react";
import { ShibaMascot } from "./ShibaMascot";
import { ScrollList } from "./ScrollList";
import { AgentPill } from "./ui";
import {
  notificationSupport,
  requestNotificationPermission,
  showSystemNotification,
  upcomingAgendas,
  type NotificationSupport,
} from "../lib/notifications";
import type { AgendaItem } from "../types/habitfit";

/** Lembar notifikasi dari lonceng Beranda: nyalakan pengingat dan lihat jadwal pengingat hari ini. */
export function NotificationSheet({
  enabled,
  agendas,
  onChange,
  onClose,
  pushActive = false,
  onTestPush,
}: {
  enabled: boolean;
  agendas: AgendaItem[];
  onChange: (enabled: boolean) => void;
  onClose: () => void;
  /** Pengingat dikirim server lewat Web Push, jadi tetap muncul walau aplikasi ditutup. */
  pushActive?: boolean;
  /** Kirim notifikasi tes lewat server (Web Push). */
  onTestPush?: () => Promise<boolean>;
}) {
  const [support, setSupport] = useState<NotificationSupport>(() => notificationSupport());
  const [busy, setBusy] = useState(false);
  const [testSent, setTestSent] = useState(false);
  const active = enabled && support === "granted";
  const upcoming = upcomingAgendas(agendas);
  const doneCount = agendas.filter((a) => a.isCompleted).length;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const toggle = async () => {
    if (active) {
      onChange(false);
      return;
    }
    setBusy(true);
    const result = support === "granted" ? "granted" : await requestNotificationPermission();
    setSupport(result);
    setBusy(false);
    if (result === "granted") {
      onChange(true);
      void showSystemNotification("Pengingat aktif", "Shiba akan mengingatkan agendamu tepat waktu.", "habitfit-on");
    }
  };

  const sendTest = async () => {
    const ok =
      pushActive && onTestPush
        ? await onTestPush()
        : await showSystemNotification("Tes notifikasi", "Notifikasi HabitFit berfungsi di perangkat ini.", "habitfit-test");
    setTestSent(ok);
    setTimeout(() => setTestSent(false), 2500);
  };

  const statusText =
    support === "unsupported"
      ? "Perangkat ini belum mendukung notifikasi. Di iPhone, pasang aplikasi ke Layar Utama dulu."
      : support === "denied"
        ? "Notifikasi diblokir. Izinkan lewat pengaturan situs di browser, lalu coba lagi."
        : active
          ? pushActive
            ? "Kamu diingatkan saat jam agenda tiba, walau aplikasi ditutup."
            : "Kamu diingatkan saat jam agenda tiba."
          : "Nyalakan agar Shiba mengingatkan agendamu.";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Notifikasi"
        onClick={(e) => e.stopPropagation()}
        className="shiba-in relative max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-t-[28px] bg-surface px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 sm:max-w-sm sm:rounded-[28px]"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border sm:hidden" />
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-[19px] font-semibold text-ink">Notifikasi</h3>
            <p className="mt-0.5 text-[13px] text-muted">
              {agendas.length === 0 ? "Belum ada agenda hari ini" : `${doneCount}/${agendas.length} agenda selesai hari ini`}
            </p>
          </div>
          <button
            type="button"
            aria-label="Tutup"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-canvas text-muted hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Kartu sakelar */}
        <div
          className={`relative mt-4 overflow-hidden rounded-[24px] p-4 transition-colors ${
            active ? "bg-gradient-to-br from-brand-orange to-brand-orangeDark text-white" : "bg-canvas text-ink"
          }`}
        >
          <ShibaMascot
            pose={active ? "cheering_megaphone" : "friendly_greeting"}
            size={96}
            className="pointer-events-none absolute -bottom-3 right-1 drop-shadow-[0_6px_10px_rgba(0,0,0,0.25)]"
          />
          <div className="flex items-center gap-3 pr-24">
            <span
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
                active ? "bg-white/20" : "bg-surface text-brand-orange"
              }`}
            >
              {active ? <BellRing className="h-5 w-5" /> : <BellOff className="h-5 w-5" />}
            </span>
            <div className="min-w-0">
              <p className="text-[15px] font-semibold">Pengingat agenda</p>
              <p className={`text-[12px] font-medium ${active ? "text-white/85" : "text-muted"}`}>
                {active ? "Aktif" : "Mati"}
              </p>
            </div>
          </div>
          <p className={`mt-3 pr-24 text-[13px] leading-snug ${active ? "text-white/90" : "text-muted"}`}>
            {statusText}
          </p>
          <button
            type="button"
            role="switch"
            aria-checked={active}
            aria-label="Pengingat agenda"
            disabled={busy || support === "unsupported"}
            onClick={toggle}
            className={`mt-4 flex h-11 min-w-[132px] items-center justify-center rounded-full px-5 text-[14px] font-semibold disabled:opacity-50 ${
              active ? "bg-white text-brand-orangeDark" : "bg-brand-orange text-white active:bg-brand-orangeDark"
            }`}
          >
            {busy ? "Meminta izin..." : active ? "Matikan" : "Nyalakan"}
          </button>
        </div>

        {active && (
          <section className="mt-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h4 className="text-[16px] font-semibold text-ink">Pengingat berikutnya</h4>
              <span className="rounded-full bg-brand-orangeTint px-2.5 py-1 text-[11px] font-semibold text-brand-orangeDark">
                {upcoming.length} hari ini
              </span>
            </div>
            {upcoming.length === 0 ? (
              <p className="rounded-[22px] bg-canvas px-4 py-4 text-[13px] text-muted">
                Tidak ada agenda tersisa hari ini. Pengingat besok mengikuti agenda barumu.
              </p>
            ) : (
              <ScrollList count={upcoming.length} label="Pengingat berikutnya">
                {upcoming.map((item, i) => (
                  <div
                    key={item.id}
                    className={`flex h-[70px] shrink-0 snap-start items-center gap-3.5 rounded-[22px] px-4 ${
                      i === 0 ? "bg-brand-orangeTint" : "bg-canvas"
                    }`}
                  >
                    <span className="w-12 shrink-0 text-[14px] font-semibold tabular-nums text-ink">{item.timeLabel}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-medium text-ink">{item.title}</p>
                      <p className="text-[12px] text-muted">{i === 0 ? "Paling dekat" : "Diingatkan tepat waktu"}</p>
                    </div>
                    <AgentPill agent={item.agent} />
                  </div>
                ))}
              </ScrollList>
            )}
            <button
              type="button"
              onClick={sendTest}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-full border border-border text-[14px] font-semibold text-ink active:bg-canvas"
            >
              <Send className="h-4 w-4" aria-hidden />
              {testSent ? "Terkirim, cek notifikasimu" : "Kirim notifikasi tes"}
            </button>
            <p className="text-center text-[11px] leading-snug text-muted">
              {pushActive
                ? "Pengingat dikirim server, jadi tetap muncul walau aplikasi ditutup."
                : "Pengingat berjalan selama aplikasi terbuka. Pasang aplikasi ke Layar Utama agar tetap muncul saat ditutup."}
            </p>
          </section>
        )}
      </div>
    </div>
  );
}
