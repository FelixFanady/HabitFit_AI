import { useState } from "react";
import { Bike, ChevronDown, ChevronLeft, ChevronRight, Dumbbell, Footprints, Plus, X } from "lucide-react";
import { FlatCard, IconDot, ScreenHeader, SectionTitle } from "../../components/ui";
import type { AgentDomain, AgendaItem, WeeklyRoutine } from "../../types/habitfit";

const MONTHS = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

const inputClass =
  "h-12 w-full rounded-2xl bg-canvas px-4 text-sm text-ink outline-none ring-1 ring-transparent focus:ring-brand-orange";

export function ScheduleTab({
  weeklyRoutines,
  onAddAgenda,
  onBack,
}: {
  weeklyRoutines: WeeklyRoutine[];
  onAddAgenda: (item: Omit<AgendaItem, "id" | "isCompleted">) => void;
  onBack: () => void;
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
    <div className="flex flex-col gap-6">
      <ScreenHeader
        title="Jadwal"
        onBack={onBack}
        actionLabel="Tambah jadwal"
        actionIcon={<Plus className="h-5 w-5" />}
        onAction={() => setModalOpen(true)}
      />

      <FlatCard className="p-5">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1 text-[16px] font-semibold text-ink">
            {MONTHS[monthIdx]} {year}
            <ChevronDown className="h-4 w-4 text-muted" />
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              aria-label="Bulan sebelumnya"
              onClick={prevMonth}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-canvas text-ink"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Bulan berikutnya"
              onClick={nextMonth}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-canvas text-ink"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-7 gap-1 text-center">
          {["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map((d) => (
            <span key={d} className="text-[12px] text-muted">
              {d}
            </span>
          ))}
        </div>

        <div className="mt-2 grid grid-cols-7 gap-y-1.5">
          {Array.from({ length: leadingBlanks }).map((_, i) => (
            <div key={`blank-${i}`} className="h-11" />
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
                className="flex h-11 flex-col items-center justify-center"
              >
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-full text-[13px] tabular-nums transition-colors ${
                    isSelected
                      ? "bg-brand-orange font-semibold text-white"
                      : "font-medium text-ink hover:bg-canvas"
                  }`}
                >
                  {day}
                </span>
                <span
                  className={`mt-0.5 h-1 w-1 rounded-full ${
                    allDone ? "bg-brand-green" : hasWorkout ? "bg-brand-blue" : "bg-transparent"
                  }`}
                />
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-border pt-4 text-[12px] text-muted">
          <Legend color="bg-brand-blue" label="Ada latihan" />
          <Legend color="bg-brand-green" label="Semua selesai" />
          <Legend color="bg-brand-orange" label="Dipilih" />
        </div>
      </FlatCard>

      <section className="flex flex-col gap-3">
        <SectionTitle title={`Latihan Rutin (${weeklyRoutines.length})`} />
        {weeklyRoutines.length === 0 && (
          <p className="rounded-[22px] bg-surface px-4 py-4 text-[13px] leading-relaxed text-muted shadow-card">
            Belum ada latihan rutin. Aktivitas yang disarankan agen hari ini ada di Agenda pada tab
            Beranda.
          </p>
        )}
        <div className="flex flex-col gap-2.5">
          {weeklyRoutines.map((r) => (
            <div
              key={r.id}
              className="flex items-center gap-3.5 rounded-[22px] bg-surface px-4 py-3.5 shadow-card"
            >
              <IconDot className="h-11 w-11 bg-brand-orangeTint text-brand-orange">
                {r.icon === "bike" ? (
                  <Bike className="h-5 w-5" />
                ) : r.icon === "run" ? (
                  <Footprints className="h-5 w-5" />
                ) : (
                  <Dumbbell className="h-5 w-5" />
                )}
              </IconDot>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-medium text-ink">{r.title}</p>
                <p className="truncate text-[13px] text-muted">
                  {r.dayOfWeek} · {r.timeLabel}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[12px] text-muted">Durasi</p>
                <p className="text-[15px] font-semibold text-ink">{r.durationMinutes} mnt</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 sm:items-center sm:p-4">
          <div className="pb-safe w-full max-w-md rounded-t-[28px] bg-surface p-5 sm:max-w-sm sm:rounded-[28px]">
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-border sm:hidden" />
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-[17px] font-semibold text-ink">
                Tambah jadwal · {selectedDay} {MONTHS[monthIdx]}
              </h3>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setModalOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-canvas text-muted hover:text-ink"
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
                className={inputClass}
              />
              <input
                type="text"
                value={timeLabel}
                onChange={(e) => setTimeLabel(e.target.value)}
                placeholder="Jam (07.00)"
                className={inputClass}
              />
              <select
                value={agent}
                onChange={(e) => setAgent(e.target.value as AgentDomain)}
                className={inputClass}
              >
                <option value="fitness">Fitness AI</option>
                <option value="nutrition">Nutrition AI</option>
                <option value="medical">Medical AI</option>
                <option value="behavioral">Behavioral AI</option>
              </select>
              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-12 rounded-full bg-canvas text-sm font-semibold text-ink"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-12 rounded-full bg-brand-orange text-sm font-semibold text-white"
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

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`h-1.5 w-1.5 rounded-full ${color}`} />
      {label}
    </span>
  );
}
