import { createRoot, type Root } from "react-dom/client";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GoalCelebration } from "./GoalCelebration";
import { computeGoalPercent, shouldCelebrateGoal } from "../lib/health";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
const onClose = vi.fn();

beforeEach(() => {
  onClose.mockReset();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("computeGoalPercent", () => {
  it("menurunkan berat: 0 sampai 100 menuju target, dibatasi 0 dan 100", () => {
    expect(computeGoalPercent(72, 72, 66)).toBe(0);
    expect(computeGoalPercent(72, 69, 66)).toBe(50);
    expect(computeGoalPercent(72, 66, 66)).toBe(100);
    expect(computeGoalPercent(72, 64, 66)).toBe(100); // melewati target
    expect(computeGoalPercent(72, 75, 66)).toBe(0); // menjauh
  });
  it("menaikkan berat dan kasus awal sama dengan target", () => {
    expect(computeGoalPercent(60, 63, 66)).toBe(50);
    expect(computeGoalPercent(66, 66, 66)).toBe(0);
  });
});

describe("shouldCelebrateGoal", () => {
  it("hanya saat 100%, minimal dua catatan, dan target itu belum dirayakan", () => {
    expect(shouldCelebrateGoal(100, 3, 66, null)).toBe(true);
    expect(shouldCelebrateGoal(99, 3, 66, null)).toBe(false);
    expect(shouldCelebrateGoal(100, 1, 66, null)).toBe(false);
    expect(shouldCelebrateGoal(100, 3, 66, 66)).toBe(false);
  });
  it("target baru boleh dirayakan lagi", () => {
    expect(shouldCelebrateGoal(100, 5, 60, 66)).toBe(true);
  });
});

describe("GoalCelebration", () => {
  it("menampilkan Shiba juara dan berat target", () => {
    act(() => root.render(<GoalCelebration targetKg={66.5} onClose={onClose} />));
    expect(container.querySelector('[role="dialog"]')).not.toBeNull();
    expect(container.textContent).toContain("Target tercapai!");
    expect(container.textContent).toContain("66,5 kg");
    expect(container.querySelector("img[data-pose]")?.getAttribute("data-pose")).toBe("champion_hoverboard");
  });

  it("Lanjut, Esc, dan menyentuh area gelap menutup perayaan", () => {
    act(() => root.render(<GoalCelebration targetKg={66} onClose={onClose} />));
    act(() => (container.querySelector("button") as HTMLElement).dispatchEvent(new MouseEvent("click", { bubbles: true })));
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    act(() => (container.firstElementChild as HTMLElement).dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(onClose).toHaveBeenCalledTimes(3);
  });
});
