import { useMemo, useState } from "react";
import {
  Bike,
  Check,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Footprints,
  Play,
  Plus,
  Sparkles,
  X,
} from "lucide-react";
import {
  AgentPill,
  FlatCard,
  IconDot,
  ScreenHeader,
  SectionTitle,
} from "../../components/ui";
import { ScrollList } from "../../components/ScrollList";
import { WheelTimePicker } from "../../components/WheelTimePicker";
import { planKeyword, todayISO } from "../../lib/health";
import { weekdayName } from "../../lib/schedule";
import { AGENT_META } from "../../types/habitfit";
import type {
  AgendaItem,
  AgentDomain,
  AiPlan,
  PlanKeywordField,
  WeeklyRoutine,
} from "../../types/habitfit";

const MONTHS = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

const AGENT_SUGGESTIONS: { agent: AgentDomain; label: string; field: PlanKeywordField }[] = [
  { agent: "nutrition", label: "Nutrisi", field: "nutrition" },
  { agent: "medical", label: "Keamanan", field: "safety" },
  { agent: "fitness", label: "Aktivitas", field: "movement" },
  { agent: "behavioral", label: "Kebiasaan", field: "habit" },
  { agent: "progress", label: "Progres", field: "progress" },
];

const inputClass =
  "h-12 w-full rounded-2xl bg-canvas px-4 text-sm text-ink outline-none ring-1 ring-transparent focus:ring-brand-orange";

function RoutineIcon({ icon }: { icon: WeeklyRoutine["icon"] }) {
  if (icon === "bike") return <Bike className="h-5 w-5" />;
  if (icon === "strength") return <Dumbbell className="h-5 w-5" />;
  return <Footprints className="h-5 w-5" />;
}

interface DayRow {
  key: string;
  time: string;
  title: string;
  subtitle: string;
  agent: AgentDomain;
  done?: boolean;
  /** Ketuk baris: centang agenda hari ini atau buka latihan terpandu. */
  onPress?: () => void;
  actionLabel?: string;
}

