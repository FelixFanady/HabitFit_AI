import React from "react";
import { Activity, ChevronLeft, Download, Info, WifiOff, X } from "lucide-react";
import { AGENT_META, type AgentDomain, type WeightEntry } from "../types/habitfit";

export function BrandHeader({ subtitle }: { subtitle?: string }) {
  return (
    <div className="flex items-center gap-2">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-orange text-white">
        <Activity className="h-5 w-5" />
      </div>
      <span className="text-[18px] font-bold tracking-tight text-ink">HabitFit</span>
      {subtitle && (
        <span className="text-xs font-medium text-muted">| {subtitle}</span>
      )}
    </div>
  );
}

export function FlatCard({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`w-full rounded-[24px] bg-surface p-4 shadow-card ${className}`}>
      {children}
    </div>
  );
}

/** Judul bagian + tautan bergaris bawah di kanan ("Lihat semua"). */
export function SectionTitle({
  title,
  actionLabel,
  onAction,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="text-[18px] font-semibold tracking-tight text-ink">{title}</h2>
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
        className="flex h-12 w-12 items-center justify-center rounded-full bg-surface text-ink shadow-card active:scale-95"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <h1 className="text-[20px] font-semibold tracking-tight text-ink">{title}</h1>
      {actionIcon ? (
        <button
          type="button"
          aria-label={actionLabel}
          onClick={onAction}
          className="flex h-12 w-12 items-center justify-center rounded-full bg-surface text-ink shadow-card active:scale-95"
        >
          {actionIcon}
        </button>
      ) : (
        <span className="h-12 w-12" />
      )}
    </div>
  );
}

const DAY_SHORT = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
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
export function WeekStrip({
  selected,
  onSelect,
}: {
  selected: Date;
  onSelect: (d: Date) => void;
}) {
  const today = new Date();
  const monday = new Date(today);
  monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });

  return (
    <div className="grid grid-cols-7 gap-1.5">
      {days.map((d) => {
        const active = sameDay(d, selected);
        return (
          <button
            key={d.toISOString()}
            type="button"
            onClick={() => onSelect(d)}
            className={`flex h-[64px] flex-col items-center justify-center rounded-full transition-colors ${
              active
                ? "bg-brand-orange text-white shadow-[0_8px_18px_-8px_rgba(242,104,60,0.8)]"
                : "bg-surface text-ink shadow-card"
            }`}
          >
            <span className={`text-[11px] ${active ? "text-white/85" : "text-muted"}`}>
              {DAY_SHORT[d.getDay()]}
            </span>
            <span className="mt-0.5 text-[15px] font-semibold tabular-nums">
              {d.getDate()}
            </span>
          </button>
        );
      })}
    </div>
  );
}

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
    <div className="rounded-[22px] bg-surface p-4 shadow-card">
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
        <span className="tabular-nums text-[26px] font-semibold leading-none text-ink">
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
      className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-[10px] font-semibold ${meta.badgeBgClass} ${meta.textClass}`}
    >
      {customLabel || meta.label}
    </span>
  );
}

export function OnboardingHeader({
  step,
  rightLabel,
  title,
  subtitle,
}: {
  step: number;
  rightLabel: string;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="flex flex-col">
      <div className="grid grid-cols-4 gap-1.5">
        {[1, 2, 3, 4].map((n) => (
          <div
            key={n}
            className={`h-1.5 rounded-full transition-colors ${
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
      <h1 className="mt-4 text-[26px] font-semibold leading-8 tracking-tight text-ink">
        {title}
      </h1>
      <p className="mt-1.5 text-sm leading-5 text-muted">{subtitle}</p>
    </div>
  );
}

export function CalorieRingSvg({
  consumed,
  target,
  size = 96,
  subLabel = "kkal",
}: {
  consumed: number;
  target: number;
  size?: number;
  subLabel?: string;
}) {
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const ratio = target > 0 ? Math.min(1, Math.max(0, consumed / target)) : 0;
  const dashOffset = circumference * (1 - ratio);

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
          strokeOpacity="0.4"
          strokeWidth="0.8"
          strokeDasharray="2 3"
        />
        <circle
          cx="48"
          cy="48"
          r={radius}
          fill="none"
          stroke="#F2683C"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center px-1 text-center">
        <span className="tabular-nums text-[18px] font-semibold leading-none text-ink">
          {consumed}
        </span>
        <span className="mt-1 text-[10px] leading-tight text-muted">{subLabel}</span>
      </div>
    </div>
  );
}

