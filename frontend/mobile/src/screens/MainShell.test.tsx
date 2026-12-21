import { createRoot, type Root } from "react-dom/client";
import { act, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MainShell } from "./MainShell";
import { TOUR_LABELS } from "../lib/tours";
import type { useHabitFitStore } from "../hooks/useHabitFitStore";
import type { MainTab, UserProfile } from "../types/habitfit";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const profile: UserProfile = {
  displayName: "Uji",
  email: "uji@contoh.id",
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
  goal: "Turunkan berat badan",
};

type Store = ReturnType<typeof useHabitFitStore>;

function makeStore(overrides: Partial<Store> = {}): Store {
  return {
    profile,
    setProfile: vi.fn(),
    consent: true,
    setConsent: vi.fn(),
    onboarded: true,
    introSeen: true,
    markIntroSeen: vi.fn(),
    goalPercent: 0,
    showGoalCelebration: false,
    dismissGoalCelebration: vi.fn(),
    homeTourSeen: false,
    toursSeen: {},
    finishHomeTour: vi.fn(),
    finishTabTour: vi.fn(),
    replayAllTours: vi.fn(),
    completeOnboarding: vi.fn(),
    targetCalories: 2000,
    targetProteinG: 90,
    streakDays: 0,
    medicalVetoTriggered: false,
    medicalAdjustmentNote: "Tidak ada penyesuaian",
    medicalAdjustmentDetail: "",
    coordinatorBanner: "Rencana siap.",
    progressEvalNote: "Stabil.",
    aiPlan: null,
    agendas: [],
    weeklyRoutines: [],
    activityDates: [],
    loggedMeals: [],
    weightHistory: [],
    deliberationMessages: [],
    agentStates: [],
    isDeliberating: false,
    isSynthesizing: false,
    providerSummary: null,
    consumedCalories: 0,
    consumedProtein: 0,
    remainingCalories: 2000,
    latestWeight: 72,
    totalWeightDrop: 0,
    suggestedMeals: [],
    fillSampleData: vi.fn(),
    session: null,
    authenticate: vi.fn(),
    signOut: vi.fn(),
    runDeliberation: vi.fn(),
    toggleAgenda: vi.fn(),
    addAgenda: vi.fn(),
    addMealLog: vi.fn(),
    removeMealLog: vi.fn(),
    scanFoodPhoto: vi.fn(),
    addWeightEntry: vi.fn(() => true),
    weightLoggedToday: false,
    dailyIntake: {},
    dailyMealsFresh: false,
    dailyMealsStatus: "idle",
    ensureDailyMeals: vi.fn(async () => undefined),
    loadWorkout: vi.fn(),
    completeWorkout: vi.fn(),
    suggestFromPantry: vi.fn(),
    weeklyReview: null,
    weeklyReviewStatus: "idle",
    ensureWeeklyReview: vi.fn(async () => undefined),
    notificationsEnabled: false,
    setNotificationsEnabled: vi.fn(),
    resetAllData: vi.fn(),
    ...overrides,
  };
}

function StatefulShell({ initialSeen = {} }: { initialSeen?: Partial<Record<MainTab, boolean>> }) {
  const [toursSeen, setToursSeen] = useState<Partial<Record<MainTab, boolean>>>(initialSeen);
  const store = makeStore({
    toursSeen,
    homeTourSeen: Boolean(toursSeen.beranda),
    finishTabTour: (tab) => setToursSeen((prev) => ({ ...prev, [tab]: true })),
  });
  return (
    <MainShell
      store={store}
      canInstallPwa={false}
      onInstallPwa={vi.fn()}
      onDismissInstall={vi.fn()}
      onReplan={vi.fn()}
      onShowIntro={vi.fn()}
      onSignOut={vi.fn()}
      onResetAll={vi.fn()}
    />
  );
}

let container: HTMLDivElement;
let root: Root;

