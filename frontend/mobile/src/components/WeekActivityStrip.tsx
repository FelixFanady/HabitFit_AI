import { sameDay } from "./ui";
import { todayISO } from "../lib/health";
import { weekdayName } from "../lib/schedule";

const DAY_SHORT = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

/** Tujuh hari pekan ini (Senin sampai Minggu) untuk tanggal acuan. */
export function weekDays(reference: Date): Date[] {
  const monday = new Date(reference);
  monday.setDate(reference.getDate() - ((reference.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });
}

/** Jumlah hari pekan ini (sampai hari ini) yang punya aktivitas tercatat. */
export function countActiveDays(activityDates: string[], reference: Date = new Date()): number {
  const active = new Set(activityDates);
  const today = todayISO(reference);
  return weekDays(reference).filter((d) => todayISO(d) <= today && active.has(todayISO(d))).length;
}

/**
 * Strip pekan ini yang berfungsi: titik hijau menandai hari dengan aktivitas tercatat, titik biru
 * menandai hari ke depan yang punya jadwal latihan. Menyentuh tanggal memilih hari itu.
 */
export function WeekActivityStrip({
  selected,
  onSelect,
  activityDates,
  scheduledWeekdays,
  reference = new Date(),
}: {
  selected: Date;
  onSelect: (d: Date) => void;
  activityDates: string[];
  scheduledWeekdays: string[];
  reference?: Date;
}) {
  const active = new Set(activityDates);
  const todayKey = todayISO(reference);

  return (
    <div>
      <div className="grid grid-cols-7 gap-1.5" role="group" aria-label="Pekan ini">
        {weekDays(reference).map((d) => {
          const key = todayISO(d);
          const isSelected = sameDay(d, selected);
          const hasActivity = active.has(key) && key <= todayKey;
          const hasSchedule = key >= todayKey && scheduledWeekdays.includes(weekdayName(d));
          const dot = hasActivity ? "green" : hasSchedule ? "blue" : "none";
          return (
            <button
              key={key}
              type="button"
              aria-pressed={isSelected}
              aria-label={`${weekdayName(d)} ${d.getDate()}${hasActivity ? ", ada aktivitas" : hasSchedule ? ", ada jadwal" : ""}`}
              onClick={() => onSelect(d)}
              className={`flex h-[68px] flex-col items-center justify-center rounded-full transition-colors ${
                isSelected
                  ? "bg-brand-orange text-white shadow-[0_8px_18px_-8px_rgba(242,104,60,0.8)]"
                  : "bg-surface text-ink shadow-card"
              }`}
            >
              <span className={`text-[11px] ${isSelected ? "text-white/85" : "text-muted"}`}>
                {DAY_SHORT[d.getDay()]}
              </span>
              <span className="mt-0.5 text-[15px] font-semibold tabular-nums">{d.getDate()}</span>
              <span
                data-dot={dot}
                className={`mt-1 h-1.5 w-1.5 rounded-full ${
                  dot === "none"
                    ? "bg-transparent"
                    : isSelected
                      ? "bg-white"
                      : dot === "green"
                        ? "bg-brand-green"
                        : "bg-brand-blue"
                }`}
              />
            </button>
          );
        })}
      </div>
      <p className="mt-2 flex items-center justify-center gap-3 text-[11px] text-muted">
        <span className="inline-flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-brand-green" /> Ada aktivitas
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-brand-blue" /> Ada jadwal
        </span>
      </p>
    </div>
  );
}
