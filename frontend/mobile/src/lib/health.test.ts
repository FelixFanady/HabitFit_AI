import { describe, expect, it } from "vitest";
import {
  buildAgendaFromPlan,
  buildLocalPlan,
  buildProgressNote,
  computeStreak,
  coordinatorLine,
  estimateTargetCalories,
  keyPhrase,
  oneSentence,
  parseAiPlan,
  planKeyword,
  summarizeAdjustments,
  todayISO,
} from "./health";
import { personalTimes } from "./schedule";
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
    // Bangun 05.30: latihan 30 menit setelah bangun.
    expect(agendas.some((a) => a.agent === "fitness" && a.timeLabel === "06.00")).toBe(true);
  });

  it("jam latihan sore bila waktu tersibuk pengguna adalah pagi", () => {
    const agendas = buildAgendaFromPlan(buildLocalPlan(profile), { ...profile, busiestTime: "Pagi" });
    expect(agendas.some((a) => a.agent === "fitness" && a.timeLabel === "17.00")).toBe(true);
  });

  it("jam agenda mengikuti jam bangun pengguna", () => {
    const early = personalTimes({ wakeTime: "05:00", busiestTime: "Siang" });
    expect(early).toMatchObject({ breakfast: "05.45", lunch: "11.45", workout: "05.30", bedtime: "21.00" });
    expect(early.habits).toEqual(["20.00", "20.30", "19.00"]);
    const late = personalTimes({ wakeTime: "07:30", busiestTime: "Sore" });
    expect(late).toMatchObject({ breakfast: "08.15", lunch: "12.30", dinner: "19.00", walk: "19.45", bedtime: "23.30" });
    // Jam bangun dini hari tidak membuat tidur jatuh di hari sebelumnya secara salah.
    expect(personalTimes({ wakeTime: "04:00", busiestTime: "Malam" }).bedtime).toBe("20.00");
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

describe("coordinatorLine", () => {
  it("kalimat pendek diberi titik dan huruf kapital", () => {
    expect(coordinatorLine("hari ini fokus jalan kaki 30 menit")).toBe("Hari ini fokus jalan kaki 30 menit.");
  });

  it("kalimat panjang dipotong di batas anak kalimat, bukan di tengah kata", () => {
    const text =
      "Hari ini fokus makan teratur empat kali dengan porsi kecil yang aman untuk lambung, " +
      "lalu jalan kaki ringan tiga puluh menit setelah makan malam agar pencernaan lancar";
    expect(coordinatorLine(text)).toBe(
      "Hari ini fokus makan teratur empat kali dengan porsi kecil yang aman untuk lambung."
    );
  });

  it("elipsis dari model diganti titik", () => {
    expect(coordinatorLine("Jaga porsi makan…")).toBe("Jaga porsi makan.");
  });
});

describe("oneSentence", () => {
  it("hanya mengambil kalimat pertama", () => {
    expect(oneSentence("Jaga defisit kecil. Tambahkan protein. Tidur cukup.")).toBe("Jaga defisit kecil.");
  });
  it("memotong kalimat panjang di batas kata dengan elipsis", () => {
    const result = oneSentence("Pilih menu " + "seimbang dan rendah asam ".repeat(12) + "hari ini.");
    expect(result.length).toBeLessThanOrEqual(140);
    expect(result.endsWith("…")).toBe(true);
  });
  it("membiarkan teks pendek", () => {
    expect(oneSentence("  Minum 8 gelas air. ")).toBe("Minum 8 gelas air.");
  });
});

describe("kata kunci rencana", () => {
  it("keyPhrase meringkas kalimat panjang menjadi maksimal 5 kata tanpa kata sambung di ujung", () => {
    const phrase = keyPhrase("Lakukan jogging ringan selama 30 menit setiap pagi sebelum sarapan.");
    expect(phrase.split(" ").length).toBeLessThanOrEqual(5);
    expect(phrase.startsWith("Jogging ringan")).toBe(true);
  });
  it("keyPhrase mengambil klausa pertama dan membuang kurung", () => {
    expect(keyPhrase("Hindari makanan pedas (misalnya sambal), serta telat makan.")).toBe("Hindari makanan pedas");
  });
  it("summarizeAdjustments memadatkan koreksi penjaga keamanan", () => {
    expect(
      summarizeAdjustments([
        "Target kalori 600 kkal berada di luar batas aman",
        "Target protein 400 g di luar rentang aman",
        'Menu "Gado-gado" dihapus karena alergi',
      ])
    ).toBe("Kalori disesuaikan · Protein disesuaikan · Menu beralergen dihapus");
  });
  it("planKeyword memakai kata kunci model, dan meringkas teks panjang bila tidak ada", () => {
    const base = parseAiPlan({
      summary: "Ringkas",
      today_plan: { nutrition: ["Makan 4 kali sehari dengan porsi kecil dan sering"], movement: ["Jogging"], habit: [] },
      keywords: { movement: "Jogging 30 menit" },
    })!;
    expect(planKeyword(base, "movement")).toBe("Jogging 30 menit");
    expect(planKeyword(base, "nutrition").split(" ").length).toBeLessThanOrEqual(5);
    expect(planKeyword(base, "habit")).toBe("");
  });
});