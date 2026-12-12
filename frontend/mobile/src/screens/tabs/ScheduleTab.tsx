import { useState } from "react";
import { Bike, ChevronLeft, ChevronRight, Dumbbell, Plus, X } from "lucide-react";
import { FlatCard } from "../../components/ui";
import type { AgentDomain, AgendaItem, WeeklyRoutine } from "../../types/habitfit";

const MONTHS = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

export function ScheduleTab({
  weeklyRoutines,
  onAddAgenda,
}: {
  weeklyRoutines: WeeklyRoutine[];
  onAddAgenda: (item: Omit<AgendaItem, "id" | "isCompleted">) => void;
}) {
  const [monthIdx, setMonthIdx] = useState(9); // Oktober
  const [year, setYear] = useState(2026);
  const [selectedDay, setSelectedDay] = useState(18);
  const [modalOpen, setModalOpen] = useState(false);

  const [title, setTitle] = useState("");
  const [timeLabel, setTimeLabel] = useState("07.00");
  const [agent, setAgent] = useState<AgentDomain>("fitness");

  const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
  const jsFirstDay = new Date(year, monthIdx, 1).getDay(); // 0=Sun..6=Sat
  const leadingBlanks = (jsFirstDay + 6) % 7; // Mon=0..Sun=6

  const prevMonth = () => {
    if (monthIdx === 0) {
      setMonthIdx(11);
      setYear((y) => y - 1);
    } else {
      setMonthIdx((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (monthIdx === 11) {
      setMonthIdx(0);
      setYear((y) => y + 1);
    } else {
      setMonthIdx((m) => m + 1);
    }
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddAgenda({
      title: title.trim(),
      timeLabel: timeLabel.trim() || "07.00",
      subtitle: `Jadwal tanggal ${selectedDay} ${MONTHS[monthIdx]}`,
      agent,
    });
    setTitle("");
    setModalOpen(false);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight text-ink">Jadwal</h1>
          <p className="text-xs text-muted">
            Pilih tanggal untuk melihat rincian jadwal hari itu.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex h-9 shrink-0 items-center gap-1 rounded-[10px] bg-brand-orange px-3 text-xs font-semibold text-white active:bg-brand-orangeDark"
        >
          <Plus className="h-4 w-4" />
          Tambah jadwal
        </button>
      </div>

      <FlatCard>
        <div className="flex items-center justify-between">
          <button
            type="button"
            aria-label="Bulan sebelumnya"
            onClick={prevMonth}
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-blueTint text-ink"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-base font-bold text-ink">
            {MONTHS[monthIdx]} {year}
          </span>
          <button
            type="button"
            aria-label="Bulan berikutnya"
            onClick={nextMonth}
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-blueTint text-ink"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-7 gap-1 text-center">
          {["SEN", "SEL", "RAB", "KAM", "JUM", "SAB", "MIN"].map((d) => (
            <span key={d} className="text-[11px] font-semibold text-muted">
              {d}
            </span>
          ))}
        </div>

        <div className="mt-2 grid grid-cols-7 gap-1">
          {Array.from({ length: leadingBlanks }).map((_, i) => (
            <div key={`blank-${i}`} className="h-9" />
          ))}
          {Array.from({ length: daysInMonth }).map((_, idx) => {
            const day = idx + 1;
            const isSelected = day === selectedDay;
            const hasWorkout = day % 2 === 1 && day <= 29;
            const allDone = day < 18 && day % 3 === 2;
            return (
              <button
                key={day}
                type="button"
                onClick={() => setSelectedDay(day)}
                className={`flex h-9 flex-col items-center justify-center rounded-lg border transition-colors ${
                  isSelected
                    ? "border-brand-orange bg-brand-orangeTint"
                    : "border-transparent bg-surface hover:bg-canvas"
                }`}
              >
                <span
                  className={`text-[11px] leading-none ${
                    isSelected ? "font-bold text-brand-orange" : "font-medium text-ink"
                  }`}
                >
                  {day}
                </span>
                <div className="mt-1 flex h-1.5 items-center gap-0.5">
                  {allDone ? (
                    <span className="h-1.5 w-1.5 rounded-full bg-brand-green" />
                  ) : hasWorkout ? (
                    <span className="h-1.5 w-1.5 rounded-full bg-brand-blue" />
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-border pt-3 text-[10px] text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-blue" />
            Ada latihan
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-green" />
            Semua selesai
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-orange" />
            Dipilih / sebagian
          </span>
        </div>
      </FlatCard>

      <FlatCard>
        <div className="flex items-center justify-between pb-2">
          <span className="text-sm font-bold text-ink">Latihan rutin tiap minggu</span>
          <span className="text-[11px] font-semibold text-brand-orange">
            {weeklyRoutines.length} Jadwal
          </span>
        </div>
        <div className="flex flex-col gap-2">
          {weeklyRoutines.map((r) => (
            <div
              key={r.id}
              className="flex items-center gap-3 rounded-[10px] bg-brand-blueTint p-2.5"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface text-brand-blue">
                {r.icon === "bike" ? (
                  <Bike className="h-5 w-5" />
                ) : (
                  <Dumbbell className="h-5 w-5" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-ink">{r.title}</p>
                <p className="truncate text-xs text-muted">
                  {r.dayOfWeek} · {r.timeLabel} · {r.durationMinutes} menit
                </p>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
            </div>
          ))}
        </div>
      </FlatCard>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4">
          <div className="w-full max-w-sm rounded-[14px] border border-border bg-surface p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold text-ink">Tambah jadwal</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-muted hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAdd} className="space-y-3">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Jalan santai sore"
                className="h-11 w-full rounded-[10px] border border-border px-3 text-sm outline-none focus:border-brand-orange"
              />
              <input
                type="text"
                value={timeLabel}
                onChange={(e) => setTimeLabel(e.target.value)}
                placeholder="Jam (07.00)"
                className="h-11 w-full rounded-[10px] border border-border px-3 text-sm outline-none focus:border-brand-orange"
              />
              <select
                value={agent}
                onChange={(e) => setAgent(e.target.value as AgentDomain)}
                className="h-11 w-full rounded-[10px] border border-border bg-surface px-3 text-sm outline-none focus:border-brand-orange"
              >
                <option value="fitness">Fitness AI</option>
                <option value="nutrition">Nutrition AI</option>
                <option value="medical">Medical AI</option>
                <option value="behavioral">Behavioral AI</option>
              </select>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-11 rounded-[10px] border border-border text-sm font-semibold text-ink"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-11 rounded-[10px] bg-brand-orange text-sm font-bold text-white"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
