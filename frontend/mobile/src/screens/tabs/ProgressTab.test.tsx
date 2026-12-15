import { createRoot, type Root } from "react-dom/client";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ProgressTab } from "./ProgressTab";
import { TAB_TOURS } from "../../lib/tours";
import type { UserProfile, WeightEntry } from "../../types/habitfit";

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
  goal: "Turunkan berat badan",
};

const weightHistory: WeightEntry[] = [
  { id: "w1", isoDate: "2026-12-10", dateLabel: "10 Des", weightKg: 72, deltaKg: 0 },
  { id: "w2", isoDate: "2026-12-13", dateLabel: "13 Des", weightKg: 71.2, deltaKg: -0.8 },
];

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

describe("Progres: elemen tur", () => {
  it("semua bagian yang dijelaskan tur Progres ada di layar", () => {
    act(() =>
      root.render(
        <ProgressTab
          profile={profile}
          weightHistory={weightHistory}
          latestWeight={71.2}
          totalWeightDrop={-0.8}
          streakDays={2}
          progressEvalNote="Tren berat badan stabil menuju target."
          consumedCalories={1200}
          consumedProtein={60}
          onSaveWeight={vi.fn()}
          onBack={vi.fn()}
        />
      )
    );
    for (const step of TAB_TOURS.progres) {
      expect(container.querySelector(`[data-tour="${step.target}"]`), `data-tour=${step.target}`).not.toBeNull();
    }
  });
});
