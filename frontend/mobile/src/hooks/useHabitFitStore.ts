import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  analyzeFoodPhotoBase64,
  computeBmi,
  describeApiError,
  runMultiAgentConsultation,
} from "../lib/api";
import {
  RECOMMENDED_MEALS_CATALOG,
  buildAgendaFromPlan,
  buildLocalPlan,
  buildProgressNote,
  computeStreak,
  dateLabel,
  estimateTargetCalories,
  estimateTargetProtein,
  filterSafeMeals,
  hasCondition,
  newId,
  parseAiPlan,
  todayISO,
} from "../lib/health";
import { prepareImageForUpload } from "../lib/image";
import { clearState, loadState, saveState, type PersistedState } from "../lib/storage";
import { isSupabaseConfigured, supabase } from "../lib/supabase";
import * as sync from "../lib/sync";
import type {
  AgentDomain,
  AgendaItem,
  AiPlan,
  DeliberationMessage,
  FoodVisionResult,
  MealLog,
  UserProfile,
  WeeklyRoutine,
  WeightEntry,
} from "../types/habitfit";

const DEFAULT_PROFILE: UserProfile = {
  displayName: "",
  email: "",
  sex: "male",
  age: 25,
  heightCm: 170,
  weightKg: 65,
  targetWeightKg: 60,
  foodAllergies: [],
  medicalHistory: [],
  dietPreference: "Bebas",
  activityLevel: "Sedang",
  wakeTime: "06:00",
  busiestTime: "Siang",
  goal: "Turunkan berat badan",
};

const NO_PLAN_BANNER =
  "Belum ada rencana. Lengkapi data dan jalankan konsultasi agar kelima agen menyusun rencanamu.";
const MAX_ACTIVITY_DAYS = 90;

export interface AuthResult {
  ok: boolean;
  message?: string;
  /** Pengguna sudah punya profil onboarding di server (login dari perangkat lain). */
  onboarded?: boolean;
}

function domainFromName(name: string): AgentDomain {
  const lower = name.toLowerCase();
  if (lower.includes("medical")) return "medical";
  if (lower.includes("nutrition")) return "nutrition";
  if (lower.includes("fitness")) return "fitness";
  if (lower.includes("behavioral")) return "behavioral";
  if (lower.includes("progress")) return "progress";
  return "coordinator";
}

function translateAuthError(message: string): string {
  const text = message.toLowerCase();
  if (text.includes("invalid login")) return "Email atau kata sandi salah.";
  if (text.includes("not confirmed")) return "Email belum dikonfirmasi. Cek kotak masuk kamu.";
  if (text.includes("already registered")) return "Email sudah terdaftar. Pilih Masuk.";
  if (text.includes("password")) return "Kata sandi tidak memenuhi syarat (minimal 6 karakter).";
  if (text.includes("rate limit") || text.includes("too many")) return "Terlalu banyak percobaan. Coba lagi nanti.";
  if (text.includes("fetch") || text.includes("network")) return "Tidak dapat terhubung ke server autentikasi.";
  return "Autentikasi gagal. Coba lagi.";
}

