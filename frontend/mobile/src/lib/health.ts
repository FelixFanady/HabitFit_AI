import type {
  AgendaItem,
  AiPlan,
  RecommendedMeal,
  UserProfile,
  WeightEntry,
} from "../types/habitfit";

/** Tanggal lokal perangkat dalam format YYYY-MM-DD. */
export function todayISO(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export function dateLabel(date: Date = new Date()): string {
  return `${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

/** UUID untuk id baris. Supabase memakai kolom UUID, jadi id lokal juga harus UUID. */
export function newId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export const MIN_KCAL = { male: 1500, female: 1200 } as const;

export function hasCondition(profile: UserProfile, keyword: string): boolean {
  return profile.medicalHistory.some((c) => c.toLowerCase().includes(keyword));
}

export function estimateTargetCalories(profile: UserProfile): number {
  const bmr =
    profile.sex === "male"
      ? 10 * profile.weightKg + 6.25 * profile.heightCm - 5 * profile.age + 5
      : 10 * profile.weightKg + 6.25 * profile.heightCm - 5 * profile.age - 161;
  const factor =
    profile.activityLevel === "Rendah" ? 1.25 : profile.activityLevel === "Tinggi" ? 1.6 : 1.45;
  const tdee = Math.round(bmr * factor);
  const floor = MIN_KCAL[profile.sex];
  const hasMaag = hasCondition(profile, "maag");
  let target = tdee;
  if (profile.goal === "Turunkan berat badan") {
    target = Math.min(3500, Math.max(1400, tdee - (hasMaag ? 300 : 500)));
  } else if (profile.goal === "Bentuk otot") {
    target = Math.min(4000, Math.max(1600, tdee + 250));
  }
  return Math.max(floor, target);
}

export function estimateTargetProtein(profile: UserProfile): number {
  return Math.round(profile.weightKg * 1.4);
}

export const RECOMMENDED_MEALS_CATALOG: RecommendedMeal[] = [
  { id: "rec1", name: "Salad ayam", caloriesKcal: 320, proteinG: 28, allergens: [], contraindications: [] },
  { id: "rec2", name: "Kentang rebus + dada ayam", caloriesKcal: 400, proteinG: 35, allergens: [], contraindications: [] },
  { id: "rec3", name: "Ayam panggang + sayur rebus", caloriesKcal: 390, proteinG: 34, allergens: [], contraindications: [] },
  { id: "rec4", name: "Tahu kukus + sambal tomat", caloriesKcal: 180, proteinG: 14, isSpicy: true, allergens: [], contraindications: [] },
  { id: "rec5", name: "Gado-gado bumbu kacang", caloriesKcal: 420, proteinG: 18, isSpicy: true, allergens: ["Kacang"], contraindications: ["Maag"] },
  { id: "rec6", name: "Udang saus padang", caloriesKcal: 360, proteinG: 29, isSpicy: true, allergens: ["Seafood"], contraindications: ["Maag"] },
  { id: "rec7", name: "Pepes ikan kembung", caloriesKcal: 310, proteinG: 27, allergens: ["Seafood"], contraindications: [] },
];

export function filterSafeMeals(
  catalog: RecommendedMeal[],
  profile: Pick<UserProfile, "foodAllergies" | "medicalHistory">
): RecommendedMeal[] {
  const allergies = new Set(profile.foodAllergies.map((a) => a.toLowerCase()));
  const conditions = new Set(profile.medicalHistory.map((m) => m.toLowerCase()));
  return catalog.filter((meal) => {
    const hasAllergy = meal.allergens.some((a) => allergies.has(a.toLowerCase()));
    const hasContra = meal.contraindications.some((c) => conditions.has(c.toLowerCase()));
    return !hasAllergy && !hasContra;
  });
}

function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return todayISO(new Date(y, m - 1, d + days));
}

/** Jumlah hari beruntun berakhir hari ini (atau kemarin bila hari ini belum ada aktivitas). */
export function computeStreak(activityDates: string[], today: string): number {
  const days = new Set(activityDates);
  let cursor = days.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (days.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

/** Evaluasi tren berat dihitung dari catatan pengguna sendiri (bukan teks tetap). */
export function buildProgressNote(entries: WeightEntry[], profile: UserProfile): string {
  if (entries.length < 2) {
    return "Catat berat badan secara berkala. Evaluasi tren muncul setelah ada minimal dua catatan.";
  }
  const first = entries[0];
  const last = entries[entries.length - 1];
  const [fy, fm, fd] = first.isoDate.split("-").map(Number);
  const [ly, lm, ld] = last.isoDate.split("-").map(Number);
  const days = Math.max(
    1,
    Math.round((new Date(ly, lm - 1, ld).getTime() - new Date(fy, fm - 1, fd).getTime()) / 86400000)
  );
  const change = last.weightKg - first.weightKg;
  const perWeek = (change / days) * 7;
  const fmt = (n: number) => Math.abs(n).toFixed(1).replace(".", ",");
  const direction = profile.targetWeightKg < first.weightKg ? "turun" : profile.targetWeightKg > first.weightKg ? "naik" : "tetap";
  const moving = change < 0 ? "turun" : change > 0 ? "naik" : "tetap";
  const onTrack = direction === "tetap" ? Math.abs(change) < 1 : moving === direction;
  const pace = `${moving === "tetap" ? "Stabil" : `${moving === "turun" ? "Turun" : "Naik"} ${fmt(perWeek)} kg per minggu`} (${fmt(change)} kg dalam ${days} hari).`;
  return onTrack
    ? `${pace} Arah sudah sesuai target ${Math.round(profile.targetWeightKg)} kg.`
    : `${pace} Arah belum sesuai target ${Math.round(profile.targetWeightKg)} kg. Pertimbangkan menyusun ulang rencana.`;
}

/** Rencana berbasis aturan sederhana. Selalu diberi label simulasi, bukan klaim hasil AI. */
export function buildLocalPlan(profile: UserProfile, sourceNote?: string): AiPlan {
  const hasMaag = hasCondition(profile, "maag");
  const kcal = estimateTargetCalories(profile);
  const nutrition = [
    "Sarapan dengan protein dan karbohidrat kompleks",
    "Makan siang porsi seimbang, setengah piring sayur",
    "Makan malam ringan sebelum pukul 19.30",
  ];
  if (hasMaag) nutrition.push("Bagi makan menjadi 4 kali sehari, hindari pedas dan asam");
  const safetyNotes = [
    "Ini rencana simulasi berbasis aturan sederhana, bukan hasil analisis AI dan bukan saran medis.",
  ];
  if (profile.foodAllergies.length > 0) {
    safetyNotes.push(`Hindari bahan terkait alergi: ${profile.foodAllergies.join(", ")}.`);
  }
  return {
    source: "local",
    sourceNote,
    summary: `Estimasi kebutuhan sekitar ${kcal} kkal per hari. Rencana ini simulasi lokal sampai konsultasi AI berhasil.`,
    nutrition: nutrition.slice(0, 3),
    movement: ["Jalan cepat atau jogging ringan 30 menit"],
    habit: ["Minum 8 gelas air", "Tidur sebelum pukul 22.30"],
    tracking: ["Berat badan mingguan", "Asupan protein harian"],
    questions: [],
    safetyNotes,
    adjustments: [],
    generatedAt: new Date().toISOString(),
  };
}

/** Ubah rencana menjadi agenda. Jam ditetapkan dari slot tetap, bukan klaim dari AI. */
export function buildAgendaFromPlan(plan: AiPlan, profile: UserProfile): AgendaItem[] {
  const origin = plan.source === "ai" ? "Saran AI" : "Simulasi lokal";
  const workoutTime = profile.busiestTime === "Siang" ? "06.00" : "17.00";
  const mealSlots = ["07.30", "12.30", "18.30"];
  const habitSlots = ["21.30", "22.00", "20.30"];
  const items: AgendaItem[] = [];

  plan.nutrition.slice(0, 3).forEach((title, i) =>
    items.push({
      id: newId(),
      timeLabel: mealSlots[i],
      title,
      subtitle: `Nutrisi · ${origin}`,
      agent: "nutrition",
      isCompleted: false,
      source: "plan",
    })
  );
  plan.movement.slice(0, 2).forEach((title, i) =>
    items.push({
      id: newId(),
      timeLabel: i === 0 ? workoutTime : "16.00",
      title,
      subtitle: `Aktivitas · ${origin}`,
      agent: "fitness",
      isCompleted: false,
      source: "plan",
    })
  );
  plan.habit.slice(0, 3).forEach((title, i) =>
    items.push({
      id: newId(),
      timeLabel: habitSlots[i],
      title,
      subtitle: `Kebiasaan · ${origin}`,
      agent: "behavioral",
      isCompleted: false,
      source: "plan",
    })
  );
  return items.sort((a, b) => a.timeLabel.localeCompare(b.timeLabel));
}

function strings(value: unknown, limit = 6): string[] {
  return Array.isArray(value)
    ? value.filter((v): v is string => typeof v === "string" && v.trim() !== "").slice(0, limit)
    : [];
}

/** Petakan respons /ai/consult ke AiPlan. Mengembalikan null bila bentuknya tidak dikenali. */
export function parseAiPlan(raw: Record<string, unknown>): AiPlan | null {
  const today = (raw.today_plan ?? {}) as Record<string, unknown>;
  const plan: AiPlan = {
    source: "ai",
    summary: typeof raw.summary === "string" ? raw.summary : "",
    nutrition: strings(today.nutrition),
    movement: strings(today.movement),
    habit: strings(today.habit),
    tracking: strings(raw.tracking),
    questions: strings(raw.questions, 3),
    safetyNotes: strings(raw.safety_notes),
    adjustments: strings(raw.safety_adjustments),
    generatedAt: new Date().toISOString(),
  };
  const hasContent = plan.nutrition.length + plan.movement.length + plan.habit.length > 0;
  return hasContent || plan.summary ? plan : null;
}
