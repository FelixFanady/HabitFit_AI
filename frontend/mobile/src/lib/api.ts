import type { FoodVisionResult, UserProfile } from "../types/habitfit";

export const BACKEND_URL = (
  import.meta.env.VITE_BACKEND_URL || "http://localhost:8000"
).replace(/\/$/, "");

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

export function buildBackendPayload(profile: UserProfile, userId?: string) {
  return {
    user_id: userId,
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
      preferred_workout_time: profile.busiestTime === "Siang" ? "06:00" : "17:00",
      available_minutes: 30,
      sleep_last_night: { wake_time: profile.wakeTime },
      busiest_time: profile.busiestTime.toLowerCase(),
    },
    privacy: { health_data_consent: true },
  };
}

export async function runMultiAgentConsultation(
  profile: UserProfile,
  userId?: string
): Promise<Record<string, unknown> | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 55000);
  try {
    const res = await fetch(`${BACKEND_URL}/api/v1/ai/consult`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buildBackendPayload(profile, userId)),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function analyzeFoodPhotoBase64(params: {
  imageBase64: string;
  mimeType: string;
  profile: UserProfile;
  userId?: string;
}): Promise<FoodVisionResult | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45000);
  try {
    const res = await fetch(`${BACKEND_URL}/api/v1/ai/food-vision-base64`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        user_id: params.userId,
        image_base64: params.imageBase64,
        mime_type: params.mimeType,
        profile: buildBackendPayload(params.profile).profile,
      }),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as FoodVisionResult;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
