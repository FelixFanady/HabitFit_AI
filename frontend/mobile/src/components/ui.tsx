import React from "react";
import { Activity, ChevronLeft, Download, Info, WifiOff, X } from "lucide-react";
import { AGENT_META, type AgentDomain } from "../types/habitfit";

export function BrandHeader({ subtitle }: { subtitle?: string }) {
  return (
    <div className="flex items-center gap-2">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-orange text-white">
        <Activity className="h-5 w-5" />
      </div>
      <span className="text-[17px] font-bold tracking-tight text-ink">HabitFit</span>
      {subtitle && (
        <span className="text-xs font-medium text-muted">| {subtitle}</span>
      )}
    </div>
  );
}

export function FlatCard({
  children,
  className = "",
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div {...props} className={`w-full rounded-[24px] bg-surface p-4 shadow-card ${className}`}>
      {children}
    </div>
  );
}

/** Judul bagian + tautan bergaris bawah di kanan ("Lihat semua"), subjudul opsional,
 *  atau isi kanan bebas (`trailing`, mis. badge atau tombol). */
export function SectionTitle({
  title,
  subtitle,
  trailing,
  actionLabel,
  onAction,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  trailing?: React.ReactNode;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="min-w-0">
        <h2 className="text-[17px] font-semibold tracking-tight text-ink">{title}</h2>
        {subtitle && <div className="mt-0.5 text-[13px] text-muted">{subtitle}</div>}
      </div>
      {trailing}
      {actionLabel && (
        <button
          type="button"
          onClick={onAction}
          className="text-[13px] font-medium text-muted underline underline-offset-2 hover:text-ink"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

/** Header layar: tombol bulat kembali, judul di tengah, tombol bulat aksi. */
export function ScreenHeader({
  title,
  onBack,
  actionIcon,
  actionLabel,
  onAction,
}: {
  title: string;
  onBack?: () => void;
  actionIcon?: React.ReactNode;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex items-center justify-between">
      <button
        type="button"
        aria-label="Kembali"
        onClick={onBack}
        className="flex h-12 w-12 items-center justify-center rounded-full bg-surface text-ink shadow-card"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <h1 className="text-[20px] font-semibold tracking-tight text-ink">{title}</h1>
      {actionIcon ? (
        <button
          type="button"
          aria-label={actionLabel}
          onClick={onAction}
          className="flex h-12 w-12 items-center justify-center rounded-full bg-surface text-ink shadow-card"
        >
          {actionIcon}
        </button>
      ) : (
        <span className="h-12 w-12" />
      )}
    </div>
  );
}


const MONTH_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

export function sameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** Strip 7 hari (Senin-Minggu) minggu berjalan; pil terpilih berwarna brand. */
/** Strip 5 tanggal dengan hari ini sebagai pil lebar ("Hari ini, 13 Des"). */
export function DateStrip({
  selected,
  onSelect,
}: {
  selected: Date;
  onSelect: (d: Date) => void;
}) {
  const days = Array.from({ length: 5 }, (_, i) => {
    const d = new Date(selected);
    d.setDate(selected.getDate() + i - 2);
    return d;
  });
  const today = new Date();

  return (
    <div className="flex items-center justify-between gap-2">
      {days.map((d) => {
        const active = sameDay(d, selected);
        const label = sameDay(d, today)
          ? `Hari ini, ${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`
          : `${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`;
        return (
          <button
            key={d.toISOString()}
            type="button"
            onClick={() => onSelect(d)}
            className={`flex h-12 items-center justify-center rounded-full text-sm tabular-nums transition-all ${
              active
                ? "flex-1 bg-brand-orange px-4 font-semibold text-white"
                : "w-12 shrink-0 bg-surface font-medium text-ink shadow-card"
            }`}
          >
            {active ? label : d.getDate()}
          </button>
        );
      })}
    </div>
  );
}

/** Ikon dalam lingkaran berwarna lembut (dipakai di kartu statistik). */
export function IconDot({
  children,
  className = "bg-brand-orangeTint text-brand-orange",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${className}`}
    >
      {children}
    </span>
  );
}

/** Kartu statistik kecil: label + ikon, nilai besar + satuan kecil. */
export function StatTile({
  label,
  value,
  unit,
  icon,
  iconClass,
}: {
  label: string;
  value: string;
  unit?: string;
  icon: React.ReactNode;
  iconClass?: string;
}) {
  return (
    <div className="rounded-[24px] bg-surface p-4 shadow-card">
      <div className="flex items-start justify-between gap-2">
        <span className="text-[13px] text-muted">{label}</span>
        <IconDot className={iconClass}>{icon}</IconDot>
      </div>
      <div className="mt-4 flex items-baseline gap-1">
        <span className="tabular-nums text-[22px] font-semibold leading-none text-ink">
          {value}
        </span>
        {unit && <span className="text-xs text-muted">{unit}</span>}
      </div>
    </div>
  );
}

/** Cincin progres besar dengan lingkar putus-putus (gaya kartu "Progress"). */
export function ProgressRing({
  percent,
  label,
  size = 150,
}: {
  percent: number;
  label: string;
  size?: number;
}) {
  const pct = Math.max(0, Math.min(100, percent));
  const r = 62;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90">
        <circle
          cx="80"
          cy="80"
          r="76"
          fill="none"
          stroke="#6B7684"
          strokeOpacity="0.45"
          strokeWidth="1.2"
          strokeDasharray="3 4"
        />
        <circle
          cx="80"
          cy="80"
          r={r}
          fill="none"
          stroke="#F2683C"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct / 100)}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="tabular-nums text-[28px] font-semibold leading-none text-ink">
          {Math.round(pct)}%
        </span>
        <span className="mt-1.5 text-[13px] text-muted">{label}</span>
      </div>
    </div>
  );
}

export function AgentPill({
  agent,
  customLabel,
}: {
  agent: AgentDomain;
  customLabel?: string;
}) {
  const meta = AGENT_META[agent];
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ${meta.badgeBgClass} ${meta.textClass}`}
    >
      {customLabel || meta.label}
    </span>
  );
}

/** Bar langkah Onboarding. Dirender di luar isi langkah supaya diam saat isi langkah bergeser. */
export function OnboardingProgress({ step, rightLabel }: { step: number; rightLabel: string }) {
  return (
    <div className="flex flex-col">
      <div className="grid grid-cols-4 gap-1.5">
        {[1, 2, 3, 4].map((n) => (
          <div
            key={n}
            className={`h-1.5 rounded-full transition-colors duration-300 ${
              n <= step ? "bg-brand-orange" : "bg-border"
            }`}
          />
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between">
        <span className="rounded-full bg-brand-orangeTint px-2.5 py-1 text-[11px] font-semibold text-brand-orangeDark">
          Langkah {step} dari 4
        </span>
        <span className="text-[12px] font-medium text-muted">{rightLabel}</span>
      </div>
    </div>
  );
}

export function OnboardingHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="flex flex-col">
      <h1 className="mt-4 text-[28px] font-semibold leading-8 tracking-tight text-ink">
        {title}
      </h1>
      <p className="mt-1.5 text-sm leading-5 text-muted">{subtitle}</p>
    </div>
  );
}

export function CalorieRingSvg({
  consumed,
  target,
  size = 112,
  subLabel = "kkal",
}: {
  consumed: number;
  target: number;
  size?: number;
  subLabel?: string;
}) {
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const rawRatio = target > 0 ? consumed / target : 0;
  const ratio = Math.min(1, Math.max(0, rawRatio));
  const dashOffset = circumference * (1 - ratio);
  const strokeColor = rawRatio > 1.05 ? "#D97706" : rawRatio >= 0.85 ? "#2E9E6B" : "#F2683C";

  return (
    <div
      className="relative flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg className="h-full w-full -rotate-90 transform" viewBox="0 0 96 96">
        <circle
          cx="48"
          cy="48"
          r="46"
          fill="none"
          stroke="#6B7684"
          strokeOpacity="0.28"
          strokeWidth="0.9"
          strokeDasharray="2 3.5"
        />
        <circle
          cx="48"
          cy="48"
          r={radius}
          fill="none"
          stroke="#EFECE6"
          strokeWidth="6.5"
        />
        <circle
          cx="48"
          cy="48"
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth="6.5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-[stroke-dashoffset,stroke] duration-500 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center px-2 text-center">
        <span className="tabular-nums text-[20px] font-bold leading-none tracking-tight text-ink">
          {consumed.toLocaleString("id-ID")}
        </span>
        <span className="mt-1 text-[10.5px] font-medium leading-tight text-muted">{subLabel}</span>
      </div>
    </div>
  );
}

/** Grafik garis berat badan dengan area gradasi (gaya kartu "Time outside"). */
export function InstallPwaBanner({
  canInstall,
  onInstall,
  onDismiss,
}: {
  canInstall: boolean;
  onInstall: () => void;
  onDismiss: () => void;
}) {
  if (!canInstall) return null;
  return (
    <div className="mb-4 flex items-center justify-between gap-2 rounded-[24px] bg-surface px-3.5 py-3 shadow-card">
      <div className="flex min-w-0 items-center gap-2.5">
        <IconDot className="bg-brand-blueTint text-brand-blue">
          <Download className="h-3.5 w-3.5" />
        </IconDot>
        <p className="truncate text-xs font-medium text-ink">
          Pasang HabitFit sebagai aplikasi
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={onInstall}
          className="rounded-full bg-brand-orange px-3.5 py-2 text-[12px] font-semibold text-white"
        >
          Install
        </button>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Tutup banner install"
          className="p-2 text-muted hover:text-ink"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}


/** Penafian medis. Wajib tampil di setiap layar yang menampilkan rekomendasi. */
/**
 * Lebar paragraf dipersempit sampai baris terpanjangnya, supaya sisa kosong di
 * kanan teks rata kiri tidak membuat blok ikon + teks terlihat bergeser ke kiri.
 */
function useFitTextWidth<T extends HTMLElement>() {
  const ref = React.useRef<T>(null);
  React.useLayoutEffect(() => {
    const el = ref.current;
    const container = el?.parentElement?.parentElement;
    if (!el || !container) return;
    const fit = () => {
      el.style.width = "";
      const range = document.createRange();
      // Lingkungan tanpa layout (mis. jsdom saat tes) tidak punya getClientRects.
      if (typeof range.getClientRects !== "function") return;
      range.selectNodeContents(el);
      const left = el.getBoundingClientRect().left;
      let right = 0;
      for (const rect of Array.from(range.getClientRects())) right = Math.max(right, rect.right - left);
      if (right > 0) el.style.width = `${Math.ceil(right)}px`;
    };
    fit();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(fit);
    observer.observe(container);
    return () => observer.disconnect();
  }, []);
  return ref;
}

export function MedicalDisclaimer({ className = "" }: { className?: string }) {
  const textRef = useFitTextWidth<HTMLParagraphElement>();
  return (
    <div
      className={`mx-auto flex w-fit max-w-[24rem] items-center gap-3 px-2 text-muted ${className}`}
    >
      {/* Ikon di kiri, sejajar tengah dengan blok teks; teks rata kiri di sebelah kanannya. */}
      <Info className="h-5 w-5 shrink-0" aria-hidden />
      <p ref={textRef} className="text-pretty text-left text-xs leading-relaxed">
        HabitFit adalah pendamping gaya hidup preventif, bukan alat diagnosis atau pengganti saran
        dokter dan ahli gizi. Konsultasikan kondisi medis dengan tenaga kesehatan.
      </p>
    </div>
  );
}

export function OfflineBanner({ online }: { online: boolean }) {
  if (online) return null;
  return (
    <div
      role="status"
      className="mb-4 flex items-center gap-2 rounded-[24px] bg-brand-orangeTint px-3.5 py-2.5 text-xs font-medium text-brand-orangeDark"
    >
      <WifiOff className="h-4 w-4 shrink-0" aria-hidden />
      Kamu sedang offline. Perubahan tersimpan di perangkat dan dikirim saat online. Fitur AI butuh koneksi internet.
    </div>
  );
}
