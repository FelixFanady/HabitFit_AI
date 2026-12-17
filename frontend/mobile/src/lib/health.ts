import { buildLocalWeekly, parseWeekly, personalTimes } from "./schedule";
import type {
  AgendaItem,
  AiPlan,
  MealSuggestion,
  PlanKeywordField,
  UserProfile,
  WeightEntry,
} from "../types/habitfit";

/** Persentase kemajuan dari berat awal menuju target (0 sampai 100). */
export function computeGoalPercent(startKg: number, currentKg: number, targetKg: number): number {
  const total = Math.abs(startKg - targetKg);
  if (total === 0) return 0;
  const towardTarget = targetKg < startKg ? startKg - currentKg : currentKg - startKg;
  const achieved = Math.min(total, Math.max(0, towardTarget));
  return Math.round((achieved / total) * 100);
}

/**
 * Perayaan target hanya muncul sekali per berat target: kemajuan 100%, ada minimal dua catatan
 * berat (jadi bukan sekadar data awal), dan target itu belum pernah dirayakan.
 */
export function shouldCelebrateGoal(
  goalPercent: number,
  weightEntryCount: number,
  targetKg: number,
  celebratedTarget: number | null | undefined
): boolean {
  return goalPercent >= 100 && weightEntryCount >= 2 && celebratedTarget !== targetKg;
}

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

/** Id unik untuk baris data lokal (UUID). */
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
    summary: `Hari ini fokus makan seimbang sekitar ${kcal} kkal dan jalan kaki 30 menit.`,
    nutrition: nutrition.slice(0, 3),
    movement: ["Jalan cepat atau jogging ringan 30 menit"],
    habit: ["Minum 8 gelas air", "Tidur sebelum pukul 22.30"],
    tracking: ["Berat badan mingguan", "Asupan protein harian"],
    questions: [],
    safetyNotes,
    adjustments: [],
    keywords: {
      nutrition: "Piring seimbang, 3x makan",
      safety:
        profile.foodAllergies.length > 0
          ? keyPhrase(`Hindari ${profile.foodAllergies.join(", ")}`, 5)
          : "Menu disaring profil",
      movement: "Jalan atau jogging 30 menit",
      habit: "Air 8 gelas, tidur awal",
      progress: "Timbang tiap minggu",
    },
    weekly: buildLocalWeekly(profile),
    meals: [],
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Ubah rencana menjadi agenda. Jam dipersonalisasi dari jam bangun dan waktu tersibuk pengguna
 * (lihat `personalTimes`), bukan slot tetap dan bukan klaim dari AI.
 */