function buildLocalDeliberationPreview(profile: UserProfile, note: string): DeliberationMessage[] {
  const bmi = computeBmi(profile);
  const hasMaag = hasCondition(profile, "maag");
  const allergiesStr =
    profile.foodAllergies.length === 0
      ? "tidak ada alergi"
      : `alergi ${profile.foodAllergies.join(", ").toLowerCase()}`;
  const targetKcal = estimateTargetCalories(profile);
  const workoutHour = profile.busiestTime === "Siang" ? "06.00" : "17.00";
  return [
    {
      agent: "coordinator",
      tag: "Simulasi",
      message: `Mode simulasi lokal: ${note}. Percakapan di bawah dibuat dari aturan sederhana di perangkat, bukan oleh AI.`,
    },
    {
      agent: "nutrition",
      tag: "Usulan",
      message: `BMI ${bmi.value.toFixed(1).replace(".", ",")}. Estimasi target sekitar ${targetKcal} kkal per hari.`,
    },
    {
      agent: "medical",
      tag: "Koreksi",
      message: hasMaag
        ? `Ada riwayat maag dan ${allergiesStr}. Defisit dibatasi dan makan dibagi 4 kali sehari.`
        : `Kondisi tercatat: ${allergiesStr}. Menu disaring sesuai alergi.`,
    },
    {
      agent: "fitness",
      tag: "Usulan",
      message: "Mulai dengan aktivitas ringan 30 menit, naikkan bertahap.",
    },
    {
      agent: "behavioral",
      tag: "Penyesuaian",
      message: `Waktu tersibukmu ${profile.busiestTime.toLowerCase()}, jadi latihan ditaruh pukul ${workoutHour}.`,
    },
  ];
}

function mergeById<T extends { id: string }>(local: T[], remote: T[]): T[] {
  const map = new Map<string, T>();
  local.forEach((item) => map.set(item.id, item));
  remote.forEach((item) => map.set(item.id, item));
  return [...map.values()];
}

