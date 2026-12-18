import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  analyzeFoodPhotoBase64,
  computeBmi,
  describeApiError,
  generateDailyMeals,
  generatePantryMeals,
  generateWeeklyReview,
  generateWorkout,
  runMultiAgentConsultation,
} from "../lib/api";
import { parseDailyMeals, parsePantry, parseWorkout, recordIntake, workoutKey } from "../lib/coach";
import {
  buildAgendaFromPlan,
  buildLocalPlan,
  buildProgressNote,
  computeGoalPercent,
  computeStreak,
  dateLabel,
  estimateTargetCalories,
  estimateTargetProtein,
  hasCondition,
  newId,
  oneSentence,
  parseAiPlan,
  shouldCelebrateGoal,
  todayISO,
} from "../lib/health";
import {
  clearSession,
  loadSession,
  loginAccount,
  logoutAccount,
  registerAccount,
  saveSession,
  type Session,
} from "../lib/auth";
import { prepareImageForUpload } from "../lib/image";
import { disablePush } from "../lib/push";
import { buildWeekDays, localWeeklyReview, weekStats } from "../lib/weekly";
import { ensurePlanDefaults, personalTimes } from "../lib/schedule";
import { clearState, loadState, saveState, type PersistedState } from "../lib/storage";
import {
  clearSyncMeta,
  deleteRemoteState,
  fetchRemoteState,
  hashState,
  loadSyncMeta,
  pushRemoteState,
  saveSyncMeta,
} from "../lib/sync";
import type {
  AgentDomain,
  AgendaItem,
  AiPlan,
  DailyIntake,
  DailyMeals,
  DeliberationMessage,
  FoodVisionResult,
  MainTab,
  MealLog,
  PantryResult,
  UserProfile,
  WeeklyReview,
  WeeklyRoutine,
  WeightEntry,
  WorkoutPlan,
} from "../types/habitfit";

export type DailyMealsStatus = "idle" | "loading" | "error";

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
/** Jeda sebelum perubahan dikirim ke server, agar ketukan beruntun dikirim sekali. */
const SYNC_DELAY_MS = 1500;
const SYNC_RETRY_MS = 30_000;
const SYNC_MAX_RETRIES = 5;

