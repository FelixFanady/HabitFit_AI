import { personalTimes } from "./schedule";
import type {
  FoodVisionResult,
  SpecialistAgentDomain,
  UserProfile,
  WeeklyRoutine,
} from "../types/habitfit";

/** Kosong = same-origin. Dev/preview Vite meneruskan /api ke backend lewat proxy. */
export const BACKEND_URL = (import.meta.env.VITE_BACKEND_URL ?? "").trim().replace(/\/$/, "");

export function computeBmi(profile: UserProfile): { value: number; category: string } {
  const meters = profile.heightCm / 100;
  if (meters <= 0) return { value: 0, category: "-" };
  const value = profile.weightKg / (meters * meters);
  let category = "Normal";
  if (value < 18.5) category = "Kurang";
  else if (value >= 30.0) category = "Obesitas";
  else if (value >= 25.0) category = "Kelebihan";
  return { value, category };
}

export function buildBackendPayload(profile: UserProfile, consent: boolean) {
  // Nama dan email sengaja tidak dikirim ke backend/LLM (minimisasi data).
  return {
    profile: {
      age: profile.age,
      sex: profile.sex,
      height_cm: profile.heightCm,
      weight_kg: profile.weightKg,
      target_weight_kg: profile.targetWeightKg,
      goal: profile.goal,
      activity_level: profile.activityLevel.toLowerCase(),
      dietary_preferences: [profile.dietPreference.toLowerCase()],
      food_allergies: profile.foodAllergies.map((a) => a.toLowerCase()),
      medical_history: profile.medicalHistory.map((m) => m.toLowerCase()),
      country: "Indonesia",
    },
    daily_context: {
      // Jam latihan yang sama dengan agenda di aplikasi, agar AI dan jadwal tidak bertentangan.
      preferred_workout_time: personalTimes(profile).workout.replace(".", ":"),
      available_minutes: 30,
      sleep_last_night: { wake_time: profile.wakeTime },
      busiest_time: profile.busiestTime.toLowerCase(),
    },
    privacy: { health_data_consent: consent },
  };
}

export type ApiErrorKind =
  | "timeout"
  | "network"
  | "unauthorized"
  | "forbidden"
  | "rate_limited"
  | "too_large"
  | "unavailable"
  | "invalid";

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; kind: ApiErrorKind; status?: number };

export function kindFromStatus(status: number): ApiErrorKind {
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  if (status === 413) return "too_large";
  if (status === 429) return "rate_limited";
  if (status === 400 || status === 415 || status === 422) return "invalid";
  return "unavailable";
}

/** Pesan untuk pengguna. Menyebut penyebab sebenarnya, bukan selalu "API key belum diisi". */
export function describeApiError(kind: ApiErrorKind): string {
  switch (kind) {
    case "timeout":
      return "Server AI terlalu lama menjawab";
    case "network":
      return "Server tidak terjangkau (periksa koneksi atau backend)";
    case "unauthorized":
      return "Sesi berakhir. Masuk lagi";
    case "forbidden":
      return "Izin pengolahan data kesehatan belum diberikan";
    case "rate_limited":
      return "Terlalu banyak permintaan, coba lagi sebentar lagi";
    case "too_large":
      return "Ukuran foto terlalu besar";
    case "invalid":
      return "Data yang dikirim ditolak server";
    default:
      return "Layanan AI sedang tidak tersedia";
  }
}

async function postJson<T>(
  path: string,
  body: unknown,
  opts: { token?: string | null; timeoutMs: number }
): Promise<ApiResult<T>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs);
  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
    const res = await fetch(`${BACKEND_URL}${path}`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) return { ok: false, kind: kindFromStatus(res.status), status: res.status };
    return { ok: true, data: (await res.json()) as T };
  } catch (error) {
    const aborted = error instanceof DOMException && error.name === "AbortError";
    return { ok: false, kind: aborted ? "timeout" : "network" };
  } finally {
    clearTimeout(timer);
  }
}

// Backend menjalankan Medical AI, empat agen, lalu sintesis secara berurutan, jadi beri waktu cukup.
const CONSULT_TIMEOUT_MS = 100_000;
const AGENT_STEP_TIMEOUT_MS = 35_000;
const VISION_TIMEOUT_MS = 60_000;

export interface SingleAgentResult {
  agent: string;
  domain: SpecialistAgentDomain;
  tag: string;
  summary: string;
  auditable_rationale: string;
  status: string;
  provider_used?: string;
  model_used?: string;
  fallback_triggered?: boolean;
  latency_ms?: number;
}

export function runMultiAgentConsultation(
  profile: UserProfile,
  opts: { token?: string | null; consent: boolean }
): Promise<ApiResult<Record<string, unknown>>> {
  return postJson("/api/v1/ai/consult", buildBackendPayload(profile, opts.consent), {
    token: opts.token,
    timeoutMs: CONSULT_TIMEOUT_MS,
  });
}

export function runSingleAgentConsultation(
  agent: SpecialistAgentDomain,
  profile: UserProfile,
  opts: { token?: string | null; consent: boolean; medicalSafetyBoundary?: string }
): Promise<ApiResult<SingleAgentResult>> {
  const payload = buildBackendPayload(profile, opts.consent);
  if (opts.medicalSafetyBoundary) {
    (payload.daily_context as Record<string, unknown>).medical_safety_boundary =
      opts.medicalSafetyBoundary;
  }
  return postJson(
    "/api/v1/ai/consult/agent",
    { agent, ...payload },
    { token: opts.token, timeoutMs: AGENT_STEP_TIMEOUT_MS }
  );
}