export function useHabitFitStore() {
  const [persisted] = useState(() => loadState());
  const today = todayISO();

  const [profile, setProfile] = useState<UserProfile>(persisted?.profile ?? DEFAULT_PROFILE);
  const [consent, setConsentState] = useState<boolean>(persisted?.consent ?? false);
  const [onboarded, setOnboarded] = useState<boolean>(persisted?.onboarded ?? false);

  const [targetCalories, setTargetCalories] = useState<number>(
    persisted?.targetCalories ?? estimateTargetCalories(persisted?.profile ?? DEFAULT_PROFILE)
  );
  const [targetProteinG, setTargetProteinG] = useState<number>(
    persisted?.targetProteinG ?? estimateTargetProtein(persisted?.profile ?? DEFAULT_PROFILE)
  );
  const [medicalVetoTriggered, setMedicalVetoTriggered] = useState<boolean>(
    persisted?.medicalVetoTriggered ?? false
  );
  const [medicalAdjustmentDetail, setMedicalAdjustmentDetail] = useState<string>(
    persisted?.medicalAdjustmentDetail ?? ""
  );
  const [coordinatorBanner, setCoordinatorBanner] = useState<string>(
    persisted?.coordinatorBanner ?? NO_PLAN_BANNER
  );
  const [aiPlan, setAiPlan] = useState<AiPlan | null>(persisted?.aiPlan ?? null);

  const [agendas, setAgendas] = useState<AgendaItem[]>(() => {
    const saved = persisted?.agendas ?? [];
    if (persisted?.agendaDate === today) return saved;
    // Hari baru: rutinitas dari rencana tetap ada, centang direset, item manual kemarin dibuang.
    return saved.filter((a) => a.source !== "manual").map((a) => ({ ...a, isCompleted: false }));
  });
  const [loggedMeals, setLoggedMeals] = useState<MealLog[]>(
    (persisted?.loggedMeals ?? []).filter((m) => m.loggedDate === today)
  );
  const [weightHistory, setWeightHistory] = useState<WeightEntry[]>(persisted?.weightHistory ?? []);
  const [activityDates, setActivityDates] = useState<string[]>(persisted?.activityDates ?? []);
  // Belum ada fitur pengelolaan rutinitas mingguan. Daftar dikosongkan agar tidak menampilkan data contoh.
  const [weeklyRoutines] = useState<WeeklyRoutine[]>([]);

  const [deliberationMessages, setDeliberationMessages] = useState<DeliberationMessage[]>([]);
  const [isDeliberating, setIsDeliberating] = useState<boolean>(false);
  const [providerSummary, setProviderSummary] = useState<string | null>(null);

  const [userId, setUserId] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(!isSupabaseConfigured);
  const syncedUser = useRef<string | null>(null);
  const stateRef = useRef({ profile, onboarded, loggedMeals, weightHistory, agendas });
  stateRef.current = { profile, onboarded, loggedMeals, weightHistory, agendas };

  // --- Persistensi lokal --------------------------------------------------------------
  useEffect(() => {
    const snapshot: PersistedState = {
      version: 2,
      profile,
      consent,
      onboarded,
      targetCalories,
      targetProteinG,
      medicalVetoTriggered,
      medicalAdjustmentDetail,
      coordinatorBanner,
      aiPlan,
      agendas,
      agendaDate: todayISO(),
      loggedMeals,
      weightHistory,
      activityDates,
    };
    saveState(snapshot);
  }, [
    profile,
    consent,
    onboarded,
    targetCalories,
    targetProteinG,
    medicalVetoTriggered,
    medicalAdjustmentDetail,
    coordinatorBanner,
    aiPlan,
    agendas,
    loggedMeals,
    weightHistory,
    activityDates,
  ]);

  // --- Sesi Supabase & sinkronisasi ---------------------------------------------------
  const syncFromServer = useCallback(async (uid: string): Promise<boolean> => {
    const current = stateRef.current;
    const snapshot = await sync.pullSnapshot(uid, todayISO(), current.profile);
    if (!snapshot) return current.onboarded;

    let nowOnboarded = current.onboarded;
    if (!current.onboarded && snapshot.profile) {
      setProfile(snapshot.profile.profile);
      setConsentState(snapshot.profile.consent);
      setOnboarded(true);
      nowOnboarded = true;
    }

    const localMeals = current.loggedMeals;
    const remoteMealIds = new Set(snapshot.meals.map((m) => m.id));
    localMeals.filter((m) => !remoteMealIds.has(m.id)).forEach((m) => void sync.upsertMeal(uid, m));
    setLoggedMeals(mergeById(localMeals, snapshot.meals));

    const localWeights = current.weightHistory;
    const remoteWeightIds = new Set(snapshot.weights.map((w) => w.id));
    localWeights.filter((w) => !remoteWeightIds.has(w.id)).forEach((w) => void sync.upsertWeight(uid, w));
    setWeightHistory(
      mergeById(localWeights, snapshot.weights).sort((a, b) => a.isoDate.localeCompare(b.isoDate))
    );

    if (snapshot.agendas.length > 0) {
      setAgendas(snapshot.agendas.sort((a, b) => a.timeLabel.localeCompare(b.timeLabel)));
    } else if (current.agendas.length > 0) {
      void sync.replaceAgendas(uid, todayISO(), current.agendas);
    }
    return nowOnboarded;
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    void sync.getSession().then(async (session) => {
      if (cancelled) return;
      if (session) {
        setUserId(session.userId);
        if (syncedUser.current !== session.userId) {
          syncedUser.current = session.userId;
          await syncFromServer(session.userId);
        }
      }
      if (!cancelled) setAuthReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user.id ?? null);
      if (!session) syncedUser.current = null;
    });
    return () => {
      cancelled = true;
      data.subscription.unsubscribe();
    };
  }, [syncFromServer]);

  // --- Turunan ------------------------------------------------------------------------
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
    weightHistory.length > 0 ? weightHistory[weightHistory.length - 1].weightKg : profile.weightKg;
  const totalWeightDrop =
    weightHistory.length >= 2
      ? Number((weightHistory[weightHistory.length - 1].weightKg - weightHistory[0].weightKg).toFixed(1))
      : 0;
  const streakDays = useMemo(() => computeStreak(activityDates, todayISO()), [activityDates]);
  const progressEvalNote = useMemo(
    () => buildProgressNote(weightHistory, profile),
    [weightHistory, profile]
  );
  const safeRecommendedMeals = useMemo(
    () => filterSafeMeals(RECOMMENDED_MEALS_CATALOG, profile),
    [profile]
  );
  const filteredOutMealsCount = RECOMMENDED_MEALS_CATALOG.length - safeRecommendedMeals.length;
  const medicalAdjustmentNote = aiPlan?.adjustments.length
    ? "Disesuaikan penjaga keamanan sistem"
    : medicalVetoTriggered
      ? "Disesuaikan Medical AI"
      : "Tidak ada penyesuaian";

  const markActivity = useCallback(() => {
    const day = todayISO();
    setActivityDates((prev) =>
      prev.includes(day) ? prev : [...prev, day].slice(-MAX_ACTIVITY_DAYS)
    );
  }, []);

  // --- Aksi: akun ---------------------------------------------------------------------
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

  const authenticate = useCallback(
    async (
      params: { name: string; email: string; password: string },
      mode: "signup" | "login"
    ): Promise<AuthResult> => {
      const cleanName = params.name.trim() || "Pengguna";
      const cleanEmail = params.email.trim();
      if (!isSupabaseConfigured || !supabase) {
        setProfile((prev) => ({ ...prev, displayName: cleanName, email: cleanEmail }));
        return { ok: true, onboarded };
      }
      if (mode === "login") {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password: params.password,
        });
        if (error || !data.user) {
          return { ok: false, message: translateAuthError(error?.message ?? "") };
        }
        setUserId(data.user.id);
        syncedUser.current = data.user.id;
        const isOnboarded = await syncFromServer(data.user.id);
        setProfile((prev) => ({ ...prev, email: cleanEmail }));
        return { ok: true, onboarded: isOnboarded };
      }
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password: params.password,
        options: { data: { display_name: cleanName } },
      });
      if (error) return { ok: false, message: translateAuthError(error.message) };
      if (!data.session) {
        return {
          ok: false,
          message: "Akun dibuat. Cek email untuk konfirmasi, lalu pilih Masuk.",
        };
      }
      setUserId(data.user?.id ?? null);
      syncedUser.current = data.user?.id ?? null;
      setProfile((prev) => ({ ...prev, displayName: cleanName, email: cleanEmail }));
      return { ok: true, onboarded: false };
    },
    [onboarded, syncFromServer]
  );

  const resetLocalState = useCallback(() => {
    clearState();
    setProfile(DEFAULT_PROFILE);
    setConsentState(false);
    setOnboarded(false);
    setTargetCalories(estimateTargetCalories(DEFAULT_PROFILE));
    setTargetProteinG(estimateTargetProtein(DEFAULT_PROFILE));
    setMedicalVetoTriggered(false);
    setMedicalAdjustmentDetail("");
    setCoordinatorBanner(NO_PLAN_BANNER);
    setAiPlan(null);
    setAgendas([]);
    setLoggedMeals([]);
    setWeightHistory([]);
    setActivityDates([]);
    setDeliberationMessages([]);
    setProviderSummary(null);
  }, []);

  const signOut = useCallback(async () => {
    if (supabase) await supabase.auth.signOut();
    syncedUser.current = null;
    setUserId(null);
    resetLocalState(); // perangkat bisa dipakai bergantian, jangan sisakan data kesehatan
  }, [resetLocalState]);

  const resetAllData = useCallback(async () => {
    if (userId) await sync.deleteAllRemote(userId);
    await signOut();
  }, [userId, signOut]);

  const setConsent = useCallback(
    (value: boolean) => {
      setConsentState(value);
      if (userId) void sync.pushProfile(userId, stateRef.current.profile, value);
    },
    [userId]
  );

  const completeOnboarding = useCallback(() => {
    setOnboarded(true);
    if (userId) void sync.pushProfile(userId, stateRef.current.profile, consent);
  }, [userId, consent]);

  // --- Aksi: konsultasi AI ------------------------------------------------------------
  const applyLocalFallback = useCallback((current: UserProfile, note: string) => {
    const plan = buildLocalPlan(current, note);
    setTargetCalories(estimateTargetCalories(current));
    setTargetProteinG(estimateTargetProtein(current));
    setMedicalVetoTriggered(current.medicalHistory.length > 0 || current.foodAllergies.length > 0);
    setMedicalAdjustmentDetail(
      current.medicalHistory.length > 0
        ? `Penyesuaian aturan sederhana untuk ${current.medicalHistory.join(", ")}`
        : ""
    );
    setCoordinatorBanner(plan.summary);
    setAiPlan(plan);
    setDeliberationMessages(buildLocalDeliberationPreview(current, note));
    setProviderSummary(`Mode simulasi lokal: ${note}`);
    return plan;
  }, []);

  const runDeliberation = useCallback(async () => {
    setIsDeliberating(true);
    let plan: AiPlan;
    try {
      let note: string | null = null;
      let token: string | null = null;
      if (!consent) {
        note = "izin pengolahan data kesehatan belum diberikan";
      } else if (supabase) {
        const session = await sync.getSession();
        if (!session) note = describeApiError("unauthorized").toLowerCase();
        token = session?.accessToken ?? null;
      }

      if (note === null) {
        const result = await runMultiAgentConsultation(profile, { token, consent });
        const parsed = result.ok ? parseAiPlan(result.data) : null;
        if (result.ok && parsed) {
          const raw = result.data;
          if (typeof raw.daily_calorie_target_kcal === "number") {
            setTargetCalories(Math.round(raw.daily_calorie_target_kcal));
          }
          if (typeof raw.daily_protein_target_g === "number") {
            setTargetProteinG(Math.round(raw.daily_protein_target_g));
          }
          setMedicalVetoTriggered(raw.medical_veto_triggered === true);
          setMedicalAdjustmentDetail(
            typeof raw.medical_adjustment_note === "string" ? raw.medical_adjustment_note : ""
          );
          setCoordinatorBanner(parsed.summary || NO_PLAN_BANNER);
          setAiPlan(parsed);
          plan = parsed;

          const feed = raw.deliberation_feed;
          const reasoning = (raw.agent_reasoning ?? {}) as Record<string, Record<string, unknown>>;
          const bmi = computeBmi(profile);
          const items = Array.isArray(feed) ? feed : [];
          setDeliberationMessages([
            {
              agent: "coordinator",
              tag: "Baru saja",
              message: `Profil diterima: ${profile.age} tahun, ${Math.round(profile.heightCm)} cm, ${Math.round(profile.weightKg)} kg (BMI ${bmi.value.toFixed(1).replace(".", ",")}). Coordinator meminta usulan dari setiap agen.`,
            },
            ...items.map((item) => {
              const rec = item as Record<string, unknown>;
              const agentName = String(rec.agent || "Coordinator");
              const detail = reasoning[agentName];
              return {
                agent: domainFromName(agentName),
                tag: String(rec.tag || "Usulan"),
                message: String(rec.summary || ""),
                fullRationale: detail?.auditable_rationale ? String(detail.auditable_rationale) : undefined,
                modelUsed: rec.model_used ? String(rec.model_used) : undefined,
                providerUsed: rec.provider_used ? String(rec.provider_used) : undefined,
                latencyMs: typeof rec.latency_ms === "number" ? Math.round(rec.latency_ms) : undefined,
              };
            }),
          ]);
          const providers = (raw.agent_providers ?? {}) as Record<string, unknown>;
          const main = providers.HabitFit ? String(providers.HabitFit) : "AI";
          setProviderSummary(
            raw.fallback_triggered === true ? `${main} (failover aktif)` : main
          );
        } else {
          note = result.ok
            ? "format respons AI tidak dikenali"
            : describeApiError(result.kind).toLowerCase();
          plan = applyLocalFallback(profile, note);
        }
      } else {
        plan = applyLocalFallback(profile, note);
      }

      // Agenda dari rencana menggantikan agenda lama dari rencana, agenda manual dipertahankan.
      const planAgendas = buildAgendaFromPlan(plan, profile);
      setAgendas((prev) => [...planAgendas, ...prev.filter((a) => a.source === "manual")]);
      if (userId) void sync.replaceAgendas(userId, todayISO(), planAgendas);
    } finally {
      setIsDeliberating(false);
    }
  }, [applyLocalFallback, consent, profile, userId]);

  // --- Aksi: harian -------------------------------------------------------------------
  const toggleAgenda = useCallback(
    (id: string) => {
      const target = stateRef.current.agendas.find((a) => a.id === id);
      if (!target) return;
      const completed = !target.isCompleted;
      setAgendas((prev) => prev.map((a) => (a.id === id ? { ...a, isCompleted: completed } : a)));
      if (completed) markActivity();
      if (userId) void sync.setAgendaCompleted(userId, id, completed);
    },
    [markActivity, userId]
  );

  const addAgenda = useCallback(
    (item: Omit<AgendaItem, "id" | "isCompleted">) => {
      const created: AgendaItem = { ...item, id: newId(), isCompleted: false, source: "manual" };
      setAgendas((prev) => [...prev, created].sort((a, b) => a.timeLabel.localeCompare(b.timeLabel)));
      if (userId) void sync.replaceAgendas(userId, todayISO(), [...stateRef.current.agendas, created]);
    },
    [userId]
  );

  const addMealLog = useCallback(
    (meal: Omit<MealLog, "id" | "loggedDate">) => {
      const created: MealLog = { ...meal, id: newId(), loggedDate: todayISO() };
      setLoggedMeals((prev) => [...prev, created]);
      markActivity();
      if (userId) void sync.upsertMeal(userId, created);
    },
    [markActivity, userId]
  );

  const removeMealLog = useCallback(
    (id: string) => {
      setLoggedMeals((prev) => prev.filter((m) => m.id !== id));
      if (userId) void sync.deleteMeal(userId, id);
    },
    [userId]
  );

  const scanFoodPhoto = useCallback(
    async (file: File): Promise<FoodVisionResult> => {
      if (!consent) {
        throw new Error("Izin pengolahan data kesehatan belum diberikan. Aktifkan di tab Profil.");
      }
      let token: string | null = null;
      if (supabase) {
        const session = await sync.getSession();
        if (!session) throw new Error(`${describeApiError("unauthorized")}. Masuk dulu.`);
        token = session.accessToken;
      }
      const prepared = await prepareImageForUpload(file);
      const result = await analyzeFoodPhotoBase64({
        imageBase64: prepared.dataUrl,
        mimeType: prepared.mimeType,
        profile,
        token,
        consent,
      });
      if (!result.ok) throw new Error(describeApiError(result.kind));
      return result.data;
    },
    [consent, profile]
  );

  const addWeightEntry = useCallback(
    (newWeight: number) => {
      const now = new Date();
      const iso = todayISO(now);
      const previous = weightHistory.filter((w) => w.isoDate !== iso);
      const base = previous.length > 0 ? previous[previous.length - 1].weightKg : newWeight;
      const existing = weightHistory.find((w) => w.isoDate === iso);
      const entry: WeightEntry = {
        id: existing?.id ?? newId(),
        isoDate: iso,
        dateLabel: dateLabel(now),
        weightKg: newWeight,
        deltaKg: Number((newWeight - base).toFixed(1)),
      };
      setWeightHistory([...previous, entry]);
      setProfile((prev) => ({ ...prev, weightKg: newWeight }));
      markActivity();
      if (userId) void sync.upsertWeight(userId, entry);
    },
    [markActivity, userId, weightHistory]
  );

  return {
    profile,
    setProfile,
    consent,
    setConsent,
    onboarded,
    completeOnboarding,
    userId,
    authReady,
    targetCalories,
    targetProteinG,
    streakDays,
    medicalVetoTriggered,
    medicalAdjustmentNote,
    medicalAdjustmentDetail,
    coordinatorBanner,
    progressEvalNote,
    aiPlan,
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
    authenticate,
    signOut,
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
