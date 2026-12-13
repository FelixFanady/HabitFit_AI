import { createRoot, type Root } from "react-dom/client";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { INTRO_SLIDES, IntroScreen } from "./IntroScreen";
import { SHIBA, poseForGoal } from "../lib/shiba";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
const onFinish = vi.fn();

const click = (el: Element) => act(() => el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
const button = (text: string) =>
  Array.from(container.querySelectorAll("button")).find((b) => b.textContent?.trim() === text)!;
const title = () => container.querySelector("h1")?.textContent;
const pose = () => container.querySelector("img[data-pose]")?.getAttribute("data-pose");

function swipe(deltaX: number) {
  const target = container.firstElementChild as HTMLElement;
  const touch = (x: number) => ({ clientX: x, clientY: 0 }) as Touch;
  act(() => {
    const start = new Event("touchstart", { bubbles: true }) as Event & { touches: Touch[] };
    start.touches = [touch(200)];
    target.dispatchEvent(start);
    const end = new Event("touchend", { bubbles: true }) as Event & { changedTouches: Touch[] };
    end.changedTouches = [touch(200 + deltaX)];
    target.dispatchEvent(end);
  });
}

beforeEach(() => {
  onFinish.mockReset();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root.render(<IntroScreen onFinish={onFinish} />));
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("aset Shiba", () => {
  it("memuat 15 pose dan setiap slide memakai pose yang ada", () => {
    expect(Object.keys(SHIBA)).toHaveLength(15);
    for (const slide of INTRO_SLIDES) expect(SHIBA[slide.pose]).toBeTruthy();
  });
  it("pose kartu target mengikuti persentase", () => {
    expect([0, 10, 50, 99, 100].map(poseForGoal)).toEqual([
      "motivated_ready",
      "power_up_boost",
      "showing_progress",
      "showing_progress",
      "goal_100_achieved",
    ]);
  });
});

describe("IntroScreen", () => {
  it("dimulai dari sapaan Shiba dan tidak ada tombol Kembali di langkah pertama", () => {
    expect(title()).toBe("Halo, aku Shiba!");
    expect(pose()).toBe("excited_welcome");
    expect(container.querySelector('[aria-label="Kembali"]')).toBeNull();
  });

  it("Lanjut dan Kembali berpindah slide beserta pose-nya", () => {
    click(button("Lanjut"));
    expect(title()).toBe("Lima AI bekerja bersama");
    expect(pose()).toBe("conducting_orbs");
    click(container.querySelector('[aria-label="Kembali"]')!);
    expect(title()).toBe("Halo, aku Shiba!");
  });

  it("menggeser layar berpindah slide", () => {
    swipe(-120);
    expect(title()).toBe("Lima AI bekerja bersama");
    swipe(120);
    expect(title()).toBe("Halo, aku Shiba!");
    swipe(-10); // terlalu pendek, diabaikan
    expect(title()).toBe("Halo, aku Shiba!");
  });

  it("titik langkah bisa disentuh dan menandai langkah aktif", () => {
    click(container.querySelector('[aria-label="Ke langkah 4"]')!);
    expect(title()).toBe("Catat makan lewat foto");
    expect(container.querySelector('[aria-current="step"]')?.getAttribute("aria-label")).toBe("Ke langkah 4");
  });

  it("Lewati menyelesaikan tutorial kapan saja", () => {
    click(button("Lewati"));
    expect(onFinish).toHaveBeenCalledOnce();
  });

  it("slide terakhir menampilkan tombol Mulai tanpa Lewati, dan Mulai menyelesaikan tutorial", () => {
    for (let i = 0; i < INTRO_SLIDES.length - 1; i++) click(button("Lanjut"));
    expect(title()).toBe("Siap mulai?");
    expect(Array.from(container.querySelectorAll("button")).some((b) => b.textContent?.trim() === "Lewati")).toBe(false);
    expect(onFinish).not.toHaveBeenCalled();
    click(button("Mulai"));
    expect(onFinish).toHaveBeenCalledOnce();
  });
});
