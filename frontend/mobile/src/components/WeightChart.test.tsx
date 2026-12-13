import { createRoot, type Root } from "react-dom/client";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { WeightChart, chartRange, labelIndexes } from "./WeightChart";
import type { WeightEntry } from "../types/habitfit";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const entry = (n: number, weightKg: number): WeightEntry => ({
  id: `e${n}`,
  isoDate: `2026-12-${String(n).padStart(2, "0")}`,
  dateLabel: `${n} Des`,
  weightKg,
  deltaKg: 0,
});

let container: HTMLDivElement;
let root: Root;

const render = (entries: WeightEntry[], target = 66) =>
  act(() => root.render(<WeightChart entries={entries} targetWeight={target} />));
const point = (label: string) =>
  container.querySelector(`[role="button"][aria-label="${label}"]`) as SVGGElement;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("chartRange & labelIndexes", () => {
  it("memberi ruang di atas dan bawah serta selisih minimal 2 kg", () => {
    expect(chartRange([70, 72])).toEqual({ lo: 69, hi: 73 });
    const flat = chartRange([70, 70]);
    expect(flat.hi - flat.lo).toBe(2);
  });
  it("label sumbu X maksimal 5 dan memuat pertama dan terakhir", () => {
    expect(labelIndexes(3)).toEqual([0, 1, 2]);
    const many = labelIndexes(12);
    expect(many).toHaveLength(5);
    expect(many[0]).toBe(0);
    expect(many[many.length - 1]).toBe(11);
  });
});

describe("WeightChart", () => {
  it("tidak menampilkan apa pun bila belum ada catatan", () => {
    render([]);
    expect(container.innerHTML).toBe("");
  });

  it("tidak menulis jumlah catatan dan menandai catatan terbaru secara default", () => {
    render([entry(1, 72), entry(8, 71.4), entry(15, 70.9)]);
    const text = container.textContent ?? "";
    expect(text).not.toMatch(/\d+ catatan/);
    expect(text).toContain("70,9");
    expect(text).toContain("−0,5 kg");
    expect(text).toContain("di atas target");
    expect(point("15 Des: 70,9 kg").getAttribute("aria-pressed")).toBe("true");
  });

  it("sumbu kg dan garis target ditampilkan", () => {
    render([entry(1, 72), entry(8, 70)]);
    expect(container.textContent).toContain("Target 66 kg");
    expect(container.querySelectorAll("line").length).toBeGreaterThan(4);
  });

  it("menyentuh titik menampilkan berat dan perubahan titik itu", () => {
    render([entry(1, 72), entry(8, 71.4), entry(15, 70.9)]);
    act(() => point("8 Des: 71,4 kg").dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(container.textContent).toContain("71,4");
    expect(container.textContent).toContain("−0,6 kg");
    expect(point("8 Des: 71,4 kg").getAttribute("aria-pressed")).toBe("true");
  });

  it("perubahan menjauhi target diberi warna peringatan", () => {
    render([entry(1, 70), entry(8, 71)]);
    expect(container.querySelector(".bg-brand-orangeTint")?.textContent).toContain("+1,0 kg");
  });

  it("satu catatan: tanpa garis tren dan tanpa chip perubahan, ada petunjuk menambah catatan", () => {
    render([entry(1, 72)]);
    expect(container.querySelector("polyline")).toBeNull();
    expect(container.textContent).not.toContain("Catatan pertama");
    expect(container.textContent).toContain("Catat berat lagi");
  });

  it("hanya 12 catatan terakhir yang digambar", () => {
    render(Array.from({ length: 20 }, (_, i) => entry(i + 1, 80 - i * 0.2)));
    expect(container.querySelectorAll('[role="button"]')).toHaveLength(12);
  });
});
