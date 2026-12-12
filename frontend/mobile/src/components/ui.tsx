import React from "react";
import { Activity, Download, X } from "lucide-react";
import { AGENT_META, type AgentDomain, type WeightEntry } from "../types/habitfit";

export function BrandHeader({ subtitle }: { subtitle?: string }) {
  return (
    <div className="flex items-center gap-2">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-brand-orange text-white">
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
    <div
      className={`w-full rounded-[14px] border border-border bg-surface p-4 ${className}`}
    >
      {children}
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
      className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${meta.badgeBgClass} ${meta.borderClass} ${meta.textClass}`}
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
      <div className="mt-2.5 flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wider text-brand-orange">
          LANGKAH {step} DARI 4
        </span>
        <span className="text-[11px] font-medium text-muted">{rightLabel}</span>
      </div>
      <h1 className="mt-3 text-[24px] font-bold leading-8 tracking-tight text-ink">
        {title}
      </h1>
      <p className="mt-1 text-sm leading-5 text-muted">{subtitle}</p>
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
          r={radius}
          fill="none"
          stroke="#E6E9ED"
          strokeWidth="7.5"
        />
        <circle
          cx="48"
          cy="48"
          r={radius}
          fill="none"
          stroke="#F2683C"
          strokeWidth="7.5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center px-1 text-center">
        <span className="tabular-nums text-[18px] font-bold leading-none text-ink">
          {consumed}
        </span>
        <span className="mt-1 text-[10px] leading-tight text-muted">
          {subLabel}
        </span>
      </div>
    </div>
  );
}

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
  const leftPad = 34;
  const rightPad = 12;
  const topPad = 16;
  const bottomPad = 16;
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
    const y = yFor(entry.weightKg);
    return { x, y, entry };
  });

  const polyline = points.map((p) => `${p.x},${p.y}`).join(" ");
  const targetY = yFor(targetWeight);

  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-40 w-full select-none">
        {[0, 1, 2, 3].map((i) => {
          const y = topPad + (chartH * i) / 3;
          const label = Math.round(maxW - (span * i) / 3);
          return (
            <g key={i}>
              <line
                x1={leftPad}
                x2={width - rightPad}
                y1={y}
                y2={y}
                stroke="#EAF0F8"
                strokeWidth="1"
              />
              <text x="4" y={y + 3} fontSize="10" fill="#6B7684">
                {label}
              </text>
            </g>
          );
        })}

        <line
          x1={leftPad}
          x2={width - rightPad}
          y1={targetY}
          y2={targetY}
          stroke="#F2683C"
          strokeWidth="1.5"
          strokeDasharray="4 3"
        />
        <rect
          x={width - 86}
          y={Math.max(2, targetY - 14)}
          width="74"
          height="16"
          rx="4"
          fill="#FDEEE8"
        />
        <text
          x={width - 80}
          y={Math.max(13, targetY - 3)}
          fontSize="9"
          fontWeight="600"
          fill="#D9542A"
        >
          Target {Math.round(targetWeight)} kg
        </text>

        <polyline
          fill="none"
          stroke="#2457A6"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={polyline}
        />

        {points.map((p, idx) => (
          <circle
            key={idx}
            cx={p.x}
            cy={p.y}
            r={idx === points.length - 1 ? 5 : 4}
            fill="#FFFFFF"
            stroke="#2457A6"
            strokeWidth={idx === points.length - 1 ? 2.5 : 2}
          />
        ))}
      </svg>
      <div className="mt-1 flex items-center justify-between pl-8 pr-2">
        {entries.slice(-5).map((e, i) => (
          <span key={i} className="text-[10px] font-medium text-muted">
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
    <div className="mb-3 flex items-center justify-between gap-2 rounded-[14px] border border-brand-blue/30 bg-brand-blueTint px-3 py-2.5">
      <div className="flex items-center gap-2 min-w-0">
        <Download className="h-4 w-4 shrink-0 text-brand-blue" />
        <p className="truncate text-xs font-semibold text-ink">
          Pasang HabitFit sebagai aplikasi di HP/Desktop
        </p>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={onInstall}
          className="rounded-lg bg-brand-blue px-2.5 py-1 text-[11px] font-semibold text-white"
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
