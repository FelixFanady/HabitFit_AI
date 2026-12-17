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

const DAY_MINUTES = 24 * 60;
const SLEEP_HOURS = 8;

function clockMinutes(time: string): number | null {
  const match = /^(\d{1,2})[.:](\d{2})$/.exec(time.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  return h < 24 && m < 60 ? h * 60 + m : null;
}

function clockLabel(minutes: number): string {
  const value = ((Math.round(minutes / 5) * 5) % DAY_MINUTES + DAY_MINUTES) % DAY_MINUTES;
  return `${String(Math.floor(value / 60)).padStart(2, "0")}.${String(value % 60).padStart(2, "0")}`;
}

const clamp = (value: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, value));

export interface DayTimes {
  breakfast: string;
  lunch: string;
  dinner: string;
  /** Latihan utama, di luar waktu tersibuk. */
  workout: string;
  /** Jalan ringan setelah makan malam. */
  walk: string;
  /** Tiga slot kebiasaan menjelang tidur. */
  habits: [string, string, string];
  bedtime: string;
}

/**
 * Jam harian yang dipersonalisasi dari jam bangun dan waktu tersibuk pengguna.
 * Tidur dihitung mundur 8 jam dari jam bangun, sarapan 45 menit setelah bangun, dan latihan
 * ditaruh di luar waktu tersibuk (pagi setelah bangun, atau sore bila pagi adalah waktu tersibuk).
 */
export function personalTimes(profile: Pick<UserProfile, "wakeTime" | "busiestTime">): DayTimes {
  const wake = clockMinutes(profile.wakeTime) ?? 6 * 60;
  const bedtime = wake - SLEEP_HOURS * 60;
  const busy = profile.busiestTime;
  const dinner = busy === "Sore" ? 19 * 60 : 18 * 60 + 30;
  return {
    breakfast: clockLabel(clamp(wake + 45, 5 * 60, 10 * 60)),
    lunch: clockLabel(busy === "Siang" ? 11 * 60 + 45 : 12 * 60 + 30),
    dinner: clockLabel(dinner),
    workout: clockLabel(busy === "Pagi" ? 17 * 60 : clamp(wake + 30, 4 * 60 + 30, 10 * 60)),
    walk: clockLabel(dinner + 45),
    habits: [clockLabel(bedtime - 60), clockLabel(bedtime - 30), clockLabel(bedtime - 120)],
    bedtime: clockLabel(bedtime),
  };
}

/**
 * Jadwal mingguan berbasis aturan untuk mode simulasi. Jumlah sesi mengikuti tingkat aktivitas
 * dan jam mengikuti jam bangun dan waktu tersibuk pengguna. Selalu ditampilkan dengan label simulasi.
 */
export function buildLocalWeekly(profile: UserProfile): WeeklyRoutine[] {
  const sessions = profile.activityLevel === "Tinggi" ? 4 : profile.activityLevel === "Rendah" ? 2 : 3;
  const days = ["Senin", "Rabu", "Jumat", "Sabtu"].slice(0, sessions);
  const time = personalTimes(profile).workout;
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
