import { describe, expect, it } from "vitest";
import { buildWeekDays, localWeeklyReview, weekStats } from "./weekly";
import { buildPushReminders } from "./push";
import type { AgendaItem, WeightEntry } from "../types/habitfit";

const today = new Date(2026, 11, 15); // Selasa, 15 Des 2026

describe("ringkasan 7 hari", () => {
  const intake = {
    "2026-12-08": { kcal: 900, protein: 20 }, // 8 hari lalu: di luar jendela 7 hari
    "2026-12-09": { kcal: 1500, protein: 50 },
    "2026-12-10": { kcal: 1800, protein: 70 },
    "2026-12-13": { kcal: 2200, protein: 90 },
    "2026-12-15": { kcal: 2000, protein: 80 },
  };
  const weights: WeightEntry[] = [
    { id: "a", isoDate: "2026-12-10", dateLabel: "10 Des", weightKg: 72, deltaKg: 0 },
    { id: "b", isoDate: "2026-12-15", dateLabel: "15 Des", weightKg: 71.4, deltaKg: -0.6 },
  ];

  it("menyusun 7 hari terakhir berakhir hari ini", () => {
    const days = buildWeekDays(intake, weights, ["2026-12-13", "2026-12-14"], today);
    expect(days.map((d) => d.iso)).toEqual([
      "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15",
    ]);
    expect(days[6]).toMatchObject({ weekday: "Sel", day: 15, kcal: 2000, weight: 71.4 });
    expect(days[2].kcal).toBeNull();
  });

  it("rata-rata hanya dari hari yang tercatat", () => {
    const days = buildWeekDays(intake, weights, ["2026-12-13", "2026-12-14"], today);
    const stats = weekStats(days, 2000);
    expect(stats).toMatchObject({
      avgKcal: 1875, // (1500 + 1800 + 2200 + 2000) / 4
      loggedDays: 4,
      activeDays: 2,
      weightChange: -0.6,
      onTargetDays: 3, // 1800, 2200, 2000 masuk 90-110%
    });
  });

  it("evaluasi lokal diberi label dan fokus yang masuk akal", () => {
    const stats = weekStats(buildWeekDays(intake, weights, [], today), 2000);
    const review = localWeeklyReview(stats, 2000, "2026-12-15");
    expect(review.source).toBe("local");
    expect(review.summary).toContain("1.875 kkal");
    expect(review.highlights).toContain("Berat turun 0,6 kg");
    expect(review.focus).toContain("Catat makan");
    expect(localWeeklyReview(weekStats(buildWeekDays({}, [], [], today), 2000), 2000, "x").summary).toContain(
      "Belum ada catatan"
    );
  });
});

describe("pengingat push", () => {
  it("agenda rencana berulang tiap hari, agenda manual hanya hari ini, yang selesai ditandai", () => {
    const agendas: AgendaItem[] = [
      { id: "p", timeLabel: "07.30", title: "Sarapan", subtitle: "", agent: "nutrition", isCompleted: true, source: "plan" },
      { id: "m", timeLabel: "16.00", title: "Jalan sore", subtitle: "", agent: "fitness", isCompleted: false, source: "manual" },
      { id: "x", timeLabel: "kapan saja", title: "Tanpa jam", subtitle: "", agent: "fitness", isCompleted: false },
    ];
    expect(buildPushReminders(agendas, "2026-12-15")).toEqual([
      { id: "p", time: "07:30", title: "Sarapan", repeat: "daily", date: "2026-12-15", done_date: "2026-12-15" },
      { id: "m", time: "16:00", title: "Jalan sore", repeat: "once", date: "2026-12-15", done_date: undefined },
    ]);
  });
});
