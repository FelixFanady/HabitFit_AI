export type AgentDomain =
  | "coordinator"
  | "nutrition"
  | "medical"
  | "fitness"
  | "behavioral"
  | "progress";

export type SpecialistAgentDomain =
  | "medical"
  | "nutrition"
  | "fitness"
  | "behavioral"
  | "progress";

export const SPECIALIST_AGENT_ORDER: SpecialistAgentDomain[] = [
  "medical",
  "nutrition",
  "fitness",
  "behavioral",
  "progress",
];

export type AgentFetchStatus = "pending" | "queued" | "retrying" | "done";

export interface AgentDeliberationState {
  domain: SpecialistAgentDomain;
  status: AgentFetchStatus;
  attempts: number;
  message?: DeliberationMessage;
}

export type AppStage =
  | "register"
  | "intro"
  | "onboarding"
  | "processing"
  | "deliberation"
  | "summary"
  | "main";

export type MainTab = "beranda" | "jadwal" | "nutrisi" | "progres" | "profil";

export interface UserProfile {
  displayName: string;
  email: string;
  sex: "male" | "female";
  age: number;
  heightCm: number;
  weightKg: number;
  targetWeightKg: number;
  foodAllergies: string[];
  medicalHistory: string[];
  dietPreference: "Bebas" | "Vegetarian";
  activityLevel: "Rendah" | "Sedang" | "Tinggi";
  wakeTime: string;
  busiestTime: "Pagi" | "Siang" | "Sore" | "Malam";
  goal: "Turunkan berat badan" | "Bentuk otot" | "Tetap bugar";
}

export interface AgendaItem {
  id: string;
  timeLabel: string;
  title: string;
  subtitle: string;
  agent: AgentDomain;
  isCompleted: boolean;
  /** "plan" = dibuat dari rencana AI/simulasi, diganti saat konsultasi ulang. "manual" = dibuat pengguna. */
  source?: "plan" | "manual";
}

export interface WeeklyRoutine {
  id: string;
  title: string;
  dayOfWeek: string;
  timeLabel: string;
  durationMinutes: number;
  icon: "run" | "bike" | "strength";
}

export interface MealLog {
  id: string;
  name: string;
  caloriesKcal: number;
  proteinG: number;
  safetyStatus: "safe" | "caution" | "veto";
  note?: string;
  carbsG?: number;
  fatG?: number;
  mealType?: MealType;
  /** Asal catatan: ketik manual, scan foto AI, atau saran Nutrition AI. */
  origin?: "manual" | "scan" | "suggestion";
  /** Tanggal lokal (YYYY-MM-DD). Hanya makanan hari ini dihitung ke asupan. */
  loggedDate: string;
}

/** Saran menu dari Nutrition AI (sudah disaring alergen di server). */
export interface MealSuggestion {
  id: string;
  name: string;
  caloriesKcal: number;
  proteinG: number;
  mealType?: MealType;
  /** Kata kunci pencarian video resep di YouTube, diusulkan Nutrition AI. */
  youtubeQuery?: string;
}

/** Menu harian dari Nutrition AI. Dibuat ulang sekali per hari. */
export interface DailyMeals {
  date: string;
  meals: MealSuggestion[];
}

/** Total asupan satu hari, disimpan agar tab Progres bisa menampilkan hari sebelumnya. */
export interface DailyIntake {
  kcal: number;
  protein: number;
}

/** Evaluasi 7 hari terakhir dari Progress AI (atau hitungan lokal bila AI tidak tersedia). */
export interface WeeklyReview {
  /** Tanggal evaluasi dibuat (YYYY-MM-DD). Dibuat ulang paling sering sekali sehari. */
  date: string;
  summary: string;
  highlights: string[];
  focus: string;
  source: "ai" | "local";
}

/** Menu dari fitur Siapkan Menu: dimasak dari bahan yang ada di dapur pengguna. */
export interface PantryMeal {
  id: string;
  name: string;
  caloriesKcal: number;
  proteinG: number;
  cookMinutes: number;
  /** Bahan dari dapur yang dipakai. */
  uses: string[];
  /** Bahan tambahan yang perlu dibeli. */
  missing: string[];
  youtubeQuery: string;
}

export interface PantryResult {
  /** Bahan yang terdeteksi dari foto atau diketik pengguna. */
  ingredients: string[];
  /** Bahan dapur yang termasuk alergen pengguna dan tidak dipakai. */
  allergenWarnings: string[];
  meals: PantryMeal[];
}

/** Satu gerakan dalam sesi latihan terpandu dari Fitness AI. */
export interface WorkoutExercise {
  name: string;
  sets: number;
  workSeconds: number;
  restSeconds: number;
  reps?: string;
  tip: string;
  /** Kata kunci pencarian tutorial gerakan di YouTube. */
  youtubeQuery: string;
}

