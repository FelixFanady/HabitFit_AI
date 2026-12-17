import type {
  AgendaItem,
  AiPlan,
  DailyIntake,
  DailyMeals,
  MainTab,
  MealLog,
  UserProfile,
  WeeklyReview,
  WeightEntry,
  WorkoutPlan,
} from "../types/habitfit";

export const STORAGE_KEY = "habitfit_pwa_state_v2";
const LEGACY_KEY = "habitfit_pwa_state_v1";

export interface PersistedState {
  version: 2;
  profile: UserProfile;
  consent: boolean;
  /** Pengguna sudah menyelesaikan onboarding dan melihat rencana. */
  onboarded: boolean;
  /** Email pemilik data di perangkat ini. Akun lain yang masuk akan memulai dari data kosong. */
  ownerEmail?: string;
  /** Tutorial perkenalan Shiba sudah dilihat. Pengguna lama dianggap sudah melihatnya. */
  introSeen?: boolean;
  /** Berat target terakhir yang sudah dirayakan, agar perayaan tidak berulang. */
  celebratedTarget?: number | null;
  /** Tur Beranda bersama Shiba sudah dilihat (kompatibilitas versi lama). */
  homeTourSeen?: boolean;
  /** Tur Shiba per tab yang sudah dilihat. */
  toursSeen?: Partial<Record<MainTab, boolean>>;
  targetCalories: number;
  targetProteinG: number;
  medicalVetoTriggered: boolean;
  medicalAdjustmentDetail: string;
  coordinatorBanner: string;
  aiPlan: AiPlan | null;
  agendas: AgendaItem[];
  agendaDate: string;
  loggedMeals: MealLog[];
  weightHistory: WeightEntry[];
  activityDates: string[];
  /** Pengingat agenda lewat notifikasi sistem dinyalakan dari lonceng Beranda. */
  notificationsEnabled?: boolean;
  /** Total kalori dan protein per tanggal (YYYY-MM-DD) untuk tab Progres. */
  dailyIntake?: Record<string, DailyIntake>;
  /** Menu harian terakhir dari Nutrition AI. */
  dailyMeals?: DailyMeals | null;
  /** Sesi latihan terpandu dari Fitness AI, dengan kunci `workoutKey`. */
  workoutPlans?: Record<string, WorkoutPlan>;
  /** Evaluasi 7 hari terakhir terakhir yang dibuat. */
  weeklyReview?: WeeklyReview | null;
}

export function loadState(): Partial<PersistedState> | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (parsed && parsed.version === 2) return parsed;
    }
    // Migrasi: versi lama hanya menyimpan profil.
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy) {
      const parsed = JSON.parse(legacy) as { profile?: UserProfile };
      if (parsed.profile) return { version: 2, profile: parsed.profile };
    }
  } catch {
    // Data rusak: mulai bersih.
  }
  return null;
}

export function saveState(state: PersistedState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Kuota penuh atau mode privat: aplikasi tetap berjalan tanpa persistensi.
  }
}

export function clearState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(LEGACY_KEY);
  } catch {
    // diabaikan
  }
}
