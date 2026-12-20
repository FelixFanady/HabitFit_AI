import { createRoot, type Root } from "react-dom/client";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ScheduleTab } from "./ScheduleTab";
import { TAB_TOURS } from "../../lib/tours";
import { weekdayName } from "../../lib/schedule";
import type { AiPlan, WeeklyRoutine } from "../../types/habitfit";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const today = weekdayName(new Date());
// Selalu berbeda dari hari ini, supaya hanya satu latihan yang jatuh "Hari ini" (dulu "Minggu" tetap, gagal tiap Minggu).
const tomorrow = weekdayName(new Date(Date.now() + 24 * 60 * 60 * 1000));

const routines: WeeklyRoutine[] = [
  { id: "r1", title: "Jogging pagi AI", dayOfWeek: today, timeLabel: "06.00", durationMinutes: 35, icon: "run" },
  { id: "r2", title: "Sepeda santai AI", dayOfWeek: tomorrow, timeLabel: "07.00", durationMinutes: 40, icon: "bike" },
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

    // Tanggal di luar pekan ini ada di tampilan sebulan.
    act(() => (container.querySelector('[aria-label="Tampilkan sebulan"]') as HTMLElement)
      .dispatchEvent(new MouseEvent("click", { bubbles: true })));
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

  it("hanya halaman yang di-scroll ke bawah: tidak ada daftar dengan scroll vertikal di dalam", () => {
    const many: WeeklyRoutine[] = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat"].map((day, i) => ({
      id: `w${i}`, title: `Latihan ${i}`, dayOfWeek: day, timeLabel: "06.00", durationMinutes: 30, icon: "run" as const,
    }));
    render(plan, many);
    expect(container.querySelectorAll(".overflow-y-auto").length).toBe(0);
    expect(container.textContent).not.toContain("Geser ke bawah");
    // Latihan mingguan dan saran AI digeser ke samping.
    const weekly = container.querySelector('[aria-label="Latihan mingguan"]') as HTMLElement;
    const suggestions = container.querySelector('[aria-label="Saran dari 5 AI"]') as HTMLElement;
    expect(weekly.className).toContain("overflow-x-auto");
    expect(suggestions.className).toContain("overflow-x-auto");
    expect(weekly.querySelectorAll("button").length).toBe(5);
  });

  it("kalender awalnya sepekan dan bisa dibuka menjadi sebulan", () => {
    render(plan, routines);
    const days = () => container.querySelectorAll('[data-tour="jadwal-calendar"] button[aria-pressed]').length;
    expect(days()).toBe(7);
    act(() => (container.querySelector('[aria-label="Tampilkan sebulan"]') as HTMLElement)
      .dispatchEvent(new MouseEvent("click", { bubbles: true })));
    const now = new Date();
    expect(days()).toBe(new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate());
  });

  it("kalender tidak punya tombol Hari ini, dan judul hari hanya berlabel Hari ini di tanggal hari ini", () => {
    render(plan, routines);
    const click = (el: Element) => act(() => el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    const calendar = () => container.querySelector('[data-tour="jadwal-calendar"]') as HTMLElement;
    const heading = () => container.querySelector('[data-tour="jadwal-day"] h2')?.textContent ?? "";

    expect(calendar().textContent).not.toContain("Hari ini");
    expect(heading()).toContain("Hari ini");

    click(container.querySelector('[aria-label="Pekan berikutnya"]') as HTMLElement);
    expect(calendar().textContent).not.toContain("Hari ini");
    expect(heading()).not.toContain("Hari ini");

    click(container.querySelector('[aria-label="Pekan sebelumnya"]') as HTMLElement);
    expect(heading()).toContain("Hari ini");
  });

  it("penanda Hari ini di kartu latihan mingguan hilang saat tanggal digeser", () => {
    render(plan, routines);
    const click = (el: Element) => act(() => el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    const carousel = () => container.querySelector('[aria-label="Latihan mingguan"]') as HTMLElement;

    expect(carousel().textContent).toContain("Hari ini");
    expect(carousel().querySelectorAll(".ring-2").length).toBe(1);

    // Pekan depan, hari yang sama dengan hari ini (mis. Jumat 18 lalu Jumat 25): bukan hari ini lagi.
    click(container.querySelector('[aria-label="Pekan berikutnya"]') as HTMLElement);
    expect(carousel().textContent).not.toContain("Hari ini");
    expect(carousel().querySelectorAll(".ring-2").length).toBe(0);
    expect(carousel().textContent).toContain(today);

    click(container.querySelector('[aria-label="Pekan sebelumnya"]') as HTMLElement);
    expect(carousel().textContent).toContain("Hari ini");
  });

  it("chip saran AI membuka penjelasan lengkap agen", () => {
    render(plan, routines);
    const chip = container.querySelector('[aria-label^="Nutrisi: Porsi kecil sering"]') as HTMLElement;
    act(() => chip.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    const sheet = document.querySelector('[role="dialog"][aria-label="Nutrition AI"]');
    expect(sheet?.textContent).toContain("Makan 4 kali");
  });

  it("latihan hari ini di jadwal harian membuka latihan terpandu", () => {
    const onOpenWorkout = vi.fn();
    act(() =>
      root.render(
        <ScheduleTab aiPlan={plan} weeklyRoutines={routines} agendas={[]} activityDates={[]}
          onAddAgenda={() => undefined} onReplan={onReplan} onBack={() => undefined} onOpenWorkout={onOpenWorkout} />
      )
    );
    const day = container.querySelector('[data-tour="jadwal-day"]')!;
    const start = day.querySelector('[aria-label="Mulai latihan Jogging pagi AI"]') as HTMLElement;
    act(() => start.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(onOpenWorkout).toHaveBeenCalledWith(routines[0]);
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
