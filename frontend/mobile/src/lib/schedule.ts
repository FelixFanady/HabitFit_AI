import type { AiPlan, UserProfile, WeeklyRoutine } from "../types/habitfit";

export const DAY_NAMES = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"] as const;

/** Nama hari (Senin..Minggu) untuk sebuah tanggal. */
export function weekdayName(date: Date): string {
  return DAY_NAMES[(date.getDay() + 6) % 7];
}

const ICONS: WeeklyRoutine["icon"][] = ["run", "bike", "strength"];

function toLabel(time: string): string {
  return time.replace(":", ".");
}

/** Petakan `weekly_schedule` dari backend (sudah dinormalkan) menjadi daftar latihan mingguan. */
export function parseWeekly(raw: unknown): WeeklyRoutine[] {
  if (!Array.isArray(raw)) return [];
  const result: WeeklyRoutine[] = [];
  raw.forEach((entry, index) => {
    if (!entry || typeof entry !== "object") return;
    const item = entry as Record<string, unknown>;
    const day = typeof item.day === "string" ? item.day : "";
    const title = typeof item.title === "string" ? item.title.trim() : "";
    const time = typeof item.time === "string" && /^\d{2}:\d{2}$/.test(item.time) ? item.time : "";
    if (!(DAY_NAMES as readonly string[]).includes(day) || !title || !time) return;
    const minutes = Number(item.duration_minutes);
    const icon = ICONS.includes(item.type as WeeklyRoutine["icon"]) ? (item.type as WeeklyRoutine["icon"]) : "run";
    result.push({
      id: `weekly-${index}-${day}`,
      title,
      dayOfWeek: day,
      timeLabel: toLabel(time),
      durationMinutes: Number.isFinite(minutes) && minutes > 0 ? Math.round(minutes) : 30,
      icon,
    });
  });
  return result.sort(
    (a, b) => DAY_NAMES.indexOf(a.dayOfWeek as (typeof DAY_NAMES)[number]) - DAY_NAMES.indexOf(b.dayOfWeek as (typeof DAY_NAMES)[number])
  );
}

/**
 * Jadwal mingguan berbasis aturan untuk mode simulasi. Jumlah sesi mengikuti tingkat aktivitas
 * dan jam mengikuti waktu tersibuk pengguna. Selalu ditampilkan dengan label simulasi.
 */
export function buildLocalWeekly(profile: UserProfile): WeeklyRoutine[] {
  const sessions = profile.activityLevel === "Tinggi" ? 4 : profile.activityLevel === "Rendah" ? 2 : 3;
  const days = ["Senin", "Rabu", "Jumat", "Sabtu"].slice(0, sessions);
  const time = profile.busiestTime === "Siang" ? "06.00" : "17.00";
  const templates: Pick<WeeklyRoutine, "title" | "durationMinutes" | "icon">[] = [
    { title: "Jalan cepat", durationMinutes: 30, icon: "run" },
    { title: "Latihan beban ringan", durationMinutes: 30, icon: "strength" },
    { title: "Bersepeda santai", durationMinutes: 40, icon: "bike" },
    { title: "Jogging ringan", durationMinutes: 30, icon: "run" },
  ];
  return days.map((day, i) => ({
    id: `local-${day}`,
    dayOfWeek: day,
    timeLabel: time,
    ...templates[i],
  }));
}

/** Lengkapi rencana lama di penyimpanan yang belum punya field baru. */
export function ensurePlanDefaults(plan: Partial<AiPlan> | null | undefined): AiPlan | null {
  if (!plan) return null;
  return {
    source: plan.source === "ai" ? "ai" : "local",
    sourceNote: plan.sourceNote,
    summary: plan.summary ?? "",
    nutrition: plan.nutrition ?? [],
    movement: plan.movement ?? [],
    habit: plan.habit ?? [],
    tracking: plan.tracking ?? [],
    questions: plan.questions ?? [],
    safetyNotes: plan.safetyNotes ?? [],
    adjustments: plan.adjustments ?? [],
    keywords: plan.keywords ?? {},
    weekly: plan.weekly ?? [],
    meals: plan.meals ?? [],
    generatedAt: plan.generatedAt ?? new Date().toISOString(),
  };
}
