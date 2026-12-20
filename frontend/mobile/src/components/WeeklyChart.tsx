import { isOnTarget, type WeekDay } from "../lib/weekly";

/** Batas atas sumbu: 140% target, agar hari yang melebihi target tetap terlihat. */
const CEILING = 1.4;
const BAR_AREA = 128;

function barColor(kcal: number, target: number): string {
  if (target <= 0 || isOnTarget(kcal, target)) return "bg-brand-green";
  return kcal > target ? "bg-brand-orange" : "bg-brand-blue";
}

/**
 * Grafik kalori 7 hari terakhir dengan garis target. Menyentuh batang memilih hari itu dan
 * menampilkan kalori, protein, dan beratnya.
 */
export function WeeklyChart({
  days,
  targetKcal,
  selectedIso,
  onSelect,
}: {
  days: WeekDay[];
  targetKcal: number;
  selectedIso: string;
  onSelect: (iso: string) => void;
}) {
  const max = Math.max(targetKcal * CEILING, ...days.map((d) => d.kcal ?? 0));
  const targetPx = max > 0 ? Math.round((targetKcal / max) * BAR_AREA) : 0;
  const selected = days.find((d) => d.iso === selectedIso) ?? days[days.length - 1];

  return (
    <div>
      <div className="relative" style={{ height: BAR_AREA + 34 }}>
        {targetKcal > 0 && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 border-t border-dashed border-brand-orange/70"
            style={{ bottom: 34 + targetPx }}
          >
            <span className="absolute -top-4 right-0 text-[11px] font-semibold text-brand-orangeDark">
              Target {targetKcal.toLocaleString("id-ID")}
            </span>
          </div>
        )}
        <div className="absolute inset-0 grid grid-cols-7 gap-1.5">
          {days.map((day) => {
            const active = day.iso === selected.iso;
            const height = day.kcal ? Math.max(6, Math.round((day.kcal / max) * BAR_AREA)) : 4;
            return (
              <button
                key={day.iso}
                type="button"
                aria-pressed={active}
                aria-label={`${day.weekday} ${day.day}: ${day.kcal ? `${day.kcal} kkal` : "belum ada catatan"}`}
                onClick={() => onSelect(day.iso)}
                className="flex flex-col items-center justify-end"
              >
                <span
                  className={`w-full max-w-[28px] rounded-t-lg transition-[height] duration-300 motion-reduce:transition-none ${
                    day.kcal ? barColor(day.kcal, targetKcal) : "bg-border"
                  } ${active ? "ring-2 ring-ink/80 ring-offset-2 ring-offset-surface" : day.kcal ? "opacity-80" : ""}`}
                  style={{ height }}
                />
                <span className={`mt-2 text-[11px] ${active ? "font-semibold text-ink" : "text-muted"}`}>
                  {day.weekday}
                </span>
                <span className={`text-[11px] tabular-nums ${active ? "font-semibold text-ink" : "text-muted"}`}>
                  {day.day}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <p className="mt-3 rounded-2xl bg-canvas px-3 py-2.5 text-[13px] text-ink" aria-live="polite">
        <span className="font-semibold">
          {selected.weekday} {selected.day}:
        </span>{" "}
        {selected.kcal !== null
          ? `${selected.kcal.toLocaleString("id-ID")} kkal · protein ${selected.protein ?? 0} g`
          : "belum ada catatan makan"}
        {selected.weight !== null ? ` · ${selected.weight.toFixed(1).replace(".", ",")} kg` : ""}
      </p>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted">
        <Legend color="bg-brand-green" label="Sesuai target" />
        <Legend color="bg-brand-blue" label="Di bawah" />
        <Legend color="bg-brand-orange" label="Di atas" />
      </div>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`h-2 w-2 rounded-sm ${color}`} />
      {label}
    </span>
  );
}
