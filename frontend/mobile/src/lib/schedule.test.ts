import { describe, expect, it } from "vitest";
import { buildLocalWeekly, ensurePlanDefaults, parseWeekly, weekdayName } from "./schedule";
import { parseAiPlan } from "./health";
import type { UserProfile } from "../types/habitfit";

const profile: UserProfile = {
  displayName: "Uji",
  email: "",
  sex: "male",
  age: 22,
  heightCm: 170,
  weightKg: 72,
  targetWeightKg: 66,
  foodAllergies: [],
  medicalHistory: [],
  dietPreference: "Bebas",
  activityLevel: "Sedang",
  wakeTime: "05:30",
  busiestTime: "Siang",
  goal: "Tetap bugar",
};

describe("parseWeekly", () => {
  it("memetakan jadwal dari backend ke format tampilan dan mengurutkan menurut hari", () => {
    const result = parseWeekly([
      { day: "Jumat", title: "Bersepeda", time: "06:30", duration_minutes: 40, type: "bike" },
      { day: "Senin", title: "Jogging", time: "06:00", duration_minutes: 30, type: "run" },
    ]);
    expect(result.map((r) => [r.dayOfWeek, r.timeLabel, r.durationMinutes, r.icon])).toEqual([
      ["Senin", "06.00", 30, "run"],
      ["Jumat", "06.30", 40, "bike"],
    ]);
  });
  it("membuang entri tidak valid", () => {
    expect(parseWeekly([{ day: "Hari X", title: "a", time: "06:00" }, { day: "Senin", title: "", time: "06:00" }, null])).toEqual([]);
    expect(parseWeekly(undefined)).toEqual([]);
  });
});

describe("buildLocalWeekly", () => {
  it("jumlah sesi mengikuti tingkat aktivitas dan jam mengikuti waktu tersibuk", () => {
    expect(buildLocalWeekly({ ...profile, activityLevel: "Rendah" })).toHaveLength(2);
    expect(buildLocalWeekly(profile)).toHaveLength(3);
    expect(buildLocalWeekly({ ...profile, activityLevel: "Tinggi" })).toHaveLength(4);
    expect(buildLocalWeekly(profile)[0].timeLabel).toBe("06.00");
    expect(buildLocalWeekly({ ...profile, busiestTime: "Pagi" })[0].timeLabel).toBe("17.00");
    expect(buildLocalWeekly({ ...profile, wakeTime: "07:00", busiestTime: "Malam" })[0].timeLabel).toBe("07.30");
  });
});

describe("parseAiPlan membaca jadwal mingguan dan saran menu", () => {
  it("memuat weekly_schedule dan meal_suggestions dari jawaban AI", () => {
    const plan = parseAiPlan({
      summary: "ok",
      today_plan: { nutrition: ["x"], movement: [], habit: [] },
      weekly_schedule: [{ day: "Rabu", title: "Jalan cepat", time: "17:00", duration_minutes: 30, type: "run" }],
      meal_suggestions: [
        { name: "Pepes tahu", calories_kcal: 210, protein_g: 16 },
        { name: "", calories_kcal: 100 },
        { name: "Tanpa kalori" },
      ],
    })!;
    expect(plan.weekly).toHaveLength(1);
    expect(plan.meals).toHaveLength(1);
    expect(plan.meals[0]).toMatchObject({ name: "Pepes tahu", caloriesKcal: 210, proteinG: 16 });
  });
});

describe("ensurePlanDefaults dan weekdayName", () => {
  it("melengkapi rencana lama tanpa field baru", () => {
    const plan = ensurePlanDefaults({ source: "ai", summary: "lama" });
    expect(plan?.weekly).toEqual([]);
    expect(plan?.meals).toEqual([]);
    expect(plan?.keywords).toEqual({});
    expect(ensurePlanDefaults(null)).toBeNull();
  });
  it("menamai hari dengan Senin sebagai awal pekan", () => {
    expect(weekdayName(new Date(2026, 11, 14))).toBe("Senin");
    expect(weekdayName(new Date(2026, 11, 13))).toBe("Minggu");
  });
});