export function ScheduleTab({
  aiPlan,
  weeklyRoutines,
  agendas,
  activityDates,
  onAddAgenda,
  onReplan,
  onBack,
  onToggleAgenda,
  onOpenWorkout,
}: {
  aiPlan: AiPlan | null;
  weeklyRoutines: WeeklyRoutine[];
  agendas: AgendaItem[];
  activityDates: string[];
  onAddAgenda: (item: Omit<AgendaItem, "id" | "isCompleted">) => void;
  onReplan: () => void;
  onBack: () => void;
  onToggleAgenda?: (id: string) => void;
  /** Buka layar latihan terpandu dari Fitness AI. */
  onOpenWorkout?: (routine: WeeklyRoutine) => void;
}) {
  const today = useMemo(() => new Date(), []);
  const [monthIdx, setMonthIdx] = useState(today.getMonth());
  const [year, setYear] = useState(today.getFullYear());
  const [selectedDay, setSelectedDay] = useState(today.getDate());
  const [modalOpen, setModalOpen] = useState(false);

  const [title, setTitle] = useState("");
  const [time, setTime] = useState("07:00");
  const [agent, setAgent] = useState<AgentDomain>("fitness");

  const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
  const leadingBlanks = (new Date(year, monthIdx, 1).getDay() + 6) % 7; // Senin = 0
  const selectedDate = new Date(year, monthIdx, Math.min(selectedDay, daysInMonth));
  const isToday = todayISO(selectedDate) === todayISO(today);
  const isTodayOrFuture = todayISO(selectedDate) >= todayISO(today);
  const selectedWeekday = weekdayName(selectedDate);
  const activitySet = useMemo(() => new Set(activityDates), [activityDates]);

  const changeMonth = (delta: number) => {
    const next = new Date(year, monthIdx + delta, 1);
    setMonthIdx(next.getMonth());
    setYear(next.getFullYear());
  };

  // Jadwal untuk tanggal terpilih: latihan mingguan pada hari itu + agenda harian (hanya hari ini).
  const rows: DayRow[] = [
    ...weeklyRoutines
      .filter((r) => r.dayOfWeek === selectedWeekday)
      .map<DayRow>((r) => ({
        key: r.id,
        time: r.timeLabel,
        title: r.title,
        subtitle: `${r.durationMinutes} mnt · ${onOpenWorkout ? "Ketuk untuk mulai latihan" : "Latihan mingguan"}`,
        agent: "fitness",
        onPress: onOpenWorkout ? () => onOpenWorkout(r) : undefined,
        actionLabel: `Mulai latihan ${r.title}`,
      })),
    // Rutinitas harian dari saran 5 AI berulang tiap hari, jadi tampil untuk hari ini dan ke depan.
    // Agenda manual hanya milik hari ini. Hari ini: ketuk untuk mencentang. Hari lain: rutin harian.
    ...agendas
      .filter((a) => (a.source === "manual" ? isToday : isTodayOrFuture))
      .map<DayRow>((a) => {
        const canToggle = isToday && Boolean(onToggleAgenda);
        const area = a.subtitle.split("·")[0].trim() || AGENT_META[a.agent].label;
        return {
          key: a.id,
          time: a.timeLabel,
          title: a.title,
          subtitle: isToday
            ? a.isCompleted
              ? `${area} · Selesai`
              : `${area} · ${canToggle ? "Ketuk untuk centang" : AGENT_META[a.agent].fullName}`
            : `${area} · Rutin harian dari ${AGENT_META[a.agent].fullName}`,
          agent: a.agent,
          done: isToday ? a.isCompleted : undefined,
          onPress: canToggle ? () => onToggleAgenda?.(a.id) : undefined,
          actionLabel: `${a.isCompleted ? "Batalkan centang" : "Tandai selesai"}: ${a.title}`,
        };
      }),
  ].sort((a, b) => a.time.localeCompare(b.time));

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddAgenda({
      title: title.trim(),
      timeLabel: time.replace(":", "."),
      subtitle: "Ditambah manual",
      agent,
    });
    setTitle("");
    setModalOpen(false);
  };

  const sourceLabel = aiPlan?.source === "ai" ? "Saran AI" : "Simulasi lokal";

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader
        title="Jadwal"
        onBack={onBack}
        actionLabel="Tambah jadwal"
        actionIcon={<Plus className="h-5 w-5" />}
        onAction={() => setModalOpen(true)}
      />

      <FlatCard data-tour="jadwal-calendar" className="p-5">
        <div className="flex items-center justify-between">
          <span className="text-[16px] font-semibold text-ink">
            {MONTHS[monthIdx]} {year}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              aria-label="Bulan sebelumnya"
              onClick={() => changeMonth(-1)}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-canvas text-ink"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Bulan berikutnya"
              onClick={() => changeMonth(1)}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-canvas text-ink"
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
            const date = new Date(year, monthIdx, day);
            const isSelected = day === selectedDay;
            const hasRoutine = weeklyRoutines.some((r) => r.dayOfWeek === weekdayName(date));
            const hasActivity = activitySet.has(todayISO(date));
            return (
              <button
                key={day}
                type="button"
                aria-label={`${day} ${MONTHS[monthIdx]}`}
                aria-pressed={isSelected}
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
                    hasActivity ? "bg-brand-green" : hasRoutine ? "bg-brand-blue" : "bg-transparent"
                  }`}
                />
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-border pt-4 text-[12px] text-muted">
          <Legend color="bg-brand-blue" label="Jadwal latihan" />
          <Legend color="bg-brand-green" label="Ada aktivitas tercatat" />
          <Legend color="bg-brand-orange" label="Dipilih" />
        </div>
      </FlatCard>

      <section data-tour="jadwal-day" className="flex flex-col gap-3">
        <SectionTitle title={`${selectedWeekday}, ${selectedDate.getDate()} ${MONTHS[selectedDate.getMonth()]}`} />
        {rows.length === 0 ? (
          <p className="rounded-[22px] bg-surface px-4 py-4 text-[13px] leading-relaxed text-muted shadow-card">
            {isTodayOrFuture
              ? "Belum ada saran untuk hari ini. Susun rencana agar kelima agen mengisi jadwalmu."
              : "Riwayat hari yang sudah lewat tidak disimpan di jadwal. Lihat tab Progres untuk catatanmu."}
          </p>
        ) : (
          <ScrollList count={rows.length} label="Jadwal hari terpilih">
            {rows.map((row) => {
              const body = (
                <>
                  {row.done !== undefined && row.onPress ? (
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[1.5px] transition-colors ${
                        row.done ? "border-brand-orange bg-brand-orange text-white" : "border-border text-muted"
                      }`}
                    >
                      {row.done ? (
                        <Check className="h-5 w-5" />
                      ) : (
                        <span className="text-[11px] font-semibold tabular-nums">{row.time}</span>
                      )}
                    </span>
                  ) : (
                    <span className="w-12 shrink-0 text-[13px] font-semibold tabular-nums text-ink">
                      {row.time}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p
                      className={`truncate text-[15px] font-medium ${
                        row.done ? "text-muted line-through" : "text-ink"
                      }`}
                    >
                      {row.title}
                    </p>
                    <p className="truncate text-[13px] text-muted">{row.subtitle}</p>
                  </div>
                  {row.done === undefined && row.onPress ? (
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-orange text-white">
                      <Play className="h-4 w-4" aria-hidden />
                    </span>
                  ) : (
                    <AgentPill agent={row.agent} />
                  )}
                </>
              );
              const rowClass =
                "flex h-[70px] w-full shrink-0 snap-start items-center gap-3.5 rounded-[22px] bg-surface px-4 text-left shadow-card";
              return row.onPress ? (
                <button
                  key={row.key}
                  type="button"
                  aria-label={row.actionLabel}
                  onClick={row.onPress}
                  className={`${rowClass} active:bg-canvas`}
                >
                  {body}
                </button>
              ) : (
                <div key={row.key} className={rowClass}>
                  {body}
                </div>
              );
            })}
          </ScrollList>
        )}
      </section>

      <section data-tour="jadwal-ai" className="flex flex-col gap-3">
        <SectionTitle title="Saran dari 5 AI" />
        {aiPlan ? (
          <>
            <p className="-mt-1 flex items-center gap-1.5 text-[12px] text-muted">
              <Sparkles className="h-3.5 w-3.5 text-brand-orange" aria-hidden />
              {sourceLabel}
            </p>
            <ScrollList count={AGENT_SUGGESTIONS.length} label="Saran dari 5 AI">
              {AGENT_SUGGESTIONS.map(({ agent: domain, label, field }) => {
                const keyword = planKeyword(aiPlan, field);
                return (
                  <div
                    key={domain}
                    className="flex h-[70px] shrink-0 snap-start items-center justify-between gap-3 rounded-[22px] bg-surface px-4 shadow-card"
                  >
                    <div className="min-w-0">
                      <p className="text-[12px] text-muted">{label}</p>
                      <p className="truncate text-[15px] font-medium text-ink">
                        {keyword || "Belum ada saran"}
                      </p>
                    </div>
                    <AgentPill agent={domain} />
                  </div>
                );
              })}
            </ScrollList>
          </>
        ) : (
          <div className="rounded-[22px] bg-surface px-4 py-4 shadow-card">
            <p className="text-[13px] leading-relaxed text-muted">
              Belum ada saran. Susun rencana agar kelima agen mengisi jadwalmu.
            </p>
            <button
              type="button"
              onClick={onReplan}
              className="mt-3 h-11 rounded-full bg-brand-orange px-5 text-[13px] font-semibold text-white active:bg-brand-orangeDark"
            >
              Susun rencana
            </button>
          </div>
        )}
      </section>

      <section data-tour="jadwal-weekly" className="flex flex-col gap-3">
        <SectionTitle title={`Latihan Mingguan (${weeklyRoutines.length})`} />
        {weeklyRoutines.length === 0 && (
          <div className="rounded-[22px] bg-surface px-4 py-4 shadow-card">
            <p className="text-[13px] leading-relaxed text-muted">
              Fitness AI belum menyusun jadwal mingguan. Rencana yang dibuat sebelum fitur ini ada tidak
              memilikinya.
            </p>
            <button
              type="button"
              onClick={onReplan}
              className="mt-3 h-11 rounded-full bg-brand-orange px-5 text-[13px] font-semibold text-white active:bg-brand-orangeDark"
            >
              Susun ulang rencana
            </button>
          </div>
        )}
        {weeklyRoutines.length > 0 && (
        <ScrollList count={weeklyRoutines.length} label="Latihan mingguan">
          {weeklyRoutines.map((r) => (
            <button
              key={r.id}
              type="button"
              disabled={!onOpenWorkout}
              onClick={() => onOpenWorkout?.(r)}
              aria-label={`Mulai latihan ${r.title}, ${r.dayOfWeek} ${r.timeLabel}, ${r.durationMinutes} menit`}
              className="flex h-[70px] w-full shrink-0 snap-start items-center gap-3.5 rounded-[22px] bg-surface px-4 text-left shadow-card active:bg-canvas disabled:active:bg-surface"
            >
              <IconDot className="h-11 w-11 bg-brand-orangeTint text-brand-orange">
                <RoutineIcon icon={r.icon} />
              </IconDot>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-medium text-ink">{r.title}</p>
                <p className="truncate text-[13px] text-muted">
                  {r.dayOfWeek} · {r.timeLabel} · {r.durationMinutes} mnt
                </p>
              </div>
              <span className="flex h-10 shrink-0 items-center gap-1 rounded-full bg-brand-orange px-3.5 text-[12px] font-semibold text-white">
                <Play className="h-3.5 w-3.5" aria-hidden />
                Mulai
              </span>
            </button>
          ))}
        </ScrollList>
        )}
      </section>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 sm:items-center sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Tambah jadwal"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-t-[28px] bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:max-w-sm sm:rounded-[28px]"
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-border sm:hidden" />
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-[17px] font-semibold text-ink">Tambah agenda hari ini</h3>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setModalOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-canvas text-muted hover:text-ink"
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
                aria-label="Nama agenda"
                className={inputClass}
              />
              <div>
                <p className="text-xs font-semibold text-ink">Jam</p>
                <WheelTimePicker value={time} onChange={setTime} title="Jam agenda" />
              </div>
              <select
                value={agent}
                onChange={(e) => setAgent(e.target.value as AgentDomain)}
                aria-label="Kategori"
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
