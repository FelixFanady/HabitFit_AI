import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const BACKEND_URL =
  process.env.BACKEND_URL || process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8000";

// Uji konsultasi memakai profil sintetis yang dibuat di server ini, bukan input dari browser.
const SYNTHETIC_REQUEST = {
  profile: {
    age: 22,
    sex: "male",
    height_cm: 170,
    weight_kg: 72,
    target_weight_kg: 66,
    goal: "turunkan berat badan",
    activity_level: "sedang",
    food_allergies: ["kacang", "seafood"],
    medical_history: ["maag"],
    country: "Indonesia",
  },
  daily_context: { available_minutes: 30, preferred_workout_time: "06:00" },
  privacy: { health_data_consent: true },
};

export async function POST() {
  const secret = process.env.ADMIN_SECRET;
  if (!secret) {
    return NextResponse.json({ detail: "ADMIN_SECRET belum diset di .env.local." }, { status: 503 });
  }
  try {
    const res = await fetch(`${BACKEND_URL}/api/v1/ai/consult`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Admin-Secret": secret },
      body: JSON.stringify(SYNTHETIC_REQUEST),
      cache: "no-store",
    });
    const body = await res.json().catch(() => ({ detail: res.statusText }));
    return NextResponse.json(body, { status: res.status });
  } catch {
    return NextResponse.json({ detail: "Backend tidak terjangkau." }, { status: 502 });
  }
}
