import { createRoot, type Root } from "react-dom/client";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { HomeTab } from "./HomeTab";
import { weekDays } from "../../components/WeekActivityStrip";
import { todayISO } from "../../lib/health";
import { weekdayName } from "../../lib/schedule";
import type { AgendaItem, AiPlan, UserProfile } from "../../types/habitfit";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const profile: UserProfile = {
  displayName: "Uji",
  email: "",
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
  goal: "Tetap bugar",
};

const longBanner =
  "Rencana hari ini disusun dengan defisit kalori kecil, protein tinggi, jogging ringan setiap pagi, serta pembagian makan menjadi empat kali sehari untuk menjaga lambung. Kalimat kedua tidak boleh tampil.";

const plan: AiPlan = {
  source: "ai",
  summary: longBanner,
  nutrition: [],
  movement: [],
  habit: [],
  tracking: [],
  questions: ["Apakah ada nyeri ulu hati hari ini dan sejak kapan mulai terasa?"],
  safetyNotes: ["Hindari makanan pedas, asam, dan berminyak karena riwayat maag serta jangan telat makan"],
  adjustments: ["Target kalori 600 kkal berada di luar batas aman"],
  keywords: {},
  weekly: [],
  meals: [],
  generatedAt: "2026-12-13T00:00:00Z",
};

const agenda = (n: number): AgendaItem => ({
  id: `a${n}`,
  timeLabel: `0${n}.00`,
  title: `Agenda ${n}`,
  subtitle: "Uji",
  agent: "nutrition",
  isCompleted: false,
  source: "plan",
});

let container: HTMLDivElement;
let root: Root;

const render = (
  agendas: AgendaItem[],
  extra: Partial<{ activityDates: string[]; goalPercent: number }> = {}
) =>
  act(() =>
    root.render(
      <HomeTab
        profile={profile}
        coordinatorBanner={longBanner}
        aiPlan={plan}
        goalPercent={extra.goalPercent ?? 0}
        weeklyRoutines={[]}
        activityDates={extra.activityDates ?? []}
        targetCalories={2000}
        consumedCalories={0}
        remainingCalories={2000}
        targetProteinG={90}
        consumedProtein={0}
        agendas={agendas}
        latestWeight={72}
        streakDays={0}
        onToggleAgenda={() => undefined}
        onSwitchTab={() => undefined}
        onNotify={() => undefined}
      />
    )
  );

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("Beranda: kartu Coordinator AI ringkas", () => {
  it("menampilkan satu kalimat pendek dan tidak ada pertanyaan agen", () => {
    render([]);
    const card = Array.from(container.querySelectorAll("p")).find((p) => p.className.includes("line-clamp-2"))!;
    expect(card.textContent!.length).toBeLessThanOrEqual(80);
    expect(card.textContent).not.toContain("Kalimat kedua");
    expect(container.textContent).not.toContain("nyeri ulu hati");
  });

  it("catatan keamanan menjadi chip singkat, maksimal dua", () => {
    render([]);
    const chips = Array.from(container.querySelectorAll("span.bg-brand-redTint"));
    expect(chips.length).toBeGreaterThan(0);
    expect(chips.length).toBeLessThanOrEqual(2);
    for (const chip of chips) expect(chip.textContent!.length).toBeLessThanOrEqual(28);
    expect(container.textContent).not.toContain("jangan telat makan");
  });

  it("agenda: 3 baris terlihat dan sisanya bisa digulir", () => {
    render([1, 2, 3, 4, 5].map(agenda));
    const list = container.querySelector('[aria-label="Agenda hari ini"]') as HTMLElement;
    expect(list.style.maxHeight).toBe("238px");
    expect(list.className).toContain("overflow-y-auto");
    expect(container.textContent).toContain("Geser ke bawah untuk melihat 2 lagi");
  });

  it("strip pekan: menyentuh hari ke depan menampilkan jadwalnya, hari lampau menampilkan catatan", () => {
    const now = new Date();
    const days = weekDays(now);
    const future = days.find((d) => todayISO(d) > todayISO(now));
    const past = days.find((d) => todayISO(d) < todayISO(now));
    const routine = {
      id: "r1", title: "Jogging ringan AI", dayOfWeek: future ? weekdayName(future) : "Senin",
      timeLabel: "06.00", durationMinutes: 30, icon: "run" as const,
    };
    act(() =>
      root.render(
        <HomeTab
          profile={profile} coordinatorBanner={longBanner} aiPlan={plan} goalPercent={0}
          weeklyRoutines={[routine]} activityDates={past ? [todayISO(past)] : []}
          targetCalories={2000} consumedCalories={0} remainingCalories={2000} targetProteinG={90}
          consumedProtein={0} agendas={[agenda(1)]} latestWeight={72} streakDays={0}
          onToggleAgenda={() => undefined} onSwitchTab={() => undefined} onNotify={() => undefined}
        />
      )
    );
    const pick = (d: Date) =>
      act(() => (container.querySelector(`[aria-label^="${weekdayName(d)} ${d.getDate()}"]`) as HTMLElement)
        .dispatchEvent(new MouseEvent("click", { bubbles: true })));
    if (future) {
      pick(future);
      expect(container.textContent).toContain("Jogging ringan AI");
      expect(container.textContent).toContain("Agenda 1"); // rutinitas harian dari 5 AI berulang
    }
    if (past) {
      pick(past);
      expect(container.textContent).toContain("Ada aktivitas tercatat di hari ini.");
      expect(container.textContent).not.toContain("Jogging ringan AI");
    }
    expect(container.textContent).toContain("Pekan ini aktif");
  });

  it("Shiba menemani kartu Target Kamu dan posenya mengikuti kemajuan", () => {
    const poseOf = () => container.querySelector("img[data-pose]")?.getAttribute("data-pose");
    render([], { goalPercent: 0 });
    expect(poseOf()).toBe("motivated_ready");
    render([], { goalPercent: 30 });
    expect(poseOf()).toBe("power_up_boost");
    render([], { goalPercent: 60 });
    expect(poseOf()).toBe("showing_progress");
    render([], { goalPercent: 100 });
    expect(poseOf()).toBe("goal_100_achieved");
    // Gambar dekoratif: tidak dibacakan pembaca layar.
    expect(container.querySelector("img[data-pose]")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("kelima bagian yang dijelaskan tur ada di Beranda", () => {
    render([agenda(1)]);
    for (const target of ["week", "summary", "target", "coordinator", "agenda"]) {
      expect(container.querySelector(`[data-tour="${target}"]`), `data-tour=${target}`).not.toBeNull();
    }
  });

  it("tur Beranda hanya tampil saat diminta", () => {
    render([]);
    expect(container.querySelector('[aria-label="Tur Beranda"]')).toBeNull();
  });

  it("agenda 3 atau kurang tidak menampilkan petunjuk geser", () => {
    render([1, 2, 3].map(agenda));
    expect(container.textContent).not.toContain("Geser ke bawah");
  });
});
