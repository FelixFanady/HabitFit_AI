import { todayISO } from "./health";
import type { DailyIntake, WeeklyReview, WeightEntry } from "../types/habitfit";

const SHORT_DAYS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

export interface WeekDay {
  iso: string;
  /** "Sen", "Sel", ... */
  weekday: string;
  day: number;
  kcal: number | null;
  protein: number | null;
  weight: number | null;
  active: boolean;
}

export interface WeekStats {
  /** Rata-rata hanya dari hari yang punya catatan makan. */
  avgKcal: number | null;
  avgProtein: number | null;
  loggedDays: number;
  activeDays: number;
  /** Selisih berat catatan pertama dan terakhir dalam 7 hari (null bila kurang dari 2 catatan). */
  weightChange: number | null;
  /** Hari dengan asupan 90-110% target. */
  onTargetDays: number;
}

/** Tujuh hari terakhir, berakhir hari ini (urut dari yang paling lama). */
export function buildWeekDays(
  dailyIntake: Record<string, DailyIntake>,
  weightHistory: WeightEntry[],
  activityDates: string[],
  today: Date = new Date()
): WeekDay[] {
  const active = new Set(activityDates);
  const weights = new Map(weightHistory.map((w) => [w.isoDate, w.weightKg]));
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (6 - i));
    const iso = todayISO(date);
    const intake = dailyIntake[iso];
    const hasIntake = Boolean(intake && intake.kcal > 0);
    return {
      iso,
      weekday: SHORT_DAYS[date.getDay()],
      day: date.getDate(),
      kcal: hasIntake ? intake.kcal : null,
      protein: hasIntake ? intake.protein : null,
      weight: weights.get(iso) ?? null,
      active: active.has(iso),
    };
  });
}

/** Asupan 90-110% dari target dianggap sesuai target. */
export function isOnTarget(kcal: number, targetKcal: number): boolean {
  return kcal >= targetKcal * 0.9 && kcal <= targetKcal * 1.1;
}

export function weekStats(days: WeekDay[], targetKcal: number): WeekStats {
  const logged = days.filter((d) => d.kcal !== null);
  const weights = days.filter((d) => d.weight !== null);
  const avg = (values: number[]) =>
    values.length > 0 ? Math.round(values.reduce((s, v) => s + v, 0) / values.length) : null;
  return {
    avgKcal: avg(logged.map((d) => d.kcal as number)),
    avgProtein: avg(logged.map((d) => d.protein ?? 0)),
    loggedDays: logged.length,
    activeDays: days.filter((d) => d.active).length,
    weightChange:
      weights.length >= 2
        ? Math.round(((weights[weights.length - 1].weight as number) - (weights[0].weight as number)) * 10) / 10
        : null,
    onTargetDays: targetKcal > 0 ? logged.filter((d) => isOnTarget(d.kcal as number, targetKcal)).length : 0,
  };
}

/** Evaluasi mingguan cadangan bila Progress AI tidak bisa dipakai. Selalu diberi label lokal. */
export function localWeeklyReview(stats: WeekStats, targetKcal: number, date: string): WeeklyReview {
  const highlights: string[] = [];
  let summary: string;
  if (stats.loggedDays === 0) {
    summary = "Belum ada catatan makan minggu ini, jadi evaluasi belum bisa dibuat.";
  } else {
    const pct = targetKcal > 0 && stats.avgKcal !== null ? Math.round((stats.avgKcal / targetKcal) * 100) : null;
    summary = `Rata-rata asupanmu ${stats.avgKcal?.toLocaleString("id-ID")} kkal per hari${
      pct !== null ? `, sekitar ${pct}% dari target` : ""
    }.`;
    highlights.push(`${stats.loggedDays}/7 hari tercatat`);
    if (stats.onTargetDays > 0) highlights.push(`${stats.onTargetDays} hari sesuai target`);
  }
  if (stats.activeDays > 0) highlights.push(`Aktif ${stats.activeDays} hari`);
  if (stats.weightChange !== null) {
    const change = Math.abs(stats.weightChange).toFixed(1).replace(".", ",");
    highlights.push(stats.weightChange === 0 ? "Berat stabil" : `Berat ${stats.weightChange < 0 ? "turun" : "naik"} ${change} kg`);
  }
  const focus =
    stats.loggedDays < 5
      ? "Catat makan setiap hari agar evaluasi lebih akurat."
      : stats.activeDays < 3
        ? "Tambah satu hari aktif lagi minggu depan."
        : "Pertahankan ritme ini minggu depan.";
  return { date, summary, highlights: highlights.slice(0, 3), focus, source: "local" };
}
