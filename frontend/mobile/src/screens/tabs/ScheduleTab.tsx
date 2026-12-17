import { useMemo, useState } from "react";
import {
  Bike,
  CalendarDays,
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
import { AgentPill, FlatCard, IconDot, ScreenHeader, SectionTitle } from "../../components/ui";
import { WheelTimePicker } from "../../components/WheelTimePicker";
import { planKeyword, todayISO } from "../../lib/health";
import { minutesOf } from "../../lib/notifications";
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
const WEEKDAY_SHORT = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const WEEKDAY_ORDER = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];

const AGENT_SUGGESTIONS: { agent: AgentDomain; label: string; field: PlanKeywordField }[] = [
  { agent: "nutrition", label: "Nutrisi", field: "nutrition" },
  { agent: "medical", label: "Keamanan", field: "safety" },
  { agent: "fitness", label: "Aktivitas", field: "movement" },
  { agent: "behavioral", label: "Kebiasaan", field: "habit" },
  { agent: "progress", label: "Progres", field: "progress" },
];

/** Penjelasan lengkap tiap saran, dibuka saat chip ditekan. */
const SUGGESTION_DETAILS: Record<PlanKeywordField, (plan: AiPlan) => string[]> = {
  nutrition: (plan) => plan.nutrition,
  safety: (plan) => plan.safetyNotes,
  movement: (plan) => plan.movement,
  habit: (plan) => plan.habit,
  progress: (plan) => plan.tracking,
};

const inputClass =
  "h-12 w-full rounded-2xl bg-canvas px-4 text-sm text-ink outline-none ring-1 ring-transparent focus:ring-brand-orange";

/** Daftar yang digeser ke samping: tidak bentrok dengan scroll halaman ke bawah. */
const CAROUSEL =
  "no-scrollbar -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-2 pt-1";

