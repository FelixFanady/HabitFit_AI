import { createRoot, type Root } from "react-dom/client";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PlanSummaryScreen } from "./PlanSummaryScreen";
import type { AiPlan, UserProfile } from "../types/habitfit";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const profile: UserProfile = {
  displayName: "Uji",
  email: "",
  sex: "male",
  age: 22,
  heightCm: 170,
  weightKg: 72,
  targetWeightKg: 66,
  foodAllergies: ["Kacang", "Seafood", "Susu", "Telur", "Wijen"],
  medicalHistory: ["Maag"],
  dietPreference: "Bebas",
  activityLevel: "Sedang",
  wakeTime: "05:30",
  busiestTime: "Siang",
  goal: "Turunkan berat badan",
};

// Jawaban AI yang panjang dan tanpa `keywords` (mis. backend belum diperbarui).
const longPlan: AiPlan = {
  source: "ai",
  summary: "Ringkasan yang sangat panjang sekali dan bertele-tele dari Coordinator. Kalimat kedua.",
  nutrition: ["Sarapan oatmeal dengan pisang dan telur rebus sekitar 350 kkal agar lambung tidak kosong sebelum beraktivitas"],
  movement: ["Lakukan jogging ringan selama 30 menit setiap pagi sebelum sarapan dengan intensitas rendah sampai sedang"],
  habit: ["Pastikan kamu minum 8 gelas air putih sepanjang hari dan tidur sebelum pukul 22.30 setiap malam"],
  tracking: ["Timbang berat badan setiap pagi setelah bangun tidur sebelum makan dan minum apa pun"],
  questions: [],
  safetyNotes: ["Hindari makanan pedas, asam, dan berminyak karena riwayat maag serta jangan telat makan lebih dari 4 jam"],
  adjustments: [],
  keywords: {},
  weekly: [],
  meals: [],
  generatedAt: "2026-12-13T00:00:00Z",
};

let container: HTMLDivElement;
let root: Root;

const render = (plan: AiPlan | null, detail = "") =>
  act(() =>
    root.render(
      <PlanSummaryScreen
        profile={profile}
        aiPlan={plan}
        targetCalories={2000}
        targetProteinG={90}
        medicalAdjustmentNote="Disesuaikan Medical AI"
        medicalAdjustmentDetail={detail}
        onEditData={() => undefined}
        onStartJourney={() => undefined}
      />
    )
  );

/** Teks hasil AI pada baris kesimpulan (judul dan subjudul tiap agen). */
function rowTexts(): string[] {
  return Array.from(container.querySelectorAll("[data-row] p")).map((p) => p.textContent ?? "");
}

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("Kesimpulan: hasil AI berupa kata kunci singkat", () => {
  it("jawaban AI panjang tanpa keywords tetap menjadi frasa pendek", () => {
    render(longPlan, "Penjaga keamanan sistem: Target kalori 600 kkal berada di luar batas aman (1500-4500 kkal), disesuaikan menjadi 1500 kkal.");
    const texts = rowTexts().filter((t) => t.trim() !== "" && !/^(NUTRITION|MEDICAL|FITNESS|BEHAVIORAL|PROGRESS) AI$/.test(t));
    expect(texts.length).toBeGreaterThanOrEqual(8);
    for (const text of texts) {
      expect(text.length, `terlalu panjang: "${text}"`).toBeLessThanOrEqual(42);
    }
  });

  it("memakai kata kunci dari AI bila ada", () => {
    render({
      ...longPlan,
      keywords: { nutrition: "Porsi kecil sering", safety: "Hindari pedas", movement: "Jogging 30 menit", habit: "Air 8 gelas", progress: "Timbang tiap pagi" },
    });
    const text = container.textContent ?? "";
    for (const word of ["Porsi kecil sering", "Hindari pedas", "Jogging 30 menit", "Air 8 gelas", "Timbang tiap pagi"]) {
      expect(text).toContain(word);
    }
  });

  it("daftar alergi panjang diringkas", () => {
    render(longPlan);
    expect(container.textContent).toContain("Bebas kacang, seafood, susu +2");
  });

  it("tidak menampilkan kalimat panjang dari Coordinator maupun catatan keamanan", () => {
    render(longPlan);
    const text = container.textContent ?? "";
    expect(text).not.toContain("bertele-tele");
    expect(text).not.toContain("jangan telat makan lebih dari 4 jam");
  });
});