export function buildAgendaFromPlan(plan: AiPlan, profile: UserProfile): AgendaItem[] {
  const origin = plan.source === "ai" ? "Saran AI" : "Simulasi lokal";
  const times = personalTimes(profile);
  const workoutTime = times.workout;
  const mealSlots = [times.breakfast, times.lunch, times.dinner];
  const habitSlots = times.habits;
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
      timeLabel: i === 0 ? workoutTime : times.walk,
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

/** Kalimat pertama saja, dipotong di batas kata bila terlalu panjang. Cadangan di sisi klien. */
export function oneSentence(text: string, maxChars = 140): string {
  const flat = text.replace(/\s+/g, " ").trim();
  const first = flat.split(/(?<=[.!?])\s+(?=[A-Z0-9"(])/)[0] ?? flat;
  if (first.length <= maxChars) return first;
  const cut = first.slice(0, maxChars - 1).replace(/\s+\S*$/, "").replace(/[,;:\-–\s]+$/, "");
  return `${cut}…`;
}

const CLAUSE_BREAKS = [",", ";", " dan ", " serta ", " lalu ", " agar ", " supaya "];

/**
 * Pesan Coordinator di Beranda: satu kalimat utuh diakhiri titik, tanpa elipsis. Kalimat yang
 * terlalu panjang dipotong di batas anak kalimat agar tetap terbaca lengkap. Sama dengan
 * `coordinator_message` di backend, dipakai juga untuk ringkasan lama yang sudah tersimpan.
 */
export function coordinatorLine(text: string, maxChars = 110): string {
  const flat = text.replace(/[*_`#]+/g, "").replace(/\s+/g, " ").trim();
  let first = (flat.split(/(?<=[.!?])\s+(?=[A-Z0-9"(])/)[0] ?? flat).replace(/…+$/, "").trim();
  if (!first) return "";
  if (first.length > maxChars) {
    const head = first.slice(0, maxChars);
    const cut = Math.max(...CLAUSE_BREAKS.map((mark) => head.lastIndexOf(mark)));
    first = (cut >= maxChars * 0.4 ? head.slice(0, cut) : head.replace(/\s+\S*$/, "")).replace(
      /[,;:\-–\s]+$/,
      ""
    );
  }
  if (!/[.!?]$/.test(first)) first += ".";
  return first.charAt(0).toUpperCase() + first.slice(1);
}

const FILLER_START =
  /^(?:lakukan|usahakan|pastikan|sebaiknya|disarankan|cobalah|coba|mulailah|mulai|anda|kamu)\s+/i;
const TRAILING_FILLER = /\s+(?:dan|atau|di|ke|yang|dengan|pada|untuk|dari|agar|serta)$/i;

/**
 * Ringkas kalimat menjadi frasa kunci pendek. Dipakai sebagai cadangan bila model tidak
 * mengirim `keywords`. Kata kunci dari model tetap diutamakan.
 */
export function keyPhrase(text: string, maxWords = 5): string {
  let phrase = oneSentence(text, 200)
    .replace(/\([^)]*\)/g, " ")
    .replace(/[.!?]+$/, "")
    .trim();
  phrase = phrase.replace(FILLER_START, "");
  const firstClause = phrase.split(/[,;:–—]|\s+(?:lalu|agar|supaya|karena)\s+/i)[0].trim();
  if (firstClause.split(/\s+/).length >= 2) phrase = firstClause;
  let words = phrase.split(/\s+/).filter(Boolean).slice(0, maxWords).join(" ");
  words = words.replace(TRAILING_FILLER, "").trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : "";
}

/** Potong teks di batas kata dengan elipsis. Pagar terakhir agar tidak ada teks AI yang membanjiri layar. */
export function clipText(text: string, maxChars = 40): string {
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= maxChars) return flat;
  return flat.slice(0, maxChars - 1).replace(/\s+\S*$/, "").replace(/[,;:\-–\s]+$/, "") + "…";
}

/** Ringkas daftar koreksi penjaga keamanan menjadi beberapa kata. */
export function summarizeAdjustments(adjustments: string[]): string {
  const labels = new Set<string>();
  for (const item of adjustments) {
    if (/kalori/i.test(item)) labels.add("Kalori disesuaikan");
    else if (/protein/i.test(item)) labels.add("Protein disesuaikan");
    else if (/menu/i.test(item)) labels.add("Menu beralergen dihapus");
    else labels.add("Rencana disesuaikan");
  }
  return [...labels].join(" · ");
}

const KEYWORD_FIELDS: PlanKeywordField[] = ["nutrition", "safety", "movement", "habit", "progress"];

function parseKeywords(value: unknown): AiPlan["keywords"] {
  const result: AiPlan["keywords"] = {};
  if (!value || typeof value !== "object") return result;
  for (const field of KEYWORD_FIELDS) {
    const entry = (value as Record<string, unknown>)[field];
    if (typeof entry === "string" && entry.trim()) result[field] = keyPhrase(entry, 5);
  }
  return result;
}

const KEYWORD_SOURCE: Record<PlanKeywordField, (plan: AiPlan) => string | undefined> = {
  nutrition: (plan) => plan.nutrition[0],
  safety: (plan) => plan.safetyNotes[0],
  movement: (plan) => plan.movement[0],
  habit: (plan) => plan.habit[0],
  progress: (plan) => plan.tracking[0],
};

/** Kata kunci untuk satu area: dari model bila ada, kalau tidak diringkas dari teks panjangnya. */
export function planKeyword(plan: AiPlan, field: PlanKeywordField): string {
  const fromModel = plan.keywords[field];
  if (fromModel) return fromModel;
  const source = KEYWORD_SOURCE[field](plan);
  return source ? keyPhrase(source, 5) : "";
}

/** Petakan `meal_suggestions` dari backend (sudah disaring alergen di server). */
function parseMeals(raw: unknown): MealSuggestion[] {
  if (!Array.isArray(raw)) return [];
  const meals: MealSuggestion[] = [];
  raw.forEach((entry) => {
    if (!entry || typeof entry !== "object") return;
    const item = entry as Record<string, unknown>;
    const name = typeof item.name === "string" ? item.name.trim() : "";
    const kcal = Number(item.calories_kcal);
    const protein = Number(item.protein_g);
    if (!name || !Number.isFinite(kcal) || kcal <= 0) return;
    meals.push({
      id: newId(),
      name,
      caloriesKcal: Math.round(kcal),
      proteinG: Number.isFinite(protein) && protein > 0 ? Math.round(protein * 10) / 10 : 0,
    });
  });
  return meals.slice(0, 5);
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
    keywords: parseKeywords(raw.keywords),
    weekly: parseWeekly(raw.weekly_schedule),
    meals: parseMeals(raw.meal_suggestions),
    generatedAt: new Date().toISOString(),
  };
  const hasContent = plan.nutrition.length + plan.movement.length + plan.habit.length > 0;
  return hasContent || plan.summary ? plan : null;
}
