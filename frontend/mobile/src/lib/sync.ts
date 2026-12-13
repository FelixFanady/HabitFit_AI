import { supabase } from "./supabase";
import type {
  AgendaItem,
  AgentDomain,
  MealLog,
  UserProfile,
  WeightEntry,
} from "../types/habitfit";
import { dateLabel } from "./health";

/**
 * Sinkronisasi best-effort ke Supabase. Aplikasi bersifat local-first: kegagalan jaringan atau RLS
 * tidak pernah memblokir UI, hanya dicatat di console.
 */

function warn(action: string, error: unknown) {
  console.warn(`[sync] ${action} gagal`, error);
}

const AGENT_SOURCES: AgentDomain[] = [
  "coordinator",
  "nutrition",
  "medical",
  "fitness",
  "behavioral",
  "progress",
];

export async function getSession(): Promise<{ userId: string; accessToken: string } | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  const session = data.session;
  return session ? { userId: session.user.id, accessToken: session.access_token } : null;
}

export async function pushProfile(userId: string, profile: UserProfile, consent: boolean) {
  if (!supabase) return;
  const { error } = await supabase
    .from("profiles")
    .update({
      display_name: profile.displayName,
      sex: profile.sex,
      age: profile.age,
      height_cm: profile.heightCm,
      weight_kg: profile.weightKg,
      target_weight_kg: profile.targetWeightKg,
      goal: profile.goal,
      activity_level: profile.activityLevel.toLowerCase(),
      diet_preference: profile.dietPreference.toLowerCase(),
      wake_time: profile.wakeTime,
      busiest_time: profile.busiestTime.toLowerCase(),
      food_allergies: profile.foodAllergies,
      medical_history: profile.medicalHistory,
      health_data_consent: consent,
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId);
  if (error) warn("profil", error);
}

type Row = Record<string, unknown>;

function capitalize(value: unknown, allowed: string[], fallback: string): string {
  const text = typeof value === "string" ? value.toLowerCase() : "";
  return allowed.find((a) => a.toLowerCase() === text) ?? fallback;
}

export function mapRemoteProfile(row: Row, current: UserProfile): { profile: UserProfile; consent: boolean } | null {
  // Profil yang dibuat trigger signup belum berisi data onboarding (age null).
  if (row.age == null || row.height_cm == null || row.weight_kg == null) return null;
  const goals = ["Turunkan berat badan", "Bentuk otot", "Tetap bugar"];
  const profile: UserProfile = {
    ...current,
    displayName: typeof row.display_name === "string" ? row.display_name : current.displayName,
    sex: row.sex === "female" ? "female" : "male",
    age: Number(row.age),
    heightCm: Number(row.height_cm),
    weightKg: Number(row.weight_kg),
    targetWeightKg: row.target_weight_kg != null ? Number(row.target_weight_kg) : current.targetWeightKg,
    goal: (goals.includes(String(row.goal)) ? row.goal : current.goal) as UserProfile["goal"],
    activityLevel: capitalize(row.activity_level, ["Rendah", "Sedang", "Tinggi"], "Sedang") as UserProfile["activityLevel"],
    dietPreference: capitalize(row.diet_preference, ["Bebas", "Vegetarian"], "Bebas") as UserProfile["dietPreference"],
    busiestTime: capitalize(row.busiest_time, ["Pagi", "Siang", "Sore", "Malam"], "Siang") as UserProfile["busiestTime"],
    wakeTime: typeof row.wake_time === "string" ? row.wake_time : current.wakeTime,
    foodAllergies: Array.isArray(row.food_allergies) ? (row.food_allergies as string[]) : [],
    medicalHistory: Array.isArray(row.medical_history) ? (row.medical_history as string[]) : [],
  };
  return { profile, consent: row.health_data_consent !== false };
}

export async function upsertMeal(userId: string, meal: MealLog) {
  if (!supabase) return;
  const { error } = await supabase.from("nutrition_logs").upsert({
    id: meal.id,
    user_id: userId,
    logged_date: meal.loggedDate,
    food_name: meal.name,
    calories_kcal: Math.round(meal.caloriesKcal),
    protein_g: meal.proteinG,
    medical_safety_status: meal.safetyStatus,
  });
  if (error) warn("catatan makan", error);
}

export async function deleteMeal(userId: string, id: string) {
  if (!supabase) return;
  const { error } = await supabase.from("nutrition_logs").delete().eq("id", id).eq("user_id", userId);
  if (error) warn("hapus makan", error);
}

export async function upsertWeight(userId: string, entry: WeightEntry) {
  if (!supabase) return;
  const { error } = await supabase.from("weight_logs").upsert({
    id: entry.id,
    user_id: userId,
    recorded_date: entry.isoDate,
    weight_kg: entry.weightKg,
    delta_kg: entry.deltaKg,
  });
  if (error) warn("berat badan", error);
}

export async function replaceAgendas(userId: string, dateISO: string, agendas: AgendaItem[]) {
  if (!supabase) return;
  const { error: delError } = await supabase
    .from("daily_agendas")
    .delete()
    .eq("user_id", userId)
    .eq("agenda_date", dateISO);
  if (delError) return warn("hapus agenda", delError);
  if (agendas.length === 0) return;
  const { error } = await supabase.from("daily_agendas").insert(
    agendas.map((a) => ({
      id: a.id,
      user_id: userId,
      agenda_date: dateISO,
      time_label: a.timeLabel,
      title: a.title,
      subtitle: a.subtitle,
      agent_source: a.agent,
      is_completed: a.isCompleted,
    }))
  );
  if (error) warn("simpan agenda", error);
}

export async function setAgendaCompleted(userId: string, id: string, completed: boolean) {
  if (!supabase) return;
  const { error } = await supabase
    .from("daily_agendas")
    .update({ is_completed: completed })
    .eq("id", id)
    .eq("user_id", userId);
  if (error) warn("status agenda", error);
}

export interface RemoteSnapshot {
  profile: { profile: UserProfile; consent: boolean } | null;
  meals: MealLog[];
  weights: WeightEntry[];
  agendas: AgendaItem[];
}

export async function pullSnapshot(
  userId: string,
  todayISO: string,
  currentProfile: UserProfile
): Promise<RemoteSnapshot | null> {
  if (!supabase) return null;
  try {
    const [profileRes, mealsRes, weightsRes, agendasRes] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
      supabase.from("nutrition_logs").select("*").eq("user_id", userId).eq("logged_date", todayISO),
      supabase
        .from("weight_logs")
        .select("*")
        .eq("user_id", userId)
        .order("recorded_date", { ascending: true })
        .limit(120),
      supabase.from("daily_agendas").select("*").eq("user_id", userId).eq("agenda_date", todayISO),
    ]);
    if (profileRes.error || mealsRes.error || weightsRes.error || agendasRes.error) {
      warn("tarik data", profileRes.error || mealsRes.error || weightsRes.error || agendasRes.error);
      return null;
    }
    const meals: MealLog[] = (mealsRes.data ?? []).map((r: Row) => ({
      id: String(r.id),
      name: String(r.food_name),
      caloriesKcal: Number(r.calories_kcal) || 0,
      proteinG: Number(r.protein_g) || 0,
      safetyStatus: (["safe", "caution", "veto"].includes(String(r.medical_safety_status))
        ? r.medical_safety_status
        : "safe") as MealLog["safetyStatus"],
      loggedDate: String(r.logged_date),
    }));
    const weights: WeightEntry[] = (weightsRes.data ?? []).map((r: Row) => {
      const iso = String(r.recorded_date);
      const [y, m, d] = iso.split("-").map(Number);
      return {
        id: String(r.id),
        isoDate: iso,
        dateLabel: dateLabel(new Date(y, m - 1, d)),
        weightKg: Number(r.weight_kg),
        deltaKg: Number(r.delta_kg) || 0,
      };
    });
    const agendas: AgendaItem[] = (agendasRes.data ?? []).map((r: Row) => ({
      id: String(r.id),
      timeLabel: String(r.time_label),
      title: String(r.title),
      subtitle: String(r.subtitle ?? ""),
      agent: (AGENT_SOURCES.includes(r.agent_source as AgentDomain) ? r.agent_source : "coordinator") as AgentDomain,
      isCompleted: Boolean(r.is_completed),
      source: "plan",
    }));
    return {
      profile: profileRes.data ? mapRemoteProfile(profileRes.data as Row, currentProfile) : null,
      meals,
      weights,
      agendas,
    };
  } catch (error) {
    warn("tarik data", error);
    return null;
  }
}

/** Hapus seluruh data milik pengguna di server (hak penghapusan data). */
export async function deleteAllRemote(userId: string): Promise<boolean> {
  if (!supabase) return true;
  const tables = ["nutrition_logs", "weight_logs", "daily_agendas", "weekly_routines", "agent_deliberations"];
  const results = await Promise.all(tables.map((t) => supabase!.from(t).delete().eq("user_id", userId)));
  const failed = results.find((r) => r.error);
  if (failed?.error) warn("hapus data server", failed.error);
  return !failed;
}