export interface WorkoutPlan {
  title: string;
  durationMinutes: number;
  intensity: "Ringan" | "Sedang" | "Berat";
  safetyNote: string;
  exercises: WorkoutExercise[];
  generatedAt: string;
}

export type MealType = "Sarapan" | "Makan siang" | "Makan malam" | "Camilan";

export interface WeightEntry {
  id: string;
  /** Tanggal lokal (YYYY-MM-DD). */
  isoDate: string;
  dateLabel: string;
  weightKg: number;
  deltaKg: number;
}

/** Rencana harian hasil konsultasi AI, atau simulasi lokal bila AI tidak dipakai. */
export interface AiPlan {
  source: "ai" | "local";
  /** Penyebab pemakaian simulasi lokal, ditampilkan apa adanya ke pengguna. */
  sourceNote?: string;
  summary: string;
  nutrition: string[];
  movement: string[];
  habit: string[];
  tracking: string[];
  questions: string[];
  safetyNotes: string[];
  adjustments: string[];
  /** Kata kunci singkat per area untuk layar Kesimpulan (maksimal 5 kata). */
  keywords: Partial<Record<PlanKeywordField, string>>;
  /** Jadwal latihan mingguan dari Fitness AI (atau aturan sederhana pada mode simulasi). */
  weekly: WeeklyRoutine[];
  /** Saran menu dari Nutrition AI. Kosong pada mode simulasi. */
  meals: MealSuggestion[];
  generatedAt: string;
}

export type PlanKeywordField = "nutrition" | "safety" | "movement" | "habit" | "progress";

export interface DeliberationMessage {
  agent: AgentDomain;
  tag: string;
  message: string;
  fullRationale?: string;
  /** Agen gagal dipanggil (mis. server AI sibuk). Pesan error tidak pernah ditampilkan. */
  unavailable?: boolean;
  modelUsed?: string;
  providerUsed?: string;
  latencyMs?: number;
}

export interface FoodVisionResult {
  is_food?: boolean;
  food_name: string;
  estimated_portion?: string;
  calories_kcal: number;
  protein_g: number;
  carbs_g?: number;
  fat_g?: number;
  is_safe: boolean;
  medical_safety_status: "safe" | "caution" | "veto";
  medical_warning: string;
  nutrition_note?: string;
  detected_ingredients?: string[];
  provider_used?: string;
}

export const AGENT_META: Record<
  AgentDomain,
  {
    label: string;
    fullName: string;
    color: string;
    bgTint: string;
    borderClass: string;
    textClass: string;
    bgClass: string;
    badgeBgClass: string;
  }
> = {
  coordinator: {
    label: "Coordinator",
    fullName: "Central Coordinator",
    color: "#16202E",
    bgTint: "#EAF0F8",
    borderClass: "border-ink",
    textClass: "text-ink",
    bgClass: "bg-ink",
    badgeBgClass: "bg-surface",
  },
  nutrition: {
    label: "Nutrisi",
    fullName: "Nutrition AI",
    color: "#2E7D5B",
    bgTint: "#EAF5EE",
    borderClass: "border-brand-green",
    textClass: "text-brand-green",
    bgClass: "bg-brand-green",
    badgeBgClass: "bg-brand-greenTint",
  },
  medical: {
    label: "Medis",
    fullName: "Medical AI",
    color: "#C0392B",
    bgTint: "#FBEBEB",
    borderClass: "border-brand-red",
    textClass: "text-brand-red",
    bgClass: "bg-brand-red",
    badgeBgClass: "bg-brand-redTint",
  },
  fitness: {
    label: "Fitness",
    fullName: "Fitness AI",
    color: "#2457A6",
    bgTint: "#EAF0F8",
    borderClass: "border-brand-blue",
    textClass: "text-brand-blue",
    bgClass: "bg-brand-blue",
    badgeBgClass: "bg-brand-blueTint",
  },
  behavioral: {
    label: "Kebiasaan",
    fullName: "Behavioral AI",
    color: "#F2683C",
    bgTint: "#FDEEE8",
    borderClass: "border-brand-orange",
    textClass: "text-brand-orange",
    bgClass: "bg-brand-orange",
    badgeBgClass: "bg-brand-orangeTint",
  },
  progress: {
    label: "Progres",
    fullName: "Progress AI",
    color: "#6B7684",
    bgTint: "#F4F5F7",
    borderClass: "border-muted",
    textClass: "text-muted",
    bgClass: "bg-muted",
    badgeBgClass: "bg-canvas",
  },
};
