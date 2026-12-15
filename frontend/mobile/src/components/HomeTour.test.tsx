import { createRoot, type Root } from "react-dom/client";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HOME_TOUR_STEPS, HomeTour } from "./HomeTour";
import { TAB_TOURS, TOUR_LABELS } from "../lib/tours";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
const onFinish = vi.fn();

const click = (el: Element) => act(() => el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
const button = (text: string) =>
  Array.from(container.querySelectorAll("button")).find((b) => b.textContent?.trim() === text)!;
const title = () => container.querySelector("h2")?.textContent;
const pose = () => container.querySelector("img[data-pose]")?.getAttribute("data-pose");

beforeEach(() => {
  onFinish.mockReset();
  window.scrollBy = vi.fn() as unknown as typeof window.scrollBy;
  // Sasaran sorotan palsu untuk kelima langkah, dengan posisi berbeda-beda.
  HOME_TOUR_STEPS.forEach((step, i) => {
    const el = document.createElement("div");
    el.setAttribute("data-tour", step.target);
    el.getBoundingClientRect = () =>
      ({ top: 100 + i * 50, left: 20, width: 300, height: 80 + i, right: 320, bottom: 0, x: 20, y: 0, toJSON: () => ({}) }) as DOMRect;
    document.body.appendChild(el);
  });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root.render(<HomeTour onFinish={onFinish} />));
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  document.querySelectorAll("[data-tour]").forEach((el) => el.remove());
});

describe("HomeTour", () => {
  it("terdiri dari 5 langkah dan dimulai dari strip pekan dengan Shiba menyapa", () => {
    expect(HOME_TOUR_STEPS).toHaveLength(5);
    expect(title()).toBe("Pekan ini");
    expect(pose()).toBe("friendly_greeting");
    expect(container.textContent).toContain("1 dari 5");
  });

  it("menyorot bagian yang dijelaskan sesuai posisinya, lengkap dengan jarak tepi", () => {
    const spot = container.querySelector("[data-spotlight]") as HTMLElement;
    expect(spot.style.top).toBe("94px"); // 100 - 6
    expect(spot.style.left).toBe("14px");
    expect(spot.style.width).toBe("312px");
    click(button("Lanjut"));
    expect((container.querySelector("[data-spotlight]") as HTMLElement).style.top).toBe("144px"); // 150 - 6
  });

  it("melewati lima langkah berurutan dengan judul dan pose masing-masing, lalu Selesai", () => {
    const titles = [title()];
    const poses = [pose()];
    for (let i = 0; i < 4; i++) {
      click(button("Lanjut"));
      titles.push(title());
      poses.push(pose());
    }
    expect(titles).toEqual(["Pekan ini", "Asupan hari ini", "Target Kamu", "Kata Coordinator AI", "Agenda Hari Ini"]);
    expect(poses).toEqual([
      "friendly_greeting",
      "analyzing_data",
      "motivated_ready",
      "confident_orchestrator",
      "cheering_megaphone",
    ]);
    expect(container.textContent).toContain("5 dari 5");
    expect(onFinish).not.toHaveBeenCalled();
    click(button("Selesai"));
    expect(onFinish).toHaveBeenCalledOnce();
  });

  it("Kembali mundur satu langkah, dan Lewati hilang di langkah terakhir", () => {
    click(button("Lanjut"));
    click(container.querySelector('[aria-label="Kembali"]')!);
    expect(title()).toBe("Pekan ini");
    for (let i = 0; i < 4; i++) click(button("Lanjut"));
    expect(Array.from(container.querySelectorAll("button")).some((b) => b.textContent?.trim() === "Lewati")).toBe(false);
  });

  it("Lewati dan tombol Esc menutup tur kapan saja", () => {
    click(button("Lewati"));
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(onFinish).toHaveBeenCalledTimes(2);
  });

  it("bila bagian yang disorot tidak ada, layar digelapkan penuh dan penjelasan tetap tampil", () => {
    document.querySelector('[data-tour="week"]')?.remove();
    act(() => root.render(<HomeTour onFinish={onFinish} key="baru" />));
    expect(container.querySelector("[data-spotlight]")).toBeNull();
    expect(title()).toBe("Pekan ini");
  });

  it("dapat menjalankan langkah dan label tur khusus tab lain", () => {
    act(() =>
      root.render(
        <HomeTour
          key="nutrisi"
          steps={TAB_TOURS.nutrisi}
          label={TOUR_LABELS.nutrisi}
          onFinish={onFinish}
        />
      )
    );
    expect(container.querySelector('[role="dialog"]')?.getAttribute("aria-label")).toBe("Tur Nutrisi");
    expect(title()).toBe("Target harian");
    expect(container.textContent).toContain("1 dari 4");
  });
});
