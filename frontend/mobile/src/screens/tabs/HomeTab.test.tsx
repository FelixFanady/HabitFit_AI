import { createRoot, type Root } from "react-dom/client";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { HomeTab } from "./HomeTab";
import { TAB_TOURS } from "../../lib/tours";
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
  extra: Partial<{ goalPercent: number }> = {}
) =>
  act(() =>
    root.render(
      <HomeTab
        profile={profile}
        coordinatorBanner={longBanner}
        aiPlan={plan}
        goalPercent={extra.goalPercent ?? 0}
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
        onOpenNotifications={() => undefined}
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
  it("menampilkan satu kalimat utuh tanpa elipsis dan tidak ada pertanyaan agen", () => {
    render([]);
    const message = container.querySelector("[data-coordinator-message]")!;
    expect(message.textContent).toBe(
      "Rencana hari ini disusun dengan defisit kalori kecil, protein tinggi, jogging ringan setiap pagi."
    );
    expect(message.textContent).not.toContain("…");
    expect(message.className).not.toContain("line-clamp");
    expect(container.textContent).not.toContain("Kalimat kedua");
    expect(container.textContent).not.toContain("nyeri ulu hati");
  });

  it("Coordinator memberi langkah berikutnya dan saran aksi, tanpa kata kunci keamanan umum", () => {
    render([{ ...agenda(1), timeLabel: "23.59", title: "Tidur awal" }]);
    const card = container.querySelector('[data-tour="coordinator"]')!;
    expect(card.textContent).toContain("Berikutnya · 23.59");
    expect(card.textContent).toContain("Tidur awal");
    expect(card.textContent).toContain("Belum catat makan");
    expect(card.textContent).toContain("Belum timbang hari ini");
    expect(card.querySelectorAll("span.bg-brand-redTint").length).toBe(0);
    expect(container.textContent).not.toContain("jangan telat makan");
  });

  it("agenda: 3 baris terlihat dan sisanya bisa digulir", () => {
    render([1, 2, 3, 4, 5].map(agenda));
    const list = container.querySelector('[aria-label="Agenda hari ini"]') as HTMLElement;
    expect(list.style.maxHeight).toBe("238px");
    expect(list.className).toContain("overflow-y-auto");
    expect(container.textContent).toContain("Geser ke bawah untuk melihat 2 lagi");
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

  it("semua bagian yang dijelaskan tur ada di Beranda dan strip pekan sudah dihapus", () => {
    render([agenda(1)]);
    for (const step of TAB_TOURS.beranda) {
      expect(container.querySelector(`[data-tour="${step.target}"]`), `data-tour=${step.target}`).not.toBeNull();
    }
    expect(container.querySelector('[data-tour="week"]')).toBeNull();
    expect(container.textContent).not.toContain("Pekan ini aktif");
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