const click = (el: Element) => act(() => el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
const navTab = (label: string) =>
  Array.from(container.querySelectorAll("nav button")).find((b) => b.textContent?.trim() === label)!;
const skipTour = () =>
  Array.from(container.querySelectorAll('[role="dialog"] button')).find(
    (b) => b.textContent?.trim() === "Lewati"
  )!;

beforeEach(() => {
  window.scrollBy = vi.fn() as unknown as typeof window.scrollBy;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("MainShell: tur untuk setiap tab", () => {
  it("menampilkan tur pada beranda, jadwal, nutrisi, progres, dan profil saat pertama dibuka", () => {
    act(() => root.render(<StatefulShell />));

    const flow: { nav: string; tab: MainTab }[] = [
      { nav: "Beranda", tab: "beranda" },
      { nav: "Jadwal", tab: "jadwal" },
      { nav: "Nutrisi", tab: "nutrisi" },
      { nav: "Progres", tab: "progres" },
      { nav: "Profil", tab: "profil" },
    ];

    for (const item of flow) {
      if (item.tab !== "beranda") click(navTab(item.nav));
      const dialog = container.querySelector(`[role="dialog"][aria-label="${TOUR_LABELS[item.tab]}"]`);
      expect(dialog, TOUR_LABELS[item.tab]).not.toBeNull();
      // Pastikan sasaran pertama ditemukan sehingga sorotan muncul.
      expect(container.querySelector("[data-spotlight]"), `spotlight on ${item.tab}`).not.toBeNull();
      click(skipTour());
      expect(container.querySelector(`[role="dialog"][aria-label="${TOUR_LABELS[item.tab]}"]`)).toBeNull();
    }

    // Kembali ke tab yang sudah selesai tidak menampilkan tur lagi.
    click(navTab("Nutrisi"));
    expect(container.querySelector(`[role="dialog"][aria-label="${TOUR_LABELS.nutrisi}"]`)).toBeNull();
  });

  it("menunda tur saat perayaan pencapaian target sedang tampil", () => {
    const store = makeStore({ showGoalCelebration: true });
    act(() =>
      root.render(
        <MainShell
          store={store}
          canInstallPwa={false}
          onInstallPwa={vi.fn()}
          onDismissInstall={vi.fn()}
          onReplan={vi.fn()}
          onShowIntro={vi.fn()}
          onSignOut={vi.fn()}
          onResetAll={vi.fn()}
        />
      )
    );
    expect(container.querySelector(`[role="dialog"][aria-label="${TOUR_LABELS.beranda}"]`)).toBeNull();
  });

  it("memunculkan popup notifikasi saat pengguna menyimpan berat, menghapus makan, menambah agenda, dan mengubah izin AI", () => {
    const allSeen: Partial<Record<MainTab, boolean>> = {
      beranda: true,
      jadwal: true,
      nutrisi: true,
      progres: true,
      profil: true,
    };
    const now = new Date();
    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const store = makeStore({
      toursSeen: allSeen,
      loggedMeals: [
        {
          id: "m-1",
          name: "Oatmeal Pisang",
          caloriesKcal: 320,
          proteinG: 12,
          safetyStatus: "safe",
          loggedDate: todayIso,
        },
      ],
    });
    act(() =>
      root.render(
        <MainShell
          store={store}
          canInstallPwa={false}
          onInstallPwa={vi.fn()}
          onDismissInstall={vi.fn()}
          onReplan={vi.fn()}
          onShowIntro={vi.fn()}
          onSignOut={vi.fn()}
          onResetAll={vi.fn()}
        />
      )
    );

    const status = () => container.querySelector('[role="status"]')?.textContent ?? "";
    const navTab = (label: string) =>
      Array.from(container.querySelectorAll("nav button")).find((b) => b.textContent?.includes(label)) as HTMLButtonElement;

    // Tab Progres: simpan berat badan
    act(() => navTab("Progres").click());
    const saveWeightBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "Simpan"
    ) as HTMLButtonElement;
    act(() => saveWeightBtn.click());
    expect(status()).toContain("Berat badan tersimpan");

    // Tab Nutrisi: hapus catatan makanan
    act(() => navTab("Nutrisi").click());
    const deleteMealBtn = container.querySelector('button[aria-label="Hapus Oatmeal Pisang"]') as HTMLButtonElement;
    act(() => deleteMealBtn.click());
    expect(status()).toContain("Oatmeal Pisang dihapus");

    // Tab Jadwal: tambah agenda baru
    act(() => navTab("Jadwal").click());
    const openAddAgendaBtn = container.querySelector('button[aria-label="Tambah jadwal"]') as HTMLButtonElement;
    act(() => openAddAgendaBtn.click());
    const agendaInput = container.querySelector('input[aria-label="Nama agenda"]') as HTMLInputElement;
    act(() => {
      Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set?.call(
        agendaInput,
        "Jalan santai"
      );
      agendaInput.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const agendaForm = agendaInput.closest("form") as HTMLFormElement;
    act(() => agendaForm.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    expect(status()).toContain("Agenda tersimpan");

    // Tab Profil: ubah izin pemrosesan AI
    act(() => navTab("Profil").click());
    const consentCheckbox = container.querySelector('input[type="checkbox"]') as HTMLInputElement;
    act(() => consentCheckbox.click());
    expect(status()).toContain("Izin AI dicabut");
  });
});