/** Grafik garis berat badan dengan area gradasi (gaya kartu "Time outside"). */
export function WeightChartSvg({
  entries,
  targetWeight,
}: {
  entries: WeightEntry[];
  targetWeight: number;
}) {
  if (entries.length === 0) return null;

  const width = 320;
  const height = 150;
  const leftPad = 8;
  const rightPad = 8;
  const topPad = 18;
  const bottomPad = 10;
  const chartW = width - leftPad - rightPad;
  const chartH = height - topPad - bottomPad;

  const allWeights = [...entries.map((e) => e.weightKg), targetWeight];
  const minW = Math.floor(Math.min(...allWeights) - 1);
  const maxW = Math.ceil(Math.max(...allWeights) + 1);
  const span = Math.max(2, maxW - minW);

  const yFor = (w: number) => topPad + ((maxW - w) / span) * chartH;

  const points = entries.map((entry, idx) => {
    const x =
      entries.length === 1
        ? leftPad + chartW / 2
        : leftPad + (chartW * idx) / (entries.length - 1);
    return { x, y: yFor(entry.weightKg), entry };
  });

  const polyline = points.map((p) => `${p.x},${p.y}`).join(" ");
  const area =
    `M ${points[0].x},${height - bottomPad} ` +
    points.map((p) => `L ${p.x},${p.y}`).join(" ") +
    ` L ${points[points.length - 1].x},${height - bottomPad} Z`;
  const targetY = yFor(targetWeight);
  const last = points[points.length - 1];

  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-40 w-full select-none">
        <defs>
          <linearGradient id="weightFill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#2457A6" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#2457A6" stopOpacity="0" />
          </linearGradient>
        </defs>

        <line
          x1={leftPad}
          x2={width - rightPad}
          y1={targetY}
          y2={targetY}
          stroke="#F2683C"
          strokeWidth="1.2"
          strokeDasharray="4 4"
        />
        <text x={width - rightPad} y={targetY - 5} fontSize="9" fill="#D9542A" textAnchor="end">
          Target {Math.round(targetWeight)} kg
        </text>

        <path d={area} fill="url(#weightFill)" />
        <polyline
          fill="none"
          stroke="#2457A6"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={polyline}
        />

        <line
          x1={last.x}
          x2={last.x}
          y1={last.y}
          y2={height - bottomPad}
          stroke="#2457A6"
          strokeOpacity="0.35"
          strokeWidth="1"
        />
        <circle cx={last.x} cy={last.y} r="5" fill="#FFFFFF" stroke="#2457A6" strokeWidth="2.5" />
      </svg>
      <div className="mt-1 flex items-center justify-between px-1">
        {entries.slice(-5).map((e, i) => (
          <span key={i} className="text-[11px] text-muted">
            {e.dateLabel}
          </span>
        ))}
      </div>
    </div>
  );
}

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
    <div className="mb-4 flex items-center justify-between gap-2 rounded-[20px] bg-surface px-3.5 py-3 shadow-card">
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
          className="rounded-full bg-brand-orange px-3 py-1.5 text-[11px] font-semibold text-white"
        >
          Install
        </button>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Tutup banner install"
          className="p-1 text-muted hover:text-ink"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}


/** Penafian medis. Wajib tampil di setiap layar yang menampilkan rekomendasi. */
export function MedicalDisclaimer({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-start justify-center gap-1.5 text-center ${className}`}>
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden />
      <p className="max-w-xs text-xs leading-relaxed text-muted">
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
      className="mb-4 flex items-center gap-2 rounded-[20px] bg-brand-orangeTint px-3.5 py-2.5 text-xs font-medium text-brand-orangeDark"
    >
      <WifiOff className="h-4 w-4 shrink-0" aria-hidden />
      Kamu sedang offline. Data tetap tersimpan di perangkat, fitur AI butuh koneksi internet.
    </div>
  );
}
