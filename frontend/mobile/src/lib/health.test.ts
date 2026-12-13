import { describe, expect, it } from "vitest";
import {
  RECOMMENDED_MEALS_CATALOG,
  buildAgendaFromPlan,
  buildLocalPlan,
  buildProgressNote,
  computeStreak,
  estimateTargetCalories,
  filterSafeMeals,
  parseAiPlan,
  todayISO,
} from "./health";
import type { UserProfile, WeightEntry } from "../types/habitfit";

const profile: UserProfile = {
  displayName: "Uji",
  email: "uji@contoh.id",
  sex: "male",
  age: 22,
  heightCm: 170,
  weightKg: 72,
  targetWeightKg: 66,
  foodAllergies: ["Kacang", "Seafood"],
  medicalHistory: ["Maag"],
  dietPreference: "Bebas",
  activityLevel: "Sedang",
  wakeTime: "05:30",
  busiestTime: "Siang",
  goal: "Turunkan berat badan",
};

const weight = (isoDate: string, weightKg: number): WeightEntry => ({
  id: isoDate,
  isoDate,
  dateLabel: isoDate,
  weightKg,
  deltaKg: 0,
});

describe("computeStreak", () => {
  it("menghitung hari beruntun sampai hari ini", () => {
    expect(computeStreak(["2026-12-11", "2026-12-12", "2026-12-13"], "2026-12-13")).toBe(3);
  });
  it("tetap berlaku bila hari ini belum ada aktivitas tetapi kemarin ada", () => {
    expect(computeStreak(["2026-12-11", "2026-12-12"], "2026-12-13")).toBe(2);
  });
  it("putus bila kemarin kosong", () => {
    expect(computeStreak(["2026-12-10", "2026-12-13"], "2026-12-13")).toBe(1);
    expect(computeStreak(["2026-12-10"], "2026-12-13")).toBe(0);
  });
  it("melewati batas bulan dan tahun", () => {
    expect(computeStreak(["2026-12-31", "2027-01-01"], "2027-01-01")).toBe(2);
  });
});

describe("buildProgressNote", () => {
  it("meminta catatan lebih banyak bila data kurang dari dua", () => {
    expect(buildProgressNote([weight("2026-12-01", 72)], profile)).toMatch(/minimal dua catatan/);
  });
  it("menghitung laju per minggu dari catatan nyata", () => {
    const note = buildProgressNote([weight("2026-12-01", 72), weight("2026-12-15", 70.8)], profile);
    expect(note).toContain("Turun 0,6 kg per minggu");
    expect(note).toContain("sesuai target");
  });
  it("memperingatkan bila arah berlawanan dengan target", () => {
    const note = buildProgressNote([weight("2026-12-01", 72), weight("2026-12-08", 73)], profile);
    expect(note).toContain("belum sesuai target");
  });
});

describe("estimateTargetCalories", () => {
  it("tidak pernah di bawah batas minimum menurut jenis kelamin", () => {
    const tiny: UserProfile = { ...profile, sex: "female", weightKg: 40, heightCm: 145, age: 60, activityLevel: "Rendah" };
    expect(estimateTargetCalories(tiny)).toBeGreaterThanOrEqual(1200);
  });
  it("defisit lebih kecil untuk pengguna maag", () => {
    const noMaag = estimateTargetCalories({ ...profile, medicalHistory: [] });
    const maag = estimateTargetCalories(profile);
    expect(maag - noMaag).toBe(200);
  });
});

describe("filterSafeMeals", () => {
  it("menyaring menu yang bentrok dengan alergi dan kondisi", () => {
    const names = filterSafeMeals(RECOMMENDED_MEALS_CATALOG, profile).map((m) => m.name);
    expect(names).not.toContain("Gado-gado bumbu kacang");
    expect(names).not.toContain("Udang saus padang");
    expect(names).not.toContain("Pepes ikan kembung");
    expect(names).toContain("Salad ayam");
  });
});

describe("rencana dan agenda", () => {
  it("rencana lokal diberi label simulasi", () => {
    const plan = buildLocalPlan(profile, "server tidak terjangkau");
    expect(plan.source).toBe("local");
    expect(plan.sourceNote).toBe("server tidak terjangkau");
    expect(plan.safetyNotes.join(" ")).toMatch(/simulasi/);
    expect(plan.safetyNotes.join(" ")).toMatch(/Kacang/);
  });

  it("agenda diurutkan menurut jam dan memakai id UUID unik", () => {
    const plan = buildLocalPlan(profile);
    const agendas = buildAgendaFromPlan(plan, profile);
    const times = agendas.map((a) => a.timeLabel);
    expect([...times].sort()).toEqual(times);
    expect(new Set(agendas.map((a) => a.id)).size).toBe(agendas.length);
    expect(agendas[0].id).toMatch(/^[0-9a-f-]{36}$/);
    expect(agendas.every((a) => a.source === "plan")).toBe(true);
    expect(agendas.some((a) => a.agent === "fitness" && a.timeLabel === "06.00")).toBe(true);
  });

  it("jam latihan sore untuk pengguna yang tersibuk bukan siang", () => {
    const agendas = buildAgendaFromPlan(buildLocalPlan(profile), { ...profile, busiestTime: "Malam" });
    expect(agendas.some((a) => a.agent === "fitness" && a.timeLabel === "17.00")).toBe(true);
  });
});

describe("parseAiPlan", () => {
  it("memetakan respons backend", () => {
    const plan = parseAiPlan({
      summary: "Ringkasan",
      today_plan: { nutrition: ["Salad ayam"], movement: ["Jogging"], habit: ["Tidur awal"] },
      tracking: ["Berat pagi"],
      questions: ["Ada nyeri?"],
      safety_notes: ["Hindari pedas"],
      safety_adjustments: ["Kalori disesuaikan"],
    });
    expect(plan?.source).toBe("ai");
    expect(plan?.nutrition).toEqual(["Salad ayam"]);
    expect(plan?.adjustments).toEqual(["Kalori disesuaikan"]);
  });
  it("mengabaikan isi bukan string dan mengembalikan null bila kosong", () => {
    expect(parseAiPlan({ today_plan: { nutrition: [1, null, {}] } })).toBeNull();
  });
});

describe("todayISO", () => {
  it("memakai tanggal lokal dengan nol di depan", () => {
    expect(todayISO(new Date(2026, 0, 5))).toBe("2026-01-05");
  });
});
