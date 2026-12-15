import { createRoot, type Root } from "react-dom/client";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ProfileTab } from "./ProfileTab";
import { TAB_TOURS } from "../../lib/tours";
import type { AiPlan, UserProfile } from "../../types/habitfit";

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

const plan: AiPlan = {
  source: "ai",
  summary: "ok",
  nutrition: [],
  movement: ["Jalan pagi 30 mnt"],
  habit: [],
  tracking: [],
  questions: [],
  safetyNotes: [],
  adjustments: [],
  keywords: {},
  weekly: [],
  meals: [],
  generatedAt: "2026-12-13T00:00:00Z",
};

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("Profil: elemen tur", () => {
  it("semua bagian yang dijelaskan tur Profil ada di layar", () => {
    const onShowIntro = vi.fn();
    act(() =>
      root.render(
        <ProfileTab
          profile={profile}
          targetCalories={2000}
          targetProteinG={90}
          aiPlan={plan}
          consent={true}
          onConsentChange={vi.fn()}
          onReplan={vi.fn()}
          onShowIntro={onShowIntro}
          onSignOut={vi.fn()}
          onResetAll={vi.fn()}
          onBack={vi.fn()}
        />
      )
    );
    for (const step of TAB_TOURS.profil) {
      expect(container.querySelector(`[data-tour="${step.target}"]`), `data-tour=${step.target}`).not.toBeNull();
    }
    const tutorialBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Lihat tutorial lagi")
    )!;
    act(() => tutorialBtn.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(onShowIntro).toHaveBeenCalledOnce();
  });
});