export function synthesizeConsultation(
  profile: UserProfile,
  specialistResults: SingleAgentResult[],
  opts: { token?: string | null; consent: boolean }
): Promise<ApiResult<Record<string, unknown>>> {
  const payload = buildBackendPayload(profile, opts.consent);
  return postJson(
    "/api/v1/ai/consult/synthesize",
    { ...payload, specialist_results: specialistResults },
    { token: opts.token, timeoutMs: AGENT_STEP_TIMEOUT_MS }
  );
}

const COACH_TIMEOUT_MS = 60_000;

/** Sesi latihan terpandu dari Fitness AI untuk satu jadwal mingguan. */
export function generateWorkout(params: {
  profile: UserProfile;
  routine: WeeklyRoutine;
  token?: string | null;
  consent: boolean;
}): Promise<ApiResult<Record<string, unknown>>> {
  const payload = buildBackendPayload(params.profile, params.consent);
  return postJson(
    "/api/v1/ai/workout",
    {
      profile: payload.profile,
      privacy: payload.privacy,
      routine: {
        title: params.routine.title,
        duration_minutes: params.routine.durationMinutes,
        type: params.routine.icon,
      },
    },
    { token: params.token, timeoutMs: COACH_TIMEOUT_MS }
  );
}

/** Menu harian dari Nutrition AI. `avoid` berisi menu kemarin agar menunya bervariasi. */
export function generateDailyMeals(params: {
  profile: UserProfile;
  date: string;
  targetCalories: number;
  targetProteinG: number;
  avoid: string[];
  token?: string | null;
  consent: boolean;
}): Promise<ApiResult<Record<string, unknown>>> {
  const payload = buildBackendPayload(params.profile, params.consent);
  return postJson(
    "/api/v1/ai/daily-meals",
    {
      profile: payload.profile,
      privacy: payload.privacy,
      date: params.date,
      targets: { calories_kcal: params.targetCalories, protein_g: params.targetProteinG },
      avoid: params.avoid.slice(0, 10),
    },
    { token: params.token, timeoutMs: COACH_TIMEOUT_MS }
  );
}

/** Evaluasi mingguan dari Progress AI untuk 7 hari terakhir. */
export function generateWeeklyReview(params: {
  profile: UserProfile;
  days: { date: string; kcal: number | null; protein: number | null; weight: number | null; active: boolean }[];
  targetCalories: number;
  targetProteinG: number;
  token?: string | null;
  consent: boolean;
}): Promise<ApiResult<Record<string, unknown>>> {
  const payload = buildBackendPayload(params.profile, params.consent);
  return postJson(
    "/api/v1/ai/weekly-review",
    {
      profile: payload.profile,
      privacy: payload.privacy,
      days: params.days,
      targets: { calories_kcal: params.targetCalories, protein_g: params.targetProteinG },
    },
    { token: params.token, timeoutMs: COACH_TIMEOUT_MS }
  );
}

/** Siapkan Menu: saran masakan dari foto isi dapur dan/atau bahan yang diketik. */
export function generatePantryMeals(params: {
  profile: UserProfile;
  ingredients: string[];
  targetCalories: number;
  targetProteinG: number;
  imageBase64?: string;
  mimeType?: string;
  token?: string | null;
  consent: boolean;
}): Promise<ApiResult<Record<string, unknown>>> {
  const payload = buildBackendPayload(params.profile, params.consent);
  return postJson(
    "/api/v1/ai/pantry-meals",
    {
      profile: payload.profile,
      privacy: payload.privacy,
      ingredients: params.ingredients.slice(0, 30),
      targets: { calories_kcal: params.targetCalories, protein_g: params.targetProteinG },
      image_base64: params.imageBase64,
      mime_type: params.mimeType ?? "image/jpeg",
    },
    { token: params.token, timeoutMs: params.imageBase64 ? VISION_TIMEOUT_MS : COACH_TIMEOUT_MS }
  );
}

export function analyzeFoodPhotoBase64(params: {
  imageBase64: string;
  mimeType: string;
  profile: UserProfile;
  token?: string | null;
  consent: boolean;
}): Promise<ApiResult<FoodVisionResult>> {
  const payload = buildBackendPayload(params.profile, params.consent);
  return postJson(
    "/api/v1/ai/food-vision-base64",
    {
      image_base64: params.imageBase64,
      mime_type: params.mimeType,
      profile: payload.profile,
      privacy: payload.privacy,
    },
    { token: params.token, timeoutMs: VISION_TIMEOUT_MS }
  );
}

export interface RagChatResponse {
  reply: string;
  blocked: boolean;
  retrieved_sources: string[];
  provider_used?: string;
  model_used?: string;
  latency_ms?: number;
}

export function sendRagChat(params: {
  message: string;
  clientId?: string;
  history: { role: "user" | "assistant"; content: string }[];
  profile: UserProfile;
  userContext: Record<string, unknown>;
  token?: string | null;
  consent: boolean;
}): Promise<ApiResult<RagChatResponse>> {
  const payload = buildBackendPayload(params.profile, params.consent);
  return postJson(
    "/api/v1/ai/chat",
    {
      message: params.message,
      client_id: params.clientId,
      history: params.history.slice(-6),
      profile: payload.profile,
      privacy: payload.privacy,
      user_context: params.userContext,
    },
    { token: params.token, timeoutMs: COACH_TIMEOUT_MS }
  );
}
