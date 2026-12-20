import { useState } from "react";
import type { WeightEntry } from "../types/habitfit";

const WIDTH = 320;
const HEIGHT = 200;
const PAD = { left: 38, right: 14, top: 22, bottom: 30 };
const MAX_POINTS = 12;
const MAX_X_LABELS = 5;
const TICK_COUNT = 4;

const fmt = (n: number, digits = 1) => n.toFixed(digits).replace(".", ",");

/** Rentang sumbu Y dengan ruang napas di atas dan bawah, minimal selisih 2 kg. */
export function chartRange(weights: number[]): { lo: number; hi: number } {
  let lo = Math.floor(Math.min(...weights) - 0.5);
  let hi = Math.ceil(Math.max(...weights) + 0.5);
  if (hi - lo < 2) {
    const mid = (hi + lo) / 2;
    lo = Math.floor(mid - 1);
    hi = lo + 2;
  }
  return { lo, hi };
}

/** Indeks label sumbu X: selalu memuat yang pertama dan terakhir, sisanya merata. */
export function labelIndexes(count: number, max = MAX_X_LABELS): number[] {
  if (count <= max) return Array.from({ length: count }, (_, i) => i);
  return Array.from({ length: max }, (_, i) => Math.round((i * (count - 1)) / (max - 1)));
}

/**
 * Grafik tren berat badan yang bisa disentuh. Sumbu kg dan tanggal diberi label, garis target
 * tampil, dan menyentuh titik menampilkan berat serta perubahannya.
 */
