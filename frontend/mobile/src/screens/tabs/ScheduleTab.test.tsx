import { createRoot, type Root } from "react-dom/client";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ScheduleTab } from "./ScheduleTab";
import { TAB_TOURS } from "../../lib/tours";
import { weekdayName } from "../../lib/schedule";
import type { AiPlan, WeeklyRoutine } from "../../types/habitfit";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const today = weekdayName(new Date());

const routines: WeeklyRoutine[] = [
  { id: "r1", title: "Jogging pagi AI", dayOfWeek: today, timeLabel: "06.00", durationMinutes: 35, icon: "run" },
  { id: "r2", title: "Sepeda santai AI", dayOfWeek: "Minggu", timeLabel: "07.00", durationMinutes: 40, icon: "bike" },
];

const plan: AiPlan = {
  source: "ai",
  summary: "ok",
  nutrition: ["Makan 4 kali"],
  movement: ["Jogging"],
  habit: [],
  tracking: [],
  questions: [],
  safetyNotes: [],
  adjustments: [],
  keywords: { nutrition: "Porsi kecil sering", safety: "Hindari pedas", movement: "Jogging 35 menit" },
  weekly: routines,
  meals: [],
  generatedAt: "2026-12-13T00:00:00Z",
};

let container: HTMLDivElement;
let root: Root;
const onReplan = vi.fn();

function render(aiPlan: AiPlan | null, weekly: WeeklyRoutine[]) {
  act(() =>
    root.render(
      <ScheduleTab
        aiPlan={aiPlan}
        weeklyRoutines={weekly}
        agendas={[]}
        activityDates={[]}
        onAddAgenda={() => undefined}
        onReplan={onReplan}
        onBack={() => undefined}
      />
    )
  );
}

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  onReplan.mockReset();
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("Jadwal berisi saran 5 AI", () => {
  it("menampilkan latihan hari ini dari Fitness AI dan kata kunci tiap agen", () => {
    render(plan, routines);
    const text = container.textContent ?? "";
    expect(text).toContain("Jogging pagi AI");
    expect(text).toContain("Latihan Mingguan (2)");
    expect(text).toContain("Porsi kecil sering");
    expect(text).toContain("Hindari pedas");
    expect(text).toContain("Jogging 35 menit");
    expect(text).toContain("Saran AI");
  });

  it("tidak memuat tanggal atau latihan bawaan yang di-hardcode", () => {
    render(null, []);
    const text = container.textContent ?? "";
    expect(text).not.toContain("Oktober 2026");
    expect(text).not.toContain("Bersepeda");
    expect(text).toContain("Belum ada saran");
  });

  it("tanpa rencana menawarkan tombol Susun rencana", () => {
    render(null, []);
    const button = Array.from(container.querySelectorAll("button")).find((b) => b.textContent?.includes("Susun rencana"))!;
    act(() => button.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(onReplan).toHaveBeenCalledOnce();
  });

  it("rutinitas harian dari 5 AI tampil di hari ini dan hari ke depan, tidak di hari lampau", () => {
    const planAgenda = {
      id: "p1", timeLabel: "07.30", title: "Sarapan protein", subtitle: "Nutrisi · Saran AI",
      agent: "nutrition" as const, isCompleted: false, source: "plan" as const,
    };
    const manualAgenda = { ...planAgenda, id: "m1", title: "Agenda manual saya", source: "manual" as const };
    const now = new Date();
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    act(() =>
      root.render(
        <ScheduleTab aiPlan={plan} weeklyRoutines={[]} agendas={[planAgenda, manualAgenda]} activityDates={[]}
          onAddAgenda={() => undefined} onReplan={onReplan} onBack={() => undefined} />
      )
    );
    expect(container.textContent).toContain("Sarapan protein");
    expect(container.textContent).toContain("Agenda manual saya");

    const pick = (day: number) =>
      act(() => (container.querySelector(`[aria-label="${day} ${["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"][now.getMonth()]}"]`) as HTMLElement)
        .dispatchEvent(new MouseEvent("click", { bubbles: true })));
    if (now.getDate() < lastDay) {
      pick(lastDay); // hari ke depan: rutinitas ada, agenda manual tidak
      expect(container.textContent).toContain("Sarapan protein");
      expect(container.textContent).not.toContain("Agenda manual saya");
    }
    if (now.getDate() > 1) {
      pick(1); // hari lampau: tidak ada rutinitas
      expect(container.textContent).not.toContain("Sarapan protein");
    }
  });

  it("daftar menampilkan maksimal 3 baris dan sisanya bisa digulir", () => {
    const many: WeeklyRoutine[] = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat"].map((day, i) => ({
      id: `w${i}`, title: `Latihan ${i}`, dayOfWeek: day, timeLabel: "06.00", durationMinutes: 30, icon: "run" as const,
    }));
    render(plan, many);
    const weekly = container.querySelector('[aria-label="Latihan mingguan"]') as HTMLElement;
    const suggestions = container.querySelector('[aria-label="Saran dari 5 AI"]') as HTMLElement;
    // 3 baris x 70px + 2 jarak 10px + padding 8px = 238px
    expect(weekly.style.maxHeight).toBe("238px");
    expect(suggestions.style.maxHeight).toBe("238px");
    expect(weekly.className).toContain("overflow-y-auto");
    expect(container.textContent).toContain("Geser ke bawah untuk melihat 2 lagi");
  });

  it("daftar dengan 3 baris atau kurang tidak menampilkan petunjuk geser", () => {
    render(plan, routines); // 2 latihan mingguan
    const weekly = container.querySelector('[aria-label="Latihan mingguan"]') as HTMLElement;
    expect(weekly.getAttribute("tabindex")).toBeNull();
  });

  it("tanpa jadwal mingguan menawarkan susun ulang rencana", () => {
    render(plan, []);
    const button = Array.from(container.querySelectorAll("button")).find((b) => b.textContent?.includes("Susun ulang rencana"))!;
    act(() => button.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(onReplan).toHaveBeenCalledOnce();
  });

  it("kalender memakai bulan berjalan dan menandai hari yang punya jadwal latihan", () => {
    render(plan, routines);
    const monthName = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"][new Date().getMonth()];
    expect(container.textContent).toContain(`${monthName} ${new Date().getFullYear()}`);
    expect(container.querySelectorAll(".bg-brand-blue").length).toBeGreaterThan(0);
  });

  it("semua bagian yang dijelaskan tur Jadwal ada di layar", () => {
    render(plan, routines);
    for (const step of TAB_TOURS.jadwal) {
      expect(container.querySelector(`[data-tour="${step.target}"]`), `data-tour=${step.target}`).not.toBeNull();
    }
  });
});