function RoutineIcon({ icon }: { icon: WeeklyRoutine["icon"] }) {
  if (icon === "bike") return <Bike className="h-5 w-5" />;
  if (icon === "strength") return <Dumbbell className="h-5 w-5" />;
  return <Footprints className="h-5 w-5" />;
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** Senin pada pekan tanggal itu. */
function startOfWeek(date: Date): Date {
  const day = startOfDay(date);
  day.setDate(day.getDate() - ((day.getDay() + 6) % 7));
  return day;
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

interface DayRow {
  key: string;
  kind: "workout" | "agenda";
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
  const today = useMemo(() => startOfDay(new Date()), []);
  const todayIso = todayISO(today);
  const [selected, setSelected] = useState<Date>(today);
  const [view, setView] = useState<"week" | "month">("week");
  const [monthCursor, setMonthCursor] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [openSuggestion, setOpenSuggestion] = useState<(typeof AGENT_SUGGESTIONS)[number] | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const [title, setTitle] = useState("");
  const [time, setTime] = useState("07:00");
  const [agent, setAgent] = useState<AgentDomain>("fitness");

  const selectedIso = todayISO(selected);
  const isToday = selectedIso === todayIso;
  const isTodayOrFuture = selectedIso >= todayIso;
  const selectedWeekday = weekdayName(selected);
  const todayWeekday = weekdayName(today);
  const activitySet = useMemo(() => new Set(activityDates), [activityDates]);
  const routineDays = useMemo(() => new Set(weeklyRoutines.map((r) => r.dayOfWeek)), [weeklyRoutines]);

  const pick = (date: Date) => {
    setSelected(startOfDay(date));
    setMonthCursor(new Date(date.getFullYear(), date.getMonth(), 1));
  };
  const shift = (delta: number) => {
    if (view === "week") {
      pick(addDays(selected, delta * 7));
    } else {
      setMonthCursor(new Date(monthCursor.getFullYear(), monthCursor.getMonth() + delta, 1));
    }
  };

  const headerDate = view === "week" ? selected : monthCursor;
  const weekStart = startOfWeek(selected);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const daysInMonth = new Date(monthCursor.getFullYear(), monthCursor.getMonth() + 1, 0).getDate();
  const leadingBlanks = (monthCursor.getDay() + 6) % 7; // Senin = 0

  // Jadwal tanggal terpilih: latihan mingguan pada hari itu + agenda harian.
  const rows: DayRow[] = [
    ...weeklyRoutines
      .filter((r) => r.dayOfWeek === selectedWeekday)
      .map<DayRow>((r) => ({
        key: r.id,
        kind: "workout",
        time: r.timeLabel,
        title: r.title,
        subtitle: `Latihan · ${r.durationMinutes} mnt`,
        agent: "fitness",
        onPress: onOpenWorkout ? () => onOpenWorkout(r) : undefined,
        actionLabel: `Mulai latihan ${r.title}`,
      })),
    // Rutinitas harian dari saran 5 AI berulang tiap hari, jadi tampil untuk hari ini dan ke depan.
    // Agenda manual hanya milik hari ini. Hari ini: ketuk untuk mencentang.
    ...agendas
      .filter((a) => (a.source === "manual" ? isToday : isTodayOrFuture))
      .map<DayRow>((a) => {
        const canToggle = isToday && Boolean(onToggleAgenda);
        const area = a.subtitle.split("·")[0].trim() || AGENT_META[a.agent].label;
        return {
          key: a.id,
          kind: "agenda",
          time: a.timeLabel,
          title: a.title,
          subtitle: isToday
            ? `${area} · ${a.isCompleted ? "Selesai" : canToggle ? "Ketuk untuk centang" : AGENT_META[a.agent].fullName}`
            : `${area} · Rutin harian dari ${AGENT_META[a.agent].fullName}`,
          agent: a.agent,
          done: isToday ? a.isCompleted : undefined,
          onPress: canToggle ? () => onToggleAgenda?.(a.id) : undefined,
          actionLabel: `${a.isCompleted ? "Batalkan centang" : "Tandai selesai"}: ${a.title}`,
        };
      }),
  ].sort((a, b) => a.time.localeCompare(b.time));

  // Hari ini: sorot langkah berikutnya yang belum selesai dan jamnya belum lewat.
  const nowMinutes = new Date().getHours() * 60 + new Date().getMinutes();
  const nextKey = isToday
    ? rows.find((r) => !r.done && (minutesOf(r.time) ?? -1) >= nowMinutes)?.key
    : undefined;
  const agendaRows = rows.filter((r) => r.kind === "agenda");
  const doneCount = agendaRows.filter((r) => r.done).length;

  const sortedRoutines = [...weeklyRoutines].sort(
    (a, b) =>
      WEEKDAY_ORDER.indexOf(a.dayOfWeek) - WEEKDAY_ORDER.indexOf(b.dayOfWeek) ||
      a.timeLabel.localeCompare(b.timeLabel)
  );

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

  const dayButton = (date: Date, compact: boolean) => {
    const iso = todayISO(date);
    const active = iso === selectedIso;
    const isTodayCell = iso === todayIso;
    const hasActivity = activitySet.has(iso);
    const hasRoutine = routineDays.has(weekdayName(date));
    return (
      <button
        key={iso}
        type="button"
        aria-label={`${date.getDate()} ${MONTHS[date.getMonth()]}`}
        aria-pressed={active}
        aria-current={isTodayCell ? "date" : undefined}
        onClick={() => pick(date)}
        className={`flex flex-col items-center justify-center ${compact ? "h-11" : "h-[68px] rounded-2xl"} ${
          !compact && active ? "bg-brand-orange text-white" : ""
        }`}
      >
        {!compact && (
          <span className={`text-[11px] ${active ? "text-white/85" : "text-muted"}`}>
            {WEEKDAY_SHORT[(date.getDay() + 6) % 7]}
          </span>
        )}
        <span
          className={`flex h-9 w-9 items-center justify-center rounded-full text-[14px] tabular-nums ${
            compact && active
              ? "bg-brand-orange font-semibold text-white"
              : active
                ? "font-semibold"
                : isTodayCell
                  ? "font-semibold text-brand-orange"
                  : "font-medium text-ink"
          }`}
        >
          {date.getDate()}
        </span>
        <span
          className={`h-1 w-1 rounded-full ${
            hasActivity
              ? active && !compact
                ? "bg-white"
                : "bg-brand-green"
              : hasRoutine
                ? active && !compact
                  ? "bg-white/70"
                  : "bg-brand-blue"
                : "bg-transparent"
          }`}
        />
      </button>
    );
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

      {/* Kalender: strip pekan, bisa dibuka menjadi sebulan */}
      <FlatCard data-tour="jadwal-calendar" className="p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="pl-1 text-[16px] font-semibold text-ink">
            {MONTHS[headerDate.getMonth()]} {headerDate.getFullYear()}
          </span>
          <div className="flex items-center gap-1.5">
            {!isToday && (
              <button
                type="button"
                onClick={() => pick(today)}
                className="h-9 rounded-full bg-brand-orangeTint px-3 text-[12px] font-semibold text-brand-orangeDark"
              >
                Hari ini
              </button>
            )}
            <button
              type="button"
              aria-label={view === "week" ? "Pekan sebelumnya" : "Bulan sebelumnya"}
              onClick={() => shift(-1)}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-canvas text-ink"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label={view === "week" ? "Pekan berikutnya" : "Bulan berikutnya"}
              onClick={() => shift(1)}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-canvas text-ink"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {view === "week" ? (
          <div className="mt-3 grid grid-cols-7 gap-1">{weekDays.map((d) => dayButton(d, false))}</div>
        ) : (
          <>
            <div className="mt-4 grid grid-cols-7 gap-1 text-center">
              {WEEKDAY_SHORT.map((d) => (
                <span key={d} className="text-[12px] text-muted">
                  {d}
                </span>
              ))}
            </div>
            <div className="mt-1 grid grid-cols-7 gap-y-1">
              {Array.from({ length: leadingBlanks }).map((_, i) => (
                <div key={`blank-${i}`} className="h-11" />
              ))}
              {Array.from({ length: daysInMonth }).map((_, idx) =>
                dayButton(new Date(monthCursor.getFullYear(), monthCursor.getMonth(), idx + 1), true)
              )}
            </div>
          </>
        )}

        <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-3">
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted">
            <Legend color="bg-brand-blue" label="Latihan" />
            <Legend color="bg-brand-green" label="Aktif" />
          </div>
          <button
            type="button"
            aria-label={view === "week" ? "Tampilkan sebulan" : "Tampilkan sepekan"}
            aria-expanded={view === "month"}
            onClick={() => {
              setMonthCursor(new Date(selected.getFullYear(), selected.getMonth(), 1));
              setView(view === "week" ? "month" : "week");
            }}
            className="flex h-9 items-center gap-1.5 rounded-full bg-canvas px-3 text-[12px] font-semibold text-ink"
          >
            <CalendarDays className="h-3.5 w-3.5" aria-hidden />
            {view === "week" ? "Sebulan" : "Sepekan"}
          </button>
        </div>
      </FlatCard>

      {/* Jadwal hari terpilih: isi utama, tampil penuh tanpa scroll di dalam */}
      <section data-tour="jadwal-day" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[18px] font-semibold tracking-tight text-ink">
            {isToday ? "Hari ini" : selectedWeekday}, {selected.getDate()} {MONTHS[selected.getMonth()]}
          </h2>
          {isToday && agendaRows.length > 0 && (
            <span className="shrink-0 rounded-full bg-brand-greenTint px-2.5 py-1 text-[11px] font-semibold text-brand-green">
              {doneCount}/{agendaRows.length} selesai
            </span>
          )}
        </div>
        {rows.length === 0 ? (
          <p className="rounded-[22px] bg-surface px-4 py-4 text-[13px] leading-relaxed text-muted shadow-card">
            {isTodayOrFuture
              ? "Belum ada saran untuk hari ini. Susun rencana agar kelima agen mengisi jadwalmu."
              : "Riwayat hari yang sudah lewat tidak disimpan di jadwal. Lihat tab Progres untuk catatanmu."}
          </p>
        ) : (
          <ol aria-label="Jadwal hari terpilih" className="flex flex-col">
            {rows.map((row, i) => {
              const isNext = row.key === nextKey;
              const last = i === rows.length - 1;
              const card = (
                <>
                  <div className="min-w-0 flex-1">
                    {isNext && (
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-brand-orange">Berikutnya</p>
                    )}
                    <p
                      className={`break-words text-[15px] font-medium leading-snug ${
                        row.done ? "text-muted line-through" : "text-ink"
                      }`}
                    >
                      {row.title}
                    </p>
                    <p className="mt-0.5 text-[12px] text-muted">{row.subtitle}</p>
                  </div>
                  {row.kind === "workout" && row.onPress ? (
                    <span className="flex h-9 shrink-0 items-center gap-1 rounded-full bg-brand-orange px-3 text-[12px] font-semibold text-white">
                      <Play className="h-3.5 w-3.5" aria-hidden />
                      Mulai
                    </span>
                  ) : row.done !== undefined && row.onPress ? (
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-[1.5px] transition-colors ${
                        row.done ? "border-brand-orange bg-brand-orange text-white" : "border-border text-transparent"
                      }`}
                    >
                      <Check className="h-4 w-4" />
                    </span>
                  ) : (
                    <AgentPill agent={row.agent} />
                  )}
                </>
              );
              const cardClass = `mb-2.5 flex w-full items-center gap-3 rounded-[20px] bg-surface px-4 py-3 text-left shadow-card ${
                isNext ? "ring-2 ring-brand-orange/50" : ""
              }`;
              return (
                <li key={row.key} className="flex gap-3">
                  {/* Kolom jam dan garis waktu */}
                  <div className="flex w-11 shrink-0 flex-col items-center pt-3">
                    <span
                      className={`text-[12px] font-semibold tabular-nums ${isNext ? "text-brand-orange" : "text-ink"}`}
                    >
                      {row.time}
                    </span>
                    <span
                      aria-hidden
                      className={`mt-1.5 h-2 w-2 rounded-full ${
                        row.done ? "bg-brand-green" : isNext ? "bg-brand-orange" : "bg-border"
                      }`}
                    />
                    {!last && <span aria-hidden className="mt-1 w-px flex-1 bg-border" />}
                  </div>
                  {row.onPress ? (
                    <button
                      type="button"
                      aria-label={row.actionLabel}
                      onClick={row.onPress}
                      className={`${cardClass} active:bg-canvas`}
                    >
                      {card}
                    </button>
                  ) : (
                    <div className={cardClass}>{card}</div>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {/* Latihan mingguan: kartu digeser ke samping */}
      <section data-tour="jadwal-weekly" className="flex flex-col gap-3">
        <SectionTitle title={`Latihan Mingguan (${weeklyRoutines.length})`} />
        {weeklyRoutines.length === 0 ? (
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
        ) : (
          <div role="region" aria-label="Latihan mingguan" className={CAROUSEL}>
            {sortedRoutines.map((r) => {
              const isTodayRoutine = r.dayOfWeek === todayWeekday;
              return (
                <button
                  key={r.id}
                  type="button"
                  disabled={!onOpenWorkout}
                  onClick={() => onOpenWorkout?.(r)}
                  aria-label={`Mulai latihan ${r.title}, ${r.dayOfWeek} ${r.timeLabel}, ${r.durationMinutes} menit`}
                  className={`flex w-[190px] shrink-0 snap-start flex-col rounded-[22px] bg-surface p-4 text-left shadow-card active:bg-canvas ${
                    isTodayRoutine ? "ring-2 ring-brand-orange/50" : ""
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <IconDot className="h-10 w-10 bg-brand-orangeTint text-brand-orange">
                      <RoutineIcon icon={r.icon} />
                    </IconDot>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        isTodayRoutine ? "bg-brand-orange text-white" : "bg-canvas text-muted"
                      }`}
                    >
                      {isTodayRoutine ? "Hari ini" : r.dayOfWeek}
                    </span>
                  </div>
                  <p className="mt-3 line-clamp-2 min-h-[2.6rem] text-[15px] font-medium leading-snug text-ink">
                    {r.title}
                  </p>
                  <p className="mt-1 text-[12px] text-muted">
                    {r.timeLabel} · {r.durationMinutes} mnt
                  </p>
                  {onOpenWorkout && (
                    <span className="mt-3 flex h-9 items-center justify-center gap-1 rounded-full bg-brand-orange text-[12px] font-semibold text-white">
                      <Play className="h-3.5 w-3.5" aria-hidden />
                      Mulai
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Saran 5 AI: chip kata kunci, ketuk untuk penjelasan */}
      <section data-tour="jadwal-ai" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[18px] font-semibold tracking-tight text-ink">Saran dari 5 AI</h2>
          {aiPlan && (
            <span className="flex items-center gap-1 text-[12px] text-muted">
              <Sparkles className="h-3.5 w-3.5 text-brand-orange" aria-hidden />
              {sourceLabel}
            </span>
          )}
        </div>
        {aiPlan ? (
          <div role="region" aria-label="Saran dari 5 AI" className={CAROUSEL}>
            {AGENT_SUGGESTIONS.map((item) => {
              const meta = AGENT_META[item.agent];
              const keyword = planKeyword(aiPlan, item.field);
              return (
                <button
                  key={item.agent}
                  type="button"
                  onClick={() => setOpenSuggestion(item)}
                  aria-label={`${item.label}: ${keyword || "Belum ada saran"}. Lihat penjelasan`}
                  className="flex w-[160px] shrink-0 snap-start flex-col rounded-[20px] bg-surface px-3.5 py-3 text-left shadow-card active:bg-canvas"
                >
                  <span className={`text-[11px] font-semibold ${meta.textClass}`}>{item.label}</span>
                  <span className="mt-1 line-clamp-2 text-[14px] font-medium leading-snug text-ink">
                    {keyword || "Belum ada saran"}
                  </span>
                </button>
              );
            })}
          </div>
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

      {openSuggestion && aiPlan && (
        <BottomSheet title={AGENT_META[openSuggestion.agent].fullName} onClose={() => setOpenSuggestion(null)}>
          <p className="text-[19px] font-semibold leading-tight text-ink">
            {planKeyword(aiPlan, openSuggestion.field) || "Belum ada saran"}
          </p>
          {SUGGESTION_DETAILS[openSuggestion.field](aiPlan).length > 0 ? (
            <ul className="mt-4 flex flex-col gap-2">
              {SUGGESTION_DETAILS[openSuggestion.field](aiPlan)
                .slice(0, 4)
                .map((line) => (
                  <li key={line} className="flex gap-2.5 rounded-2xl bg-canvas px-4 py-3 text-[14px] leading-snug text-ink">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-green" aria-hidden />
                    {line}
                  </li>
                ))}
            </ul>
          ) : (
            <p className="mt-3 text-[13px] text-muted">Agen ini belum memberi penjelasan rinci.</p>
          )}
        </BottomSheet>
      )}

      {modalOpen && (
        <BottomSheet title="Tambah agenda hari ini" onClose={() => setModalOpen(false)}>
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
        </BottomSheet>
      )}
    </div>
  );
}

function BottomSheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-t-[28px] bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:max-w-sm sm:rounded-[28px]"
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-border sm:hidden" />
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-[17px] font-semibold text-ink">{title}</h3>
          <button
            type="button"
            aria-label="Tutup"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-canvas text-muted hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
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
