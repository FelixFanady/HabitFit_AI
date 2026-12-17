import { newId } from "./health";
import type {
  DailyIntake,
  MealSuggestion,
  MealType,
  WeeklyRoutine,
  WorkoutExercise,
  WorkoutPlan,
} from "../types/habitfit";

const MEAL_TYPES: MealType[] = ["Sarapan", "Makan siang", "Makan malam", "Camilan"];
const INTENSITIES: WorkoutPlan["intensity"][] = ["Ringan", "Sedang", "Berat"];

/**
 * Tautan pencarian YouTube. AI tidak bisa dipercaya memberi ID video yang benar-benar ada,
 * jadi aplikasi membuka hasil pencarian dari kata kunci yang diusulkan AI.
 */
export function youtubeSearchUrl(query: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(query.trim())}`;
}

/** Kunci cache sesi latihan: sama selama judul, hari, dan durasinya sama. */
export function workoutKey(routine: WeeklyRoutine): string {
  return `${routine.dayOfWeek}|${routine.title}|${routine.durationMinutes}`.toLowerCase();
}

function num(value: unknown, fallback: number, lo: number, hi: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(hi, Math.max(lo, Math.round(n)));
}

function text(value: unknown): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}

/** Petakan respons /ai/workout. Null bila tidak ada gerakan yang bisa dipakai. */
export function parseWorkout(raw: Record<string, unknown>, routine: WeeklyRoutine): WorkoutPlan | null {
  const list = Array.isArray(raw.exercises) ? raw.exercises : [];
  const exercises: WorkoutExercise[] = [];
  for (const entry of list) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as Record<string, unknown>;
    const name = text(item.name);
    if (!name) continue;
    exercises.push({
      name,
      sets: num(item.sets, 1, 1, 5),
      workSeconds: num(item.work_seconds, 40, 10, 600),
      restSeconds: num(item.rest_seconds, 20, 0, 180),
      reps: text(item.reps) || undefined,
      tip: text(item.tip),
      youtubeQuery: text(item.youtube_query) || `cara ${name} yang benar`,
    });
  }
  if (exercises.length === 0) return null;
  const intensity = text(raw.intensity) as WorkoutPlan["intensity"];
  return {
    title: text(raw.title) || routine.title,
    durationMinutes: num(raw.duration_minutes, routine.durationMinutes, 5, 120),
    intensity: INTENSITIES.includes(intensity) ? intensity : "Sedang",
    safetyNote: text(raw.safety_note),
    exercises: exercises.slice(0, 8),
    generatedAt: new Date().toISOString(),
  };
}

/** Petakan respons /ai/daily-meals. */
export function parseDailyMeals(raw: Record<string, unknown>): MealSuggestion[] {
  const list = Array.isArray(raw.meals) ? raw.meals : [];
  const meals: MealSuggestion[] = [];
  for (const entry of list) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as Record<string, unknown>;
    const name = text(item.name);
    const kcal = Number(item.calories_kcal);
    if (!name || !Number.isFinite(kcal) || kcal <= 0) continue;
    const protein = Number(item.protein_g);
    const mealType = text(item.meal_type) as MealType;
    meals.push({
      id: newId(),
      name,
      caloriesKcal: Math.round(kcal),
      proteinG: Number.isFinite(protein) && protein > 0 ? Math.round(protein * 10) / 10 : 0,
      mealType: MEAL_TYPES.includes(mealType) ? mealType : undefined,
      youtubeQuery: text(item.youtube_query) || `resep ${name}`,
    });
  }
  return meals.slice(0, 5);
}

export interface TimerStep {
  kind: "work" | "rest";
  exerciseIndex: number;
  /** Set ke berapa (mulai 1). */
  set: number;
  seconds: number;
}

/** Urutan timer: setiap set berisi gerak lalu istirahat. Istirahat setelah set terakhir dihapus. */
export function buildTimerSteps(plan: WorkoutPlan): TimerStep[] {
  const steps: TimerStep[] = [];
  plan.exercises.forEach((exercise, exerciseIndex) => {
    for (let set = 1; set <= exercise.sets; set += 1) {
      steps.push({ kind: "work", exerciseIndex, set, seconds: exercise.workSeconds });
      if (exercise.restSeconds > 0) {
        steps.push({ kind: "rest", exerciseIndex, set, seconds: exercise.restSeconds });
      }
    }
  });
  while (steps.length > 0 && steps[steps.length - 1].kind === "rest") steps.pop();
  return steps;
}

export function totalSeconds(steps: TimerStep[]): number {
  return steps.reduce((sum, step) => sum + step.seconds, 0);
}

/** 75 -> "1:15" */
export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Simpan total asupan hari ini dan buang data yang lebih tua dari `keepDays` hari. */
export function recordIntake(
  history: Record<string, DailyIntake>,
  iso: string,
  intake: DailyIntake,
  keepDays = 60
): Record<string, DailyIntake> {
  const current = history[iso];
  if (current && current.kcal === intake.kcal && current.protein === intake.protein) return history;
  const next = { ...history, [iso]: intake };
  const dates = Object.keys(next).sort();
  for (const date of dates.slice(0, Math.max(0, dates.length - keepDays))) delete next[date];
  return next;
}
