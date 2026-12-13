import { createRoot, type Root } from "react-dom/client";
import { act, useState } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { WeekActivityStrip, countActiveDays, weekDays } from "./WeekActivityStrip";
import { todayISO } from "../lib/health";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Rabu, 16 Desember 2026. Pekan: Senin 14 sampai Minggu 20.
const REF = new Date(2026, 11, 16);

let container: HTMLDivElement;
let root: Root;
let picked: Date | null;

function Harness({ activity, scheduled }: { activity: string[]; scheduled: string[] }) {
  const [selected, setSelected] = useState(REF);
  return (
    <WeekActivityStrip
      selected={selected}
      onSelect={(d) => {
        picked = d;
        setSelected(d);
      }}
      activityDates={activity}
      scheduledWeekdays={scheduled}
      reference={REF}
    />
  );
}

const dots = () =>
  Array.from(container.querySelectorAll("[data-dot]")).map((el) => el.getAttribute("data-dot"));

beforeEach(() => {
  picked = null;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("weekDays & countActiveDays", () => {
  it("pekan dimulai Senin dan berisi 7 hari", () => {
    const days = weekDays(REF);
    expect(days).toHaveLength(7);
    expect(todayISO(days[0])).toBe("2026-12-14");
    expect(todayISO(days[6])).toBe("2026-12-20");
  });

  it("menghitung hari aktif pekan ini sampai hari ini, mengabaikan pekan lain dan hari depan", () => {
    const active = ["2026-12-13", "2026-12-14", "2026-12-16", "2026-12-18"];
    expect(countActiveDays(active, REF)).toBe(2); // 14 dan 16 saja
  });
});

describe("WeekActivityStrip", () => {
  it("titik hijau untuk hari beraktivitas, biru untuk hari ke depan yang berjadwal", () => {
    act(() => root.render(<Harness activity={["2026-12-14", "2026-12-16"]} scheduled={["Jumat", "Senin"]} />));
    // Sen 14 (aktif), Sel 15, Rab 16 (aktif), Kam 17, Jum 18 (jadwal), Sab 19, Min 20
    expect(dots()).toEqual(["green", "none", "green", "none", "blue", "none", "none"]);
  });

  it("jadwal pada hari yang sudah lewat tidak diberi titik biru", () => {
    act(() => root.render(<Harness activity={[]} scheduled={["Senin"]} />));
    expect(dots()[0]).toBe("none"); // Senin 14 sudah lewat
  });

  it("menyentuh tanggal memilih hari itu", () => {
    act(() => root.render(<Harness activity={[]} scheduled={[]} />));
    const friday = container.querySelector('[aria-label^="Jumat 18"]') as HTMLElement;
    act(() => friday.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(picked && todayISO(picked)).toBe("2026-12-18");
    expect(friday.getAttribute("aria-pressed")).toBe("true");
  });

  it("menampilkan keterangan titik", () => {
    act(() => root.render(<Harness activity={[]} scheduled={[]} />));
    expect(container.textContent).toContain("Ada aktivitas");
    expect(container.textContent).toContain("Ada jadwal");
  });
});