export function WeightChart({
  entries,
  targetWeight,
}: {
  entries: WeightEntry[];
  targetWeight: number;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  if (entries.length === 0) return null;

  const data = entries.slice(-MAX_POINTS);
  const selectedIndex = Math.min(picked ?? data.length - 1, data.length - 1);
  const selected = data[selectedIndex];
  const previous = selectedIndex > 0 ? data[selectedIndex - 1] : null;

  const { lo, hi } = chartRange([...data.map((e) => e.weightKg), targetWeight]);
  const span = hi - lo;
  const plotW = WIDTH - PAD.left - PAD.right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const baseY = HEIGHT - PAD.bottom;
  const yFor = (w: number) => PAD.top + ((hi - w) / span) * plotH;
  const xFor = (i: number) =>
    data.length === 1 ? PAD.left + plotW / 2 : PAD.left + (plotW * i) / (data.length - 1);

  const points = data.map((entry, i) => ({ x: xFor(i), y: yFor(entry.weightKg), entry }));
  const line = points.map((p) => `${p.x},${p.y}`).join(" ");
  const area = `M ${points[0].x},${baseY} ${points.map((p) => `L ${p.x},${p.y}`).join(" ")} L ${points[points.length - 1].x},${baseY} Z`;
  const ticks = Array.from({ length: TICK_COUNT }, (_, i) => lo + (span * i) / (TICK_COUNT - 1));
  const targetY = yFor(targetWeight);
  const sel = points[selectedIndex];

  const delta = previous ? selected.weightKg - previous.weightKg : null;
  const closer = previous
    ? Math.abs(selected.weightKg - targetWeight) < Math.abs(previous.weightKg - targetWeight)
    : null;
  const toTarget = selected.weightKg - targetWeight;

  const bubbleW = 62;
  const bubbleX = Math.min(WIDTH - PAD.right - bubbleW, Math.max(PAD.left, sel.x - bubbleW / 2));
  const bubbleY = Math.max(2, sel.y - 32);

  return (
    <div className="w-full">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-[12px] text-muted">{selected.dateLabel}</p>
          <p className="tabular-nums text-[28px] font-semibold leading-tight text-ink">
            {fmt(selected.weightKg)} <span className="text-[15px] font-medium text-muted">kg</span>
          </p>
        </div>
        <div className="flex flex-col items-end gap-1 text-right">
          {delta !== null && (
            <span
              className={`rounded-full px-2.5 py-1 text-[12px] font-semibold ${
                delta === 0
                  ? "bg-canvas text-muted"
                  : closer
                    ? "bg-brand-greenTint text-brand-green"
                    : "bg-brand-orangeTint text-brand-orangeDark"
              }`}
            >
              {delta === 0 ? "Tidak berubah" : `${delta > 0 ? "+" : "−"}${fmt(Math.abs(delta))} kg`}
            </span>
          )}
          <span className="text-[12px] text-muted">
            {Math.abs(toTarget) < 0.05
              ? "Tepat di target"
              : `${fmt(Math.abs(toTarget))} kg ${toTarget > 0 ? "di atas" : "di bawah"} target`}
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="group"
        aria-label={`Grafik tren berat badan, ${data.length} catatan, terakhir ${fmt(data[data.length - 1].weightKg)} kg, target ${fmt(targetWeight, 0)} kg`}
        className="mt-3 h-auto w-full select-none"
      >
        <defs>
          <linearGradient id="weightFill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#2457A6" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#2457A6" stopOpacity="0" />
          </linearGradient>
        </defs>

        {ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={PAD.left}
              x2={WIDTH - PAD.right}
              y1={yFor(tick)}
              y2={yFor(tick)}
              stroke="#E6E9ED"
              strokeWidth="1"
            />
            <text x={PAD.left - 6} y={yFor(tick) + 3.5} fontSize="10" fill="#6B7684" textAnchor="end">
              {fmt(tick, span < 6 ? 1 : 0)}
            </text>
          </g>
        ))}

        <line
          x1={PAD.left}
          x2={WIDTH - PAD.right}
          y1={targetY}
          y2={targetY}
          stroke="#F2683C"
          strokeWidth="1.4"
          strokeDasharray="5 4"
        />
        <text x={WIDTH - PAD.right} y={targetY - 5} fontSize="10" fontWeight="600" fill="#D9542A" textAnchor="end">
          Target {fmt(targetWeight, 0)} kg
        </text>

        {data.length > 1 && <path d={area} fill="url(#weightFill)" />}
        {data.length > 1 && (
          <polyline
            fill="none"
            stroke="#2457A6"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={line}
          />
        )}

        <line x1={sel.x} x2={sel.x} y1={sel.y} y2={baseY} stroke="#2457A6" strokeOpacity="0.3" strokeWidth="1" strokeDasharray="3 3" />

        {points.map((p, i) => {
          const active = i === selectedIndex;
          return (
            <g
              key={p.entry.id}
              role="button"
              tabIndex={0}
              aria-label={`${p.entry.dateLabel}: ${fmt(p.entry.weightKg)} kg`}
              aria-pressed={active}
              onClick={() => setPicked(i)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setPicked(i);
                }
              }}
              className="cursor-pointer outline-none"
            >
              {/* Area sentuh besar agar mudah ditekan di HP */}
              <circle cx={p.x} cy={p.y} r="16" fill="transparent" />
              <circle
                cx={p.x}
                cy={p.y}
                r={active ? 6 : 3.5}
                fill={active ? "#2457A6" : "#FFFFFF"}
                stroke="#2457A6"
                strokeWidth={active ? 3 : 2}
              />
              {active && <circle cx={p.x} cy={p.y} r="2" fill="#FFFFFF" />}
            </g>
          );
        })}

        <g pointerEvents="none">
          <rect x={bubbleX} y={bubbleY} width={bubbleW} height="20" rx="7" fill="#16202E" />
          <text x={bubbleX + bubbleW / 2} y={bubbleY + 13.5} fontSize="11" fontWeight="600" fill="#FFFFFF" textAnchor="middle">
            {fmt(selected.weightKg)} kg
          </text>
        </g>

        {labelIndexes(data.length).map((i) => (
          <text
            key={data[i].id}
            x={xFor(i)}
            y={HEIGHT - 8}
            fontSize="10"
            fill={i === selectedIndex ? "#16202E" : "#6B7684"}
            fontWeight={i === selectedIndex ? 600 : 400}
            textAnchor={i === 0 && data.length > 1 ? "start" : i === data.length - 1 && data.length > 1 ? "end" : "middle"}
          >
            {data[i].dateLabel}
          </text>
        ))}
      </svg>

      {data.length === 1 && (
        <p className="mt-1 text-center text-[12px] text-muted">
          Catat berat lagi di hari lain untuk melihat tren.
        </p>
      )}
    </div>
  );
}
