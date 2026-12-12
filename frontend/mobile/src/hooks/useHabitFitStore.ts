import { useCallback, useEffect, useMemo, useState } from "react";
import { analyzeFoodPhotoBase64, computeBmi, runMultiAgentConsultation } from "../lib/api";
import { isSupabaseConfigured, supabase } from "../lib/supabase";
import type {
  AgentDomain,
  AgendaItem,
  DeliberationMessage,
  FoodVisionResult,
  MealLog,
  RecommendedMeal,
  UserProfile,
  WeeklyRoutine,
  WeightEntry,
} from "../types/habitfit";

const STORAGE_KEY = "habitfit_pwa_state_v1";

const DEFAULT_PROFILE: UserProfile = {
  displayName: "Nirel",
  email: "nirel@contoh.id",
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

const DEFAULT_AGENDAS: AgendaItem[] = [
  {
    id: "a1",
    timeLabel: "06.00",
    title: "Jogging ringan",
    subtitle: "30 menit · Latihan pagi",
    agent: "fitness",
    isCompleted: true,
  },
  {
    id: "a2",
    timeLabel: "12.00",
    title: "Makan siang",
    subtitle: "Menu rendah asam",
    agent: "nutrition",
    isCompleted: false,
  },
  {
    id: "a3",
    timeLabel: "15.30",
    title: "Camilan ringan",
    subtitle: "Pisang atau biskuit gandum",
    agent: "medical",
    isCompleted: false,
  },
  {
    id: "a4",
    timeLabel: "18.30",
    title: "Makan malam",
    subtitle: "Porsi seimbang sebelum 19.30",
    agent: "nutrition",
    isCompleted: false,
  },
  {
    id: "a5",
    timeLabel: "22.00",
    title: "Bersiap tidur",
    subtitle: "Matikan gadget 30 menit awal",
    agent: "behavioral",
    isCompleted: false,
  },
];

const DEFAULT_ROUTINES: WeeklyRoutine[] = [
  {
    id: "r1",
    title: "Jogging ringan",
    dayOfWeek: "Senin",
    timeLabel: "06.00",
    durationMinutes: 30,
    icon: "run",
  },
  {
    id: "r2",
    title: "Bersepeda",
    dayOfWeek: "Jumat",
    timeLabel: "06.00",
    durationMinutes: 40,
    icon: "bike",
  },
];

const DEFAULT_MEALS: MealLog[] = [
  {
    id: "m1",
    name: "Bubur ayam",
    caloriesKcal: 340,
    proteinG: 16,
    safetyStatus: "safe",
  },
];

const RECOMMENDED_MEALS_CATALOG: RecommendedMeal[] = [
  {
    id: "rec1",
    name: "Salad ayam",
    caloriesKcal: 320,
    proteinG: 28,
    allergens: [],
    contraindications: [],
  },
  {
    id: "rec2",
    name: "Kentang rebus + dada ayam",
    caloriesKcal: 400,
    proteinG: 35,
    allergens: [],
    contraindications: [],
  },
  {
    id: "rec3",
    name: "Ayam panggang + sayur rebus",
    caloriesKcal: 390,
    proteinG: 34,
    allergens: [],
    contraindications: [],
  },
  {
    id: "rec4",
    name: "Tahu kukus + sambal tomat",
    caloriesKcal: 180,
    proteinG: 14,
    isSpicy: true,
    allergens: [],
    contraindications: [],
  },
  {
    id: "rec5",
    name: "Gado-gado bumbu kacang",
    caloriesKcal: 420,
    proteinG: 18,
    isSpicy: true,
    allergens: ["Kacang"],
    contraindications: ["Maag"],
  },
  {
    id: "rec6",
    name: "Udang saus padang",
    caloriesKcal: 360,
    proteinG: 29,
    isSpicy: true,
    allergens: ["Seafood"],
    contraindications: ["Maag"],
  },
  {
    id: "rec7",
    name: "Pepes ikan kembung",
    caloriesKcal: 310,
    proteinG: 27,
    allergens: ["Seafood"],
    contraindications: [],
  },
];

const DEFAULT_WEIGHTS: WeightEntry[] = [
  { dateLabel: "20 Sep", weightKg: 72.0, deltaKg: 0 },
  { dateLabel: "27 Sep", weightKg: 71.6, deltaKg: -0.4 },
  { dateLabel: "4 Okt", weightKg: 71.3, deltaKg: -0.3 },
  { dateLabel: "11 Okt", weightKg: 70.9, deltaKg: -0.4 },
  { dateLabel: "18 Okt", weightKg: 70.6, deltaKg: -0.3 },
];

function domainFromName(name: string): AgentDomain {
  const lower = name.toLowerCase();
  if (lower.includes("medical")) return "medical";
  if (lower.includes("nutrition")) return "nutrition";
  if (lower.includes("fitness")) return "fitness";
  if (lower.includes("behavioral")) return "behavioral";
  if (lower.includes("progress")) return "progress";
  return "coordinator";
}

function estimateTargetCalories(profile: UserProfile): number {
  const bmr =
    profile.sex === "male"
      ? 10 * profile.weightKg + 6.25 * profile.heightCm - 5 * profile.age + 5
      : 10 * profile.weightKg + 6.25 * profile.heightCm - 5 * profile.age - 161;
  const factor =
    profile.activityLevel === "Rendah"
      ? 1.25
      : profile.activityLevel === "Tinggi"
        ? 1.6
        : 1.45;
  const tdee = Math.round(bmr * factor);
  const hasMaag = profile.medicalHistory.some((c) => c.toLowerCase().includes("maag"));
  if (profile.goal === "Turunkan berat badan") {
    return Math.min(3500, Math.max(1400, tdee - (hasMaag ? 300 : 500)));
  }
  if (profile.goal === "Bentuk otot") {
    return Math.min(4000, Math.max(1600, tdee + 250));
  }
  return tdee;
}

function buildLocalDeliberationPreview(profile: UserProfile): DeliberationMessage[] {
  const bmi = computeBmi(profile);
  const hasMaag = profile.medicalHistory.some((c) => c.toLowerCase().includes("maag"));
  const allergiesStr =
    profile.foodAllergies.length === 0
      ? "tidak ada alergi"
      : `alergi ${profile.foodAllergies.join(", ").toLowerCase()}`;
  const condStr =
    profile.medicalHistory.length === 0
      ? "tanpa riwayat kondisi khusus"
      : `riwayat ${profile.medicalHistory.join(", ").toLowerCase()}`;
  const workoutHour = profile.busiestTime === "Siang" ? "06.00" : "17.00";
  const targetKcal = estimateTargetCalories(profile);

  return [
    {
      agent: "coordinator",
      tag: "Baru saja",
      message: `Profil diterima: ${profile.age} tahun, ${Math.round(profile.heightCm)} cm, ${Math.round(profile.weightKg)} kg (BMI ${bmi.value.toFixed(1).replace(".", ",")}). Saya minta usulan dari setiap agen.`,
    },
    {
      agent: "nutrition",
      tag: "Usulan 1",
      message: `Kebutuhan energimu sekitar ${targetKcal + (hasMaag ? 300 : 500)} kkal per hari. Saya usulkan defisit ${hasMaag ? 500 : 300} kkal.`,
    },
    {
      agent: "medical",
      tag: "Koreksi",
      message: hasMaag
        ? `Tahan dulu, ada riwayat maag dan ${allergiesStr}. Saya batasi defisit menjadi 300 kkal dan makan dibagi 4 kali sehari.`
        : `Kondisi tercatat (${condStr}, ${allergiesStr}). Semua menu dan intensitas disaring demi keamanan.`,
    },
    {
      agent: "fitness",
      tag: "Usulan 2",
      message: "Saya usulkan 4 sesi per minggu: jogging ringan, bersepeda, latihan beban.",
    },
    {
      agent: "behavioral",
      tag: "Penyesuaian",
      message: `Waktu tersibukmu ${profile.busiestTime.toLowerCase()}, jadi latihan saya letakkan pukul ${workoutHour}.`,
    },
  ];
}

export function useHabitFitStore() {
  const [profile, setProfile] = useState<UserProfile>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.profile) return parsed.profile as UserProfile;
      }
    } catch {
      // Ignore storage errors
    }
    return DEFAULT_PROFILE;
  });

  const [targetCalories, setTargetCalories] = useState<number>(2300);
  const [targetProteinG, setTargetProteinG] = useState<number>(101);
  const [streakDays] = useState<number>(7);
  const [medicalVetoTriggered, setMedicalVetoTriggered] = useState<boolean>(true);
  const [medicalAdjustmentNote] = useState<string>("Defisit 500 → 300 kkal");
  const [medicalAdjustmentDetail, setMedicalAdjustmentDetail] = useState<string>(
    "Riwayat maag; jadwal makan dibagi 4 kali"
  );
  const [coordinatorBanner, setCoordinatorBanner] = useState<string>(
    "Rencana hari ini siap. Latihan jogging ringan pukul 06.00. Catat sarapanmu di tab Nutrisi."
  );
  const [progressEvalNote] = useState<string>(
    "Turun 0,4 kg per minggu, sesuai rencana (0,3 kg). Rencana dipertahankan 2 minggu lagi."
  );

  const [agendas, setAgendas] = useState<AgendaItem[]>(DEFAULT_AGENDAS);
  const [weeklyRoutines] = useState<WeeklyRoutine[]>(DEFAULT_ROUTINES);
  const [loggedMeals, setLoggedMeals] = useState<MealLog[]>(DEFAULT_MEALS);
  const [weightHistory, setWeightHistory] = useState<WeightEntry[]>(DEFAULT_WEIGHTS);
  const [deliberationMessages, setDeliberationMessages] = useState<DeliberationMessage[]>(
    () => buildLocalDeliberationPreview(DEFAULT_PROFILE)
  );
  const [isDeliberating, setIsDeliberating] = useState<boolean>(false);
  const [providerSummary, setProviderSummary] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ profile }));
    } catch {
      // Ignore storage quota errors
    }
  }, [profile]);

  const consumedCalories = useMemo(
    () => loggedMeals.reduce((sum, item) => sum + item.caloriesKcal, 0),
    [loggedMeals]
  );

  const consumedProtein = useMemo(
    () => loggedMeals.reduce((sum, item) => sum + item.proteinG, 0),
    [loggedMeals]
  );

  const remainingCalories = Math.max(0, targetCalories - consumedCalories);

  const latestWeight =
    weightHistory.length > 0
      ? weightHistory[weightHistory.length - 1].weightKg
      : profile.weightKg;

  const totalWeightDrop =
    weightHistory.length >= 2
      ? Number((weightHistory[weightHistory.length - 1].weightKg - weightHistory[0].weightKg).toFixed(1))
      : 0;

  const safeRecommendedMeals = useMemo(() => {
    const allergies = new Set(profile.foodAllergies.map((a) => a.toLowerCase()));
    const conditions = new Set(profile.medicalHistory.map((m) => m.toLowerCase()));
    return RECOMMENDED_MEALS_CATALOG.filter((meal) => {
      const hasAllergy = meal.allergens.some((a) => allergies.has(a.toLowerCase()));
      const hasContra = meal.contraindications.some((c) => conditions.has(c.toLowerCase()));
      return !hasAllergy && !hasContra;
    });
  }, [profile.foodAllergies, profile.medicalHistory]);

  const filteredOutMealsCount =
    RECOMMENDED_MEALS_CATALOG.length - safeRecommendedMeals.length;

  const fillSampleData = useCallback(() => {
    setProfile((prev) => ({
      ...prev,
      displayName: "Budi Santoso",
      email: "budi@sehat.id",
      age: 24,
      heightCm: 170,
      weightKg: 72,
      targetWeightKg: 66,
      foodAllergies: ["Kacang", "Seafood"],
      medicalHistory: ["Maag"],
    }));
  }, []);

  const signUpOrContinue = useCallback(
    async (params: { name: string; email: string; password: string }) => {
      const cleanName = params.name.trim() || "Nirel";
      const cleanEmail = params.email.trim() || "nirel@contoh.id";
      setProfile((prev) => ({
        ...prev,
        displayName: cleanName,
        email: cleanEmail,
      }));
      if (isSupabaseConfigured && supabase) {
        try {
          await supabase.auth.signUp({
            email: cleanEmail,
            password: params.password,
            options: { data: { display_name: cleanName } },
          });
        } catch {
          // Allow prototype flow even if already registered
        }
      }
    },
    []
  );

  const runDeliberation = useCallback(async () => {
    setIsDeliberating(true);
    setDeliberationMessages(buildLocalDeliberationPreview(profile));

    let userId: string | undefined;
    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase.auth.getUser();
      userId = data.user?.id;
    }

    const live = await runMultiAgentConsultation(profile, userId);
    if (live && typeof live.agent_reasoning === "object" && live.agent_reasoning !== null) {
      if (typeof live.daily_calorie_target_kcal === "number") {
        setTargetCalories(Math.round(live.daily_calorie_target_kcal));
      }
      if (typeof live.daily_protein_target_g === "number") {
        setTargetProteinG(live.daily_protein_target_g);
      }
      if (typeof live.medical_veto_triggered === "boolean") {
        setMedicalVetoTriggered(live.medical_veto_triggered);
      }
      if (typeof live.medical_adjustment_note === "string" && live.medical_adjustment_note) {
        setMedicalAdjustmentDetail(live.medical_adjustment_note);
      }
      if (typeof live.summary === "string" && live.summary) {
        setCoordinatorBanner(live.summary);
      }

      const feed = live.deliberation_feed;
      const reasoning = live.agent_reasoning as Record<string, Record<string, unknown>>;
      if (Array.isArray(feed) && feed.length > 0) {
        const bmi = computeBmi(profile);
        setDeliberationMessages([
          {
            agent: "coordinator",
            tag: "Baru saja",
            message: `Profil diterima: ${profile.age} tahun, ${Math.round(profile.heightCm)} cm, ${Math.round(profile.weightKg)} kg (BMI ${bmi.value.toFixed(1).replace(".", ",")}). Saya minta usulan dari setiap agen.`,
          },
          ...feed.map((item) => {
            const rec = item as Record<string, unknown>;
            const agentName = String(rec.agent || "Coordinator");
            const raw = reasoning[agentName];
            return {
              agent: domainFromName(agentName),
              tag: String(rec.tag || "Usulan"),
              message: String(rec.summary || ""),
              fullRationale: raw?.auditable_rationale
                ? String(raw.auditable_rationale)
                : undefined,
              modelUsed: rec.model_used ? String(rec.model_used) : undefined,
              providerUsed: rec.provider_used ? String(rec.provider_used) : undefined,
              latencyMs: typeof rec.latency_ms === "number" ? Math.round(rec.latency_ms) : undefined,
            };
          }),
        ]);
      }
      setProviderSummary(
        live.fallback_triggered ? "OpenRouter (Failover)" : "Gemini / OpenRouter"
      );
    } else {
      setTargetCalories(estimateTargetCalories(profile));
      setTargetProteinG(Math.round(profile.weightKg * 1.4));
      setMedicalVetoTriggered(
        profile.medicalHistory.length > 0 || profile.foodAllergies.length > 0
      );
      setDeliberationMessages(buildLocalDeliberationPreview(profile));
      setProviderSummary("Mode Simulasi Lokal (API Key belum diisi)");
    }

    setIsDeliberating(false);
  }, [profile]);

  const toggleAgenda = useCallback((id: string) => {
    setAgendas((prev) =>
      prev.map((a) => (a.id === id ? { ...a, isCompleted: !a.isCompleted } : a))
    );
  }, []);

  const addAgenda = useCallback(
    (item: Omit<AgendaItem, "id" | "isCompleted">) => {
      setAgendas((prev) => [
        ...prev,
        { ...item, id: `a_${Date.now()}`, isCompleted: false },
      ]);
    },
    []
  );

  const addMealLog = useCallback((meal: Omit<MealLog, "id">) => {
    setLoggedMeals((prev) => [...prev, { ...meal, id: `m_${Date.now()}` }]);
  }, []);

  const removeMealLog = useCallback((id: string) => {
    setLoggedMeals((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const scanFoodPhoto = useCallback(
    async (file: File): Promise<FoodVisionResult> => {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("Gagal membaca file gambar"));
        reader.readAsDataURL(file);
      });

      let userId: string | undefined;
      if (isSupabaseConfigured && supabase) {
        const { data } = await supabase.auth.getUser();
        userId = data.user?.id;
      }

      const live = await analyzeFoodPhotoBase64({
        imageBase64: base64,
        mimeType: file.type || "image/jpeg",
        profile,
        userId,
      });

      if (live) return live;

      return {
        food_name: "Nasi tim ayam + sayur kukus (Estimasi Lokal)",
        estimated_portion: "1 mangkuk sedang",
        calories_kcal: 380,
        protein_g: 24,
        carbs_g: 46,
        fat_g: 9,
        is_safe: true,
        medical_safety_status: "safe",
        medical_warning:
          "Aman untuk riwayat maag dan bebas kacang/seafood. (Isi GEMINI_API_KEY di .env untuk analisis foto AI langsung).",
        nutrition_note: "Sumber protein lembut dengan indeks iritasi lambung rendah.",
        provider_used: "local-preview",
      };
    },
    [profile]
  );

  const addWeightEntry = useCallback(
    (newWeight: number) => {
      const delta = Number((newWeight - latestWeight).toFixed(1));
      const now = new Date();
      const months = [
        "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
        "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
      ];
      const dateLabel = `${now.getDate()} ${months[now.getMonth()]}`;
      setWeightHistory((prev) => [...prev, { dateLabel, weightKg: newWeight, deltaKg: delta }]);
      setProfile((prev) => ({ ...prev, weightKg: newWeight }));
    },
    [latestWeight]
  );

  const resetAllData = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setProfile(DEFAULT_PROFILE);
    setLoggedMeals(DEFAULT_MEALS);
    setAgendas(DEFAULT_AGENDAS);
    setWeightHistory(DEFAULT_WEIGHTS);
    setDeliberationMessages(buildLocalDeliberationPreview(DEFAULT_PROFILE));
  }, []);

  return {
    profile,
    setProfile,
    targetCalories,
    targetProteinG,
    streakDays,
    medicalVetoTriggered,
    medicalAdjustmentNote,
    medicalAdjustmentDetail,
    coordinatorBanner,
    progressEvalNote,
    agendas,
    weeklyRoutines,
    loggedMeals,
    weightHistory,
    deliberationMessages,
    isDeliberating,
    providerSummary,
    consumedCalories,
    consumedProtein,
    remainingCalories,
    latestWeight,
    totalWeightDrop,
    safeRecommendedMeals,
    filteredOutMealsCount,
    fillSampleData,
    signUpOrContinue,
    runDeliberation,
    toggleAgenda,
    addAgenda,
    addMealLog,
    removeMealLog,
    scanFoodPhoto,
    addWeightEntry,
    resetAllData,
  };
}