export interface AuthResult {
  ok: boolean;
  message?: string;
  /** Akun ini sudah pernah menyelesaikan onboarding di perangkat ini. */
  onboarded?: boolean;
  /** Tampilkan tutorial perkenalan sebelum mengisi data (pengguna baru). */
  showIntro?: boolean;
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

function buildLocalDeliberationPreview(profile: UserProfile, note: string): DeliberationMessage[] {
  const bmi = computeBmi(profile);
  const hasMaag = hasCondition(profile, "maag");
  const allergiesStr =
    profile.foodAllergies.length === 0
      ? "tidak ada alergi"
      : `alergi ${profile.foodAllergies.join(", ").toLowerCase()}`;
  const targetKcal = estimateTargetCalories(profile);
  const workoutHour = personalTimes(profile).workout;
  return [
    {
      agent: "coordinator",
      tag: "Simulasi",
      message: `Simulasi lokal (${note}), bukan hasil AI.`,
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

export function useHabitFitStore() {
  const [persisted] = useState(() => loadState());
  const today = todayISO();

  const [profile, setProfile] = useState<UserProfile>(persisted?.profile ?? DEFAULT_PROFILE);
  const [consent, setConsentState] = useState<boolean>(persisted?.consent ?? false);
  const [onboarded, setOnboarded] = useState<boolean>(persisted?.onboarded ?? false);
  const [toursSeen, setToursSeen] = useState<Partial<Record<MainTab, boolean>>>(() => {
    const saved = persisted?.toursSeen ?? {};
    return persisted?.homeTourSeen ? { beranda: true, ...saved } : saved;
  });
  const homeTourSeen = Boolean(toursSeen.beranda);
  const [celebratedTarget, setCelebratedTarget] = useState<number | null>(
    persisted?.celebratedTarget ?? null
  );
  const [introSeen, setIntroSeen] = useState<boolean>(
    persisted?.introSeen ?? Boolean(persisted?.onboarded)
  );
  const [session, setSession] = useState<Session | null>(() => loadSession());
  const [ownerEmail, setOwnerEmail] = useState<string>(persisted?.ownerEmail ?? "");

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
  const [aiPlan, setAiPlan] = useState<AiPlan | null>(() => ensurePlanDefaults(persisted?.aiPlan));

  const [agendas, setAgendas] = useState<AgendaItem[]>(() => {
    // Versi lama menyimpan subjudul dengan karakter rusak ("Â·"). Perbaiki saat dimuat.
    const saved = (persisted?.agendas ?? []).map((a) => ({
      ...a,
      subtitle: a.subtitle.replace(/Â·/g, "·"),
    }));
    if (persisted?.agendaDate === today) return saved;
    // Hari baru: rutinitas dari rencana tetap ada, centang direset, item manual kemarin dibuang.
    return saved.filter((a) => a.source !== "manual").map((a) => ({ ...a, isCompleted: false }));
  });
  const [loggedMeals, setLoggedMeals] = useState<MealLog[]>(
    (persisted?.loggedMeals ?? []).filter((m) => m.loggedDate === today)
  );
  const [weightHistory, setWeightHistory] = useState<WeightEntry[]>(persisted?.weightHistory ?? []);
  const [activityDates, setActivityDates] = useState<string[]>(persisted?.activityDates ?? []);
  const [notificationsEnabled, setNotificationsEnabled] = useState<boolean>(
    persisted?.notificationsEnabled ?? false
  );
  const [dailyIntake, setDailyIntake] = useState<Record<string, DailyIntake>>(
    persisted?.dailyIntake ?? {}
  );
  const [dailyMeals, setDailyMeals] = useState<DailyMeals | null>(persisted?.dailyMeals ?? null);
  const [dailyMealsStatus, setDailyMealsStatus] = useState<DailyMealsStatus>("idle");
  const [workoutPlans, setWorkoutPlans] = useState<Record<string, WorkoutPlan>>(
    persisted?.workoutPlans ?? {}
  );
  const [weeklyReview, setWeeklyReview] = useState<WeeklyReview | null>(persisted?.weeklyReview ?? null);
  const [weeklyReviewStatus, setWeeklyReviewStatus] = useState<"idle" | "loading">("idle");
  const weeklyReviewLoading = useRef(false);
  const workoutPlansRef = useRef(workoutPlans);
  workoutPlansRef.current = workoutPlans;
  // Permintaan yang sedang berjalan, agar satu sesi/menu tidak diminta dua kali ke AI.
  const inflightWorkouts = useRef(new Map<string, Promise<WorkoutPlan>>());
  const dailyMealsRequest = useRef<string | null>(null);
  // Jadwal latihan mingguan berasal dari saran Fitness AI (atau simulasi), bukan data tetap.
  const weeklyRoutines = useMemo(() => aiPlan?.weekly ?? [], [aiPlan]);

  const [deliberationMessages, setDeliberationMessages] = useState<DeliberationMessage[]>([]);
  const [isDeliberating, setIsDeliberating] = useState<boolean>(false);
  const [providerSummary, setProviderSummary] = useState<string | null>(null);

  const stateRef = useRef({ agendas });
  stateRef.current = { agendas };

  // Sinkronisasi ke server. localStorage tetap menjadi cache, server menjadi salinan utama.
  const sessionRef = useRef(session);
  sessionRef.current = session;
  const snapshotRef = useRef<PersistedState | null>(null);
  /** Sudah mengambil data server sekali: baru setelah itu perubahan lokal boleh dikirim. */
  const syncReadyRef = useRef(false);
  const syncHydrating = useRef(false);
  const syncRetries = useRef(0);
  const syncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const syncFlushing = useRef(false);
  const syncAgain = useRef(false);
  /** Setelah data server dipasang, snapshot berikutnya dicatat sebagai "sudah cocok dengan server". */
  const adoptBaseRef = useRef<{ email: string; serverUpdatedAt: string | null } | null>(null);
  const scheduleSyncRef = useRef<() => void>(() => undefined);

  // --- Persistensi lokal --------------------------------------------------------------
  useEffect(() => {
    const snapshot: PersistedState = {
      version: 2,
      profile,
      consent,
      onboarded,
      introSeen,
      celebratedTarget,
      homeTourSeen,
      toursSeen,
      ownerEmail,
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
      notificationsEnabled,
      dailyIntake,
      dailyMeals,
      workoutPlans,
      weeklyReview,
    };
    saveState(snapshot);
    snapshotRef.current = snapshot;
    const base = adoptBaseRef.current;
    if (base) {
      adoptBaseRef.current = null;
      saveSyncMeta({ email: base.email, hash: hashState(snapshot), serverUpdatedAt: base.serverUpdatedAt });
    }
    scheduleSyncRef.current();
  }, [
    weeklyReview,
    notificationsEnabled,
    dailyIntake,
    dailyMeals,
    workoutPlans,
    profile,
    consent,
    onboarded,
    introSeen,
    celebratedTarget,
    toursSeen,
    ownerEmail,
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
  // Kemajuan menuju berat target (0-100), dihitung dari catatan berat pertama.
  const goalPercent = computeGoalPercent(
    weightHistory.length > 0 ? weightHistory[0].weightKg : profile.weightKg,
    weightHistory.length > 0 ? weightHistory[weightHistory.length - 1].weightKg : profile.weightKg,
    profile.targetWeightKg
  );
  const showGoalCelebration = shouldCelebrateGoal(
    goalPercent,
    weightHistory.length,
    profile.targetWeightKg,
    celebratedTarget
  );
  const dismissGoalCelebration = useCallback(
    () => setCelebratedTarget(profile.targetWeightKg),
    [profile.targetWeightKg]
  );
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
  // Saran menu: menu harian Nutrition AI untuk hari ini, atau menu dari rencana bila belum ada.
  // Keduanya sudah disaring alergen di server.
  const dailyMealsFresh = dailyMeals?.date === today && dailyMeals.meals.length > 0;
  const suggestedMeals = useMemo(
    () => (dailyMealsFresh && dailyMeals ? dailyMeals.meals : aiPlan?.meals ?? []),
    [aiPlan, dailyMeals, dailyMealsFresh]
  );
  const weightLoggedToday = weightHistory.some((w) => w.isoDate === today);

  // Simpan total asupan hari ini agar tab Progres bisa menampilkan hari-hari sebelumnya.
  useEffect(() => {
    setDailyIntake((prev) =>
      recordIntake(prev, todayISO(), { kcal: consumedCalories, protein: Math.round(consumedProtein) })
    );
  }, [consumedCalories, consumedProtein]);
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

  const resetLocalState = useCallback(() => {
    clearState();
    setProfile(DEFAULT_PROFILE);
    setConsentState(false);
    setOnboarded(false);
    setIntroSeen(false);
    setCelebratedTarget(null);
    setToursSeen({});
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
    setNotificationsEnabled(false);
    setDailyIntake({});
    setDailyMeals(null);
    setDailyMealsStatus("idle");
    setWorkoutPlans({});
    setWeeklyReview(null);
    inflightWorkouts.current.clear();
    dailyMealsRequest.current = null;
    setDeliberationMessages([]);
    setProviderSummary(null);
  }, []);

  // Menghapus data kesehatan lokal tetapi mempertahankan sesi yang baru dibuat.
  const resetLocalDataKeepingSession = useCallback(() => {
    resetLocalState();
  }, [resetLocalState]);

  const expireSession = useCallback(() => {
    clearSession();
    setSession(null);
  }, []);

  // --- Sinkronisasi server ------------------------------------------------------------
  const flushSync = useCallback(async () => {
    const current = sessionRef.current;
    const snapshot = snapshotRef.current;
    if (!current || !snapshot || !syncReadyRef.current) return;
    // Jangan pernah mengirim data milik akun lain yang masih tersisa di perangkat.
    if (snapshot.ownerEmail !== current.email) return;
    const hash = hashState(snapshot);
    if (loadSyncMeta(current.email)?.hash === hash) return;
    if (syncFlushing.current) {
      syncAgain.current = true;
      return;
    }
    syncFlushing.current = true;
    const result = await pushRemoteState(current.token, snapshot);
    syncFlushing.current = false;
    if (result.ok) {
      saveSyncMeta({ email: current.email, hash, serverUpdatedAt: result.updatedAt });
    } else if (result.kind === "unauthorized") {
      expireSession();
    }
    if (syncAgain.current) {
      syncAgain.current = false;
      scheduleSyncRef.current();
    }
  }, [expireSession]);

  const scheduleSync = useCallback(() => {
    if (!syncReadyRef.current) return;
    if (syncTimer.current) clearTimeout(syncTimer.current);
    syncTimer.current = setTimeout(() => void flushSync(), SYNC_DELAY_MS);
  }, [flushSync]);
  scheduleSyncRef.current = scheduleSync;

  const cancelSync = useCallback(() => {
    syncReadyRef.current = false;
    if (syncTimer.current) clearTimeout(syncTimer.current);
    syncTimer.current = null;
  }, []);

  // Pasang data dari server ke seluruh state. Pengingat notifikasi tidak ikut: itu izin per perangkat.
  const applyRemote = useCallback((remote: Partial<PersistedState>, email: string) => {
    const day = todayISO();
    const remoteProfile: UserProfile = { ...DEFAULT_PROFILE, ...(remote.profile ?? {}), email };
    setProfile(remoteProfile);
    setConsentState(remote.consent === true);
    setOnboarded(remote.onboarded === true);
    setIntroSeen(remote.introSeen === true || remote.onboarded === true);
    setCelebratedTarget(remote.celebratedTarget ?? null);
    setToursSeen(remote.toursSeen ?? {});
    setOwnerEmail(email);
    setTargetCalories(remote.targetCalories ?? estimateTargetCalories(remoteProfile));
    setTargetProteinG(remote.targetProteinG ?? estimateTargetProtein(remoteProfile));
    setMedicalVetoTriggered(remote.medicalVetoTriggered === true);
    setMedicalAdjustmentDetail(remote.medicalAdjustmentDetail ?? "");
    setCoordinatorBanner(remote.coordinatorBanner || NO_PLAN_BANNER);
    setAiPlan(ensurePlanDefaults(remote.aiPlan));
    const savedAgendas = remote.agendas ?? [];
    setAgendas(
      remote.agendaDate === day
        ? savedAgendas
        : savedAgendas.filter((a) => a.source !== "manual").map((a) => ({ ...a, isCompleted: false }))
    );
    setLoggedMeals((remote.loggedMeals ?? []).filter((m) => m.loggedDate === day));
    setWeightHistory(remote.weightHistory ?? []);
    setActivityDates(remote.activityDates ?? []);
    setDailyIntake(remote.dailyIntake ?? {});
    setDailyMeals(remote.dailyMeals ?? null);
    setWorkoutPlans(remote.workoutPlans ?? {});
    setWeeklyReview(remote.weeklyReview ?? null);
    inflightWorkouts.current.clear();
    dailyMealsRequest.current = null;
  }, []);

  /**
   * Ambil data dari server. Server menang bila berubah sejak terakhir dilihat perangkat ini
   * (atau perangkat ini belum pernah sinkron). Selain itu perubahan lokal yang belum terkirim
   * dikirim ke server. Mengembalikan data server bila dipasang, `null` bila tidak.
   */
  const syncDown = useCallback(
    async (current: Session): Promise<{ ok: boolean; applied: Partial<PersistedState> | null }> => {
      const remote = await fetchRemoteState(current.token);
      if (!remote.ok) {
        if (remote.kind === "unauthorized") expireSession();
        return { ok: false, applied: null };
      }
      let applied: Partial<PersistedState> | null = null;
      if (remote.state) {
        const meta = loadSyncMeta(current.email);
        if (!meta || meta.serverUpdatedAt !== remote.updatedAt) {
          adoptBaseRef.current = { email: current.email, serverUpdatedAt: remote.updatedAt };
          applyRemote(remote.state, current.email);
          applied = remote.state;
        }
      }
      syncReadyRef.current = true;
      syncRetries.current = 0;
      scheduleSyncRef.current();
      return { ok: true, applied };
    },
    [applyRemote, expireSession]
  );

  const ensureHydrated = useCallback(
    async (current: Session) => {
      if (syncReadyRef.current || syncHydrating.current) return;
      syncHydrating.current = true;
      try {
        const result = await syncDown(current);
        if (!result.ok && syncRetries.current < SYNC_MAX_RETRIES && sessionRef.current) {
          syncRetries.current += 1;
          setTimeout(() => {
            const latest = sessionRef.current;
            if (latest) void ensureHydrated(latest);
          }, SYNC_RETRY_MS);
        }
      } finally {
        syncHydrating.current = false;
      }
    },
    [syncDown]
  );

  // Sesi tersimpan (buka ulang aplikasi): ambil data server sekali.
  useEffect(() => {
    if (!session) {
      cancelSync();
      return;
    }
    void ensureHydrated(session);
  }, [session, ensureHydrated, cancelSync]);

  // Kembali online atau aplikasi disembunyikan: ulangi pengambilan, atau kirim perubahan yang tertunda.
  useEffect(() => {
    const onOnline = () => {
      const current = sessionRef.current;
      if (!current) return;
      syncRetries.current = 0;
      if (syncReadyRef.current) void flushSync();
      else void ensureHydrated(current);
    };
    const onHidden = () => {
      if (document.visibilityState === "hidden") void flushSync();
    };
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onHidden);
    return () => {
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onHidden);
    };
  }, [ensureHydrated, flushSync]);

  const authenticate = useCallback(
    async (
      params: { name: string; email: string; password: string },
      mode: "signup" | "login"
    ): Promise<AuthResult> => {
      const result =
        mode === "signup"
          ? await registerAccount(params.email, params.password)
          : await loginAccount(params.email, params.password);
      if (!result.ok) return { ok: false, message: result.message };

      // Ambil data server di sini (bukan di efek sesi) agar layar berikutnya sudah tahu apakah
      // akun ini sudah selesai onboarding.
      cancelSync();
      syncHydrating.current = true;
      saveSession(result.session);
      setSession(result.session);
      const email = result.session.email;
      const sameOwner = ownerEmail !== "" && ownerEmail === email;
      let local: AuthResult;
      if (!sameOwner) {
        // Akun lain di perangkat yang sama memulai dari data kosong. Data kesehatan pemilik
        // sebelumnya tidak boleh terlihat. Persetujuan daftar baru sudah dicentang di formulir.
        resetLocalDataKeepingSession();
        setConsentState(mode === "signup");
        setOwnerEmail(email);
        setProfile((prev) => ({
          ...prev,
          displayName: mode === "signup" ? params.name.trim() || "Pengguna" : email.split("@")[0],
          email,
        }));
        local = { ok: true, onboarded: false, showIntro: true };
      } else {
        setProfile((prev) => ({ ...prev, email }));
        local = { ok: true, onboarded, showIntro: !onboarded && !introSeen };
      }
      try {
        const down = await syncDown(result.session);
        if (down.applied) {
          const remoteOnboarded = down.applied.onboarded === true;
          return {
            ok: true,
            onboarded: remoteOnboarded,
            showIntro: !remoteOnboarded && down.applied.introSeen !== true,
          };
        }
      } finally {
        syncHydrating.current = false;
      }
      return local;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ownerEmail, onboarded, introSeen, syncDown, cancelSync]
  );

  const signOut = useCallback(async () => {
    const current = session;
    // Kirim perubahan yang masih menunggu sebelum token dibuang.
    if (current) {
      if (syncTimer.current) clearTimeout(syncTimer.current);
      await flushSync();
    }
    cancelSync();
    clearSession();
    setSession(null);
    // Perangkat ini berhenti menerima pengingat akun yang keluar.
    if (current) await disablePush(current.token);
    if (current) await logoutAccount(current.token);
    // Data kesehatan tetap di perangkat untuk pemilik akun ini. Akun lain akan memulai dari kosong.
  }, [session, flushSync, cancelSync]);

  const resetAllData = useCallback(async () => {
    const current = session;
    // Hentikan sinkron dulu agar data kosong tidak dikirim balik, lalu hapus salinan di server.
    cancelSync();
    if (current) await deleteRemoteState(current.token);
    clearSyncMeta();
    clearSession();
    setSession(null);
    resetLocalState();
    if (current) await disablePush(current.token);
    if (current) await logoutAccount(current.token);
  }, [resetLocalState, session, cancelSync]);

  const setConsent = useCallback((value: boolean) => {
    setConsentState(value);
  }, []);

  const markIntroSeen = useCallback(() => setIntroSeen(true), []);
  const finishTabTour = useCallback((tab: MainTab) => {
    setToursSeen((prev) => (prev[tab] ? prev : { ...prev, [tab]: true }));
  }, []);
  const finishHomeTour = useCallback(() => finishTabTour("beranda"), [finishTabTour]);
  const replayAllTours = useCallback(() => setToursSeen({}), []);

  const completeOnboarding = useCallback(() => {
    setOnboarded(true);
  }, []);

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
      if (!consent) {
        note = "izin pengolahan data kesehatan belum diberikan";
      } else if (!session) {
        note = "belum masuk";
      }

      if (note === null) {
        const result = await runMultiAgentConsultation(profile, {
          token: session?.token,
          consent,
        });
        if (!result.ok && result.kind === "unauthorized") expireSession();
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
              message: `Profil diterima: ${profile.age} th, ${Math.round(profile.heightCm)} cm, ${Math.round(profile.weightKg)} kg, BMI ${bmi.value.toFixed(1).replace(".", ",")}.`,
            },
            ...items.map((item) => {
              const rec = item as Record<string, unknown>;
              const agentName = String(rec.agent || "Coordinator");
              const detail = reasoning[agentName];
              return {
                agent: domainFromName(agentName),
                tag: String(rec.tag || "Usulan"),
                message: oneSentence(String(rec.summary || "")),
                unavailable: rec.status === "unavailable",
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
    } finally {
      setIsDeliberating(false);
    }
  }, [applyLocalFallback, consent, expireSession, profile, session]);

  // --- Aksi: harian -------------------------------------------------------------------
  const toggleAgenda = useCallback(
    (id: string) => {
      const target = stateRef.current.agendas.find((a) => a.id === id);
      if (!target) return;
      const completed = !target.isCompleted;
      setAgendas((prev) => prev.map((a) => (a.id === id ? { ...a, isCompleted: completed } : a)));
      if (completed) markActivity();
    },
    [markActivity]
  );

  const addAgenda = useCallback(
    (item: Omit<AgendaItem, "id" | "isCompleted">) => {
      const created: AgendaItem = { ...item, id: newId(), isCompleted: false, source: "manual" };
      setAgendas((prev) => [...prev, created].sort((a, b) => a.timeLabel.localeCompare(b.timeLabel)));
    },
    []
  );

  const addMealLog = useCallback(
    (meal: Omit<MealLog, "id" | "loggedDate">) => {
      const created: MealLog = { ...meal, id: newId(), loggedDate: todayISO() };
      setLoggedMeals((prev) => [...prev, created]);
      markActivity();
    },
    [markActivity]
  );

  const removeMealLog = useCallback(
    (id: string) => {
      setLoggedMeals((prev) => prev.filter((m) => m.id !== id));
    },
    []
  );

  const scanFoodPhoto = useCallback(
    async (file: File): Promise<FoodVisionResult> => {
      if (!consent) {
        throw new Error("Izin pengolahan data kesehatan belum diberikan. Aktifkan di tab Profil.");
      }
      if (!session) throw new Error("Masuk dulu untuk memakai Food Vision AI.");
      const prepared = await prepareImageForUpload(file);
      const result = await analyzeFoodPhotoBase64({
        imageBase64: prepared.dataUrl,
        mimeType: prepared.mimeType,
        profile,
        token: session.token,
        consent,
      });
      if (!result.ok) {
        if (result.kind === "unauthorized") expireSession();
        throw new Error(describeApiError(result.kind));
      }
      return result.data;
    },
    [consent, expireSession, profile, session]
  );

  /**
   * Simpan berat hari ini. Satu catatan per hari: menyimpan lagi di hari yang sama memperbarui
   * catatan itu (bisa diubah kapan saja), perubahan dihitung dari catatan hari sebelumnya.
   */
  const addWeightEntry = useCallback(
    (newWeight: number): boolean => {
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
      return true;
    },
    [markActivity, weightHistory]
  );

  // --- Aksi: latihan terpandu dan menu harian dari AI ---------------------------------
  const aiAccessError = useCallback((): string | null => {
    if (!consent) return "Izin pengolahan data kesehatan belum diberikan. Aktifkan di tab Profil.";
    if (!session) return "Masuk dulu untuk memakai fitur AI.";
    return null;
  }, [consent, session]);

  const loadWorkout = useCallback(
    (routine: WeeklyRoutine, fresh = false): Promise<WorkoutPlan> => {
      const key = workoutKey(routine);
      const cached = workoutPlansRef.current[key];
      if (cached && !fresh) return Promise.resolve(cached);
      const running = inflightWorkouts.current.get(key);
      if (running) return running;
      const blocked = aiAccessError();
      if (blocked) return Promise.reject(new Error(blocked));

      const request = generateWorkout({ profile, routine, token: session?.token, consent })
        .then((result) => {
          if (!result.ok) {
            if (result.kind === "unauthorized") expireSession();
            throw new Error(`${describeApiError(result.kind)}.`);
          }
          const plan = parseWorkout(result.data, routine);
          if (!plan) throw new Error("Fitness AI belum memberi gerakan. Coba lagi.");
          setWorkoutPlans((prev) => {
            // Simpan paling banyak 10 sesi terbaru.
            const entries = Object.entries({ ...prev, [key]: plan }).slice(-10);
            return Object.fromEntries(entries);
          });
          return plan;
        })
        .finally(() => inflightWorkouts.current.delete(key));
      inflightWorkouts.current.set(key, request);
      return request;
    },
    [aiAccessError, consent, expireSession, profile, session]
  );

  /** Minta menu hari ini ke Nutrition AI, sekali per hari. `force` membuat ulang menu. */
  const ensureDailyMeals = useCallback(
    async (force = false) => {
      const day = todayISO();
      if (!force && dailyMeals?.date === day && dailyMeals.meals.length > 0) return;
      if (dailyMealsRequest.current === day) return;
      if (aiAccessError() || !onboarded) return;
      dailyMealsRequest.current = day;
      setDailyMealsStatus("loading");
      try {
        const avoid = (dailyMeals?.meals ?? aiPlan?.meals ?? []).map((m) => m.name);
        const result = await generateDailyMeals({
          profile,
          date: day,
          targetCalories,
          targetProteinG,
          avoid,
          token: session?.token,
          consent,
        });
        if (!result.ok) {
          if (result.kind === "unauthorized") expireSession();
          setDailyMealsStatus("error");
          return;
        }
        const meals = parseDailyMeals(result.data);
        if (meals.length === 0) {
          setDailyMealsStatus("error");
          return;
        }
        setDailyMeals({ date: day, meals });
        setDailyMealsStatus("idle");
      } finally {
        dailyMealsRequest.current = null;
      }
    },
    [
      aiAccessError,
      aiPlan,
      consent,
      dailyMeals,
      expireSession,
      onboarded,
      profile,
      session,
      targetCalories,
      targetProteinG,
    ]
  );

  /** Siapkan Menu: saran masakan dari foto isi dapur dan/atau bahan yang diketik. */
  const suggestFromPantry = useCallback(
    async (input: { file?: File | null; ingredients: string[] }): Promise<PantryResult> => {
      const blocked = aiAccessError();
      if (blocked) throw new Error(blocked);
      const image = input.file ? await prepareImageForUpload(input.file) : null;
      const result = await generatePantryMeals({
        profile,
        ingredients: input.ingredients,
        targetCalories,
        targetProteinG,
        imageBase64: image?.dataUrl,
        mimeType: image?.mimeType,
        token: session?.token,
        consent,
      });
      if (!result.ok) {
        if (result.kind === "unauthorized") expireSession();
        throw new Error(`${describeApiError(result.kind)}.`);
      }
      const parsed = parsePantry(result.data);
      if (!parsed) throw new Error("Belum ada menu aman dari bahan ini. Coba tambah bahan lain.");
      return parsed;
    },
    [aiAccessError, consent, expireSession, profile, session, targetCalories, targetProteinG]
  );

  /** Evaluasi 7 hari terakhir dari Progress AI, dibuat paling sering sekali sehari. */
  const ensureWeeklyReview = useCallback(
    async (force = false) => {
      const day = todayISO();
      if (!force && weeklyReview?.date === day) return;
      if (weeklyReviewLoading.current) return;
      const days = buildWeekDays(dailyIntake, weightHistory, activityDates);
      const fallback = () => localWeeklyReview(weekStats(days, targetCalories), targetCalories, day);
      if (aiAccessError() || !onboarded || days.every((d) => d.kcal === null && d.weight === null)) {
        setWeeklyReview(fallback());
        return;
      }
      weeklyReviewLoading.current = true;
      setWeeklyReviewStatus("loading");
      try {
        const result = await generateWeeklyReview({
          profile,
          days: days.map((d) => ({ date: d.iso, kcal: d.kcal, protein: d.protein, weight: d.weight, active: d.active })),
          targetCalories,
          targetProteinG,
          token: session?.token,
          consent,
        });
        if (!result.ok && result.kind === "unauthorized") expireSession();
        const raw = result.ok ? result.data : null;
        const summary = raw && typeof raw.summary === "string" ? raw.summary.trim() : "";
        setWeeklyReview(
          raw && summary
            ? {
                date: day,
                summary,
                highlights: Array.isArray(raw.highlights)
                  ? raw.highlights.filter((h): h is string => typeof h === "string" && h.trim() !== "").slice(0, 3)
                  : [],
                focus: typeof raw.focus === "string" ? raw.focus.trim() : "",
                source: "ai",
              }
            : fallback()
        );
      } finally {
        weeklyReviewLoading.current = false;
        setWeeklyReviewStatus("idle");
      }
    },
    [
      activityDates,
      aiAccessError,
      consent,
      dailyIntake,
      expireSession,
      onboarded,
      profile,
      session,
      targetCalories,
      targetProteinG,
      weeklyReview,
      weightHistory,
    ]
  );

  /** Latihan terpandu selesai: dihitung sebagai aktivitas hari ini. */
  const completeWorkout = useCallback(() => markActivity(), [markActivity]);

  return {
    profile,
    setProfile,
    consent,
    setConsent,
    onboarded,
    introSeen,
    markIntroSeen,
    goalPercent,
    showGoalCelebration,
    dismissGoalCelebration,
    homeTourSeen,
    toursSeen,
    finishHomeTour,
    finishTabTour,
    replayAllTours,
    completeOnboarding,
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
    activityDates,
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
    suggestedMeals,
    fillSampleData,
    session,
    authenticate,
    signOut,
    runDeliberation,
    toggleAgenda,
    addAgenda,
    addMealLog,
    removeMealLog,
    scanFoodPhoto,
    addWeightEntry,
    weightLoggedToday,
    dailyIntake,
    dailyMealsFresh,
    dailyMealsStatus,
    ensureDailyMeals,
    loadWorkout,
    completeWorkout,
    suggestFromPantry,
    weeklyReview,
    weeklyReviewStatus,
    ensureWeeklyReview,
    notificationsEnabled,
    setNotificationsEnabled,
    resetAllData,
  };
}
