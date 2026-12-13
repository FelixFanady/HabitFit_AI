import { useState } from "react";
import { Bell, Check, Flame, Sparkles } from "lucide-react";
import { HomeTour } from "../../components/HomeTour";
import { ShibaMascot } from "../../components/ShibaMascot";
import { poseForGoal } from "../../lib/shiba";
import { AgentPill, MedicalDisclaimer, SectionTitle, sameDay } from "../../components/ui";
import { ScrollList } from "../../components/ScrollList";
import { WeekActivityStrip, countActiveDays } from "../../components/WeekActivityStrip";
import { computeBmi } from "../../lib/api";
import { clipText, oneSentence, planKeyword, summarizeAdjustments, todayISO } from "../../lib/health";
import { weekdayName } from "../../lib/schedule";
import type { AgendaItem, AgentDomain, AiPlan, MainTab, UserProfile, WeeklyRoutine } from "../../types/habitfit";

function greeting() {
  const h = new Date().getHours();
  if (h < 11) return "Selamat pagi";
  if (h < 15) return "Selamat siang";
  if (h < 18) return "Selamat sore";
  return "Selamat malam";
}

export function HomeTab({
  profile,
  coordinatorBanner,
  aiPlan,
  goalPercent,
  weeklyRoutines,
  activityDates,
  targetCalories,
  consumedCalories,
  remainingCalories,
  targetProteinG,
  consumedProtein,
  agendas,
  latestWeight,
  streakDays,
  onToggleAgenda,
  onSwitchTab,
  onNotify,
  tourOpen = false,
  onTourFinish = () => undefined,
}: {
  profile: UserProfile;
  coordinatorBanner: string;
  aiPlan: AiPlan | null;
  /** Kemajuan menuju berat target, 0 sampai 100. Menentukan pose Shiba. */
  goalPercent: number;
  weeklyRoutines: WeeklyRoutine[];
  activityDates: string[];
  targetCalories: number;
  consumedCalories: number;
  remainingCalories: number;
  targetProteinG: number;
  consumedProtein: number;
  agendas: AgendaItem[];
  latestWeight: number;
  streakDays: number;
  onToggleAgenda: (id: string) => void;
  onSwitchTab: (tab: MainTab) => void;
  onNotify: () => void;
  /** Tur Beranda bersama Shiba (pengguna baru). */
  tourOpen?: boolean;
  onTourFinish?: () => void;
}) {
  const [selectedDay, setSelectedDay] = useState(new Date());
  const completedCount = agendas.filter((a) => a.isCompleted).length;
  const now = new Date();
  const isToday = sameDay(selectedDay, now);
  const isPast = todayISO(selectedDay) < todayISO(now);
  const selectedWeekday = weekdayName(selectedDay);
  const selectedHadActivity = activityDates.includes(todayISO(selectedDay));
  const weekActive = countActiveDays(activityDates, now);
  const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const agendaTitle = isToday
    ? `Agenda Hari Ini (${completedCount}/${agendas.length})`
    : `${selectedWeekday}, ${selectedDay.getDate()} ${MONTH_SHORT[selectedDay.getMonth()]}`;
  // Hari lain: latihan mingguan Fitness AI + rutinitas dari 5 AI (hanya hari ke depan).
  const dayRows: { key: string; time: string; title: string; subtitle: string; agent: AgentDomain }[] = isPast
    ? []
    : [
        ...weeklyRoutines
          .filter((r) => r.dayOfWeek === selectedWeekday)
          .map((r) => ({
            key: r.id,
            time: r.timeLabel,
            title: r.title,
            subtitle: `${r.durationMinutes} mnt · Latihan mingguan`,
            agent: "fitness" as AgentDomain,
          })),
        ...agendas
          .filter((a) => a.source !== "manual")
          .map((a) => ({ key: a.id, time: a.timeLabel, title: a.title, subtitle: a.subtitle, agent: a.agent })),
      ].sort((a, b) => a.time.localeCompare(b.time));
  const calPct =
    targetCalories > 0 ? Math.min(100, Math.round((consumedCalories / targetCalories) * 100)) : 0;
  const bmi = computeBmi(profile);
  const remainingKg = Math.abs(latestWeight - profile.targetWeightKg)
    .toFixed(1)
    .replace(".", ",");
  const initial = profile.displayName.charAt(0).toUpperCase() || "H";
  // Catatan keamanan dipadatkan menjadi kata kunci, maksimal dua.
  const safetyKeywords: string[] = [];
  if (aiPlan) {
    const keyword = planKeyword(aiPlan, "safety");
    if (keyword) safetyKeywords.push(keyword);
    if (aiPlan.adjustments.length > 0) safetyKeywords.push(summarizeAdjustments(aiPlan.adjustments));
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Sapaan */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[15px] text-ink/80">
            {greeting()}, {profile.displayName}!
          </p>
          <h1 className="mt-0.5 text-[20px] font-semibold tracking-tight text-ink">
            Siap jalani hari sehat?
          </h1>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            aria-label="Notifikasi"
            onClick={onNotify}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-surface text-ink shadow-card"
          >
            <Bell className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="Profil"
            onClick={() => onSwitchTab("profil")}
            className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-brand-orange to-brand-orangeDark text-xl font-semibold text-white ring-4 ring-surface"
          >
            {initial}
          </button>
        </div>
      </div>

      <div data-tour="week">
        <WeekActivityStrip
          selected={selectedDay}
          onSelect={setSelectedDay}
          activityDates={activityDates}
          scheduledWeekdays={weeklyRoutines.map((r) => r.dayOfWeek)}
        />
        <p className="mt-1 text-center text-[12px] font-medium text-ink/70">
          Pekan ini aktif {weekActive} dari 7 hari
        </p>
      </div>

      {/* Kartu sorotan */}
      <div data-tour="summary" className="rounded-[24px] bg-surface p-4 shadow-card">
        <div className="flex items-center gap-3.5">
          <div className="flex h-[58px] w-[58px] shrink-0 items-center justify-center rounded-2xl bg-brand-orange text-white">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/25">
              <Flame className="h-[18px] w-[18px]" />
            </span>
          </div>
          <div className="min-w-0">
            <p className="text-[17px] font-semibold text-ink">
              Asupan {calPct}% dari target
            </p>
            <p className="text-[13px] text-muted">
              Sisa hari ini: {remainingCalories} kkal
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2">
          <Metric value={String(consumedCalories)} unit="KKAL" label="Kalori masuk" />
          <Metric
            value={`${Math.round(consumedProtein)}/${Math.round(targetProteinG)}`}
            unit="G"
            label="Protein"
          />
          <Metric value={String(streakDays)} unit="HARI" label="Runtun aktif" />
        </div>
      </div>

      {/* Target (gaya kartu tantangan) */}
      <section className="flex flex-col gap-3">
        <SectionTitle
          title="Target Kamu"
          actionLabel="Lihat progres"
          onAction={() => onSwitchTab("progres")}
        />
        <button
          type="button"
          onClick={() => onSwitchTab("progres")}
          data-tour="target"
          className="relative h-[180px] w-full overflow-hidden rounded-[24px] bg-gradient-to-br from-ink via-[#1d3358] to-brand-blue p-4 text-left text-white"
        >
          <svg
            aria-hidden
            viewBox="0 0 200 120"
            className="absolute -bottom-2 right-0 h-[150px] w-[220px] opacity-25"
          >
            <path d="M0 110 L60 70 L95 92 L140 40 L200 80 L200 120 L0 120 Z" fill="#F2683C" />
            <path d="M0 120 L80 85 L130 105 L200 95 L200 120 Z" fill="#FFFFFF" fillOpacity="0.5" />
          </svg>
          <ShibaMascot
            pose={poseForGoal(goalPercent)}
            size={150}
            priority
            className="absolute -bottom-1 right-0 drop-shadow-[0_6px_10px_rgba(0,0,0,0.3)]"
          />
          <span className="relative inline-flex rounded-lg bg-brand-orange px-2.5 py-1 text-[12px] font-medium">
            Kurang {remainingKg} kg lagi
          </span>
          <p className="relative mt-3 text-[26px] font-semibold leading-[30px]">
            Menuju
            <br />
            {Math.round(profile.targetWeightKg)} KG
          </p>
          <p className="relative mt-2 line-clamp-2 max-w-[56%] text-[13px] text-white/80">
            Sekarang {latestWeight.toFixed(1).replace(".", ",")} kg · BMI{" "}
            {bmi.value.toFixed(1).replace(".", ",")} ({bmi.category})
          </p>
        </button>
      </section>

      {/* Arahan coordinator */}
      <div data-tour="coordinator" className="flex items-start gap-3 rounded-[24px] bg-surface p-4 shadow-card">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-blueTint text-brand-blue">
          <Sparkles className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-brand-blue">
            {aiPlan?.source === "local" ? "Simulasi lokal" : "Coordinator AI"}
          </p>
          <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-ink">
            {oneSentence(coordinatorBanner, 80)}
          </p>
          {aiPlan?.source === "local" && (
            <p className="mt-1 text-[12px] leading-snug text-brand-orangeDark">Bukan hasil AI.</p>
          )}
          {safetyKeywords.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {safetyKeywords.map((word) => (
                <span
                  key={word}
                  className="rounded-full bg-brand-redTint px-2.5 py-1 text-[11px] font-semibold leading-none text-brand-red"
                >
                  {clipText(word, 26)}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Agenda */}
      <section data-tour="agenda" className="flex flex-col gap-3">
        <SectionTitle
          title={agendaTitle}
          actionLabel="Lihat jadwal"
          onAction={() => onSwitchTab("jadwal")}
        />
        {isToday ? (
          agendas.length === 0 ? (
            <p className="rounded-[22px] bg-surface px-4 py-4 text-[13px] leading-relaxed text-muted shadow-card">
              Belum ada agenda. Susun rencana dari tab Profil, atau tambah agenda manual di tab Jadwal.
            </p>
          ) : (
            <ScrollList count={agendas.length} label="Agenda hari ini">
              {agendas.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onToggleAgenda(item.id)}
                  className="flex h-[70px] w-full shrink-0 snap-start items-center gap-3.5 rounded-[22px] bg-surface px-4 text-left shadow-card"
                >
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[1.5px] transition-colors ${
                      item.isCompleted
                        ? "border-brand-orange bg-brand-orange text-white"
                        : "border-border text-muted"
                    }`}
                  >
                    {item.isCompleted ? (
                      <Check className="h-5 w-5" />
                    ) : (
                      <span className="text-[11px] font-semibold tabular-nums">{item.timeLabel}</span>
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`truncate text-[15px] font-medium ${
                        item.isCompleted ? "text-muted line-through" : "text-ink"
                      }`}
                    >
                      {item.title}
                    </p>
                    <p className="truncate text-[13px] text-muted">
                      {item.timeLabel} · {item.subtitle}
                    </p>
                  </div>
                  <AgentPill agent={item.agent} />
                </button>
              ))}
            </ScrollList>
          )
        ) : dayRows.length > 0 ? (
          <ScrollList count={dayRows.length} label={`Jadwal ${selectedWeekday}`}>
            {dayRows.map((row) => (
              <div
                key={row.key}
                className="flex h-[70px] shrink-0 snap-start items-center gap-3.5 rounded-[22px] bg-surface px-4 shadow-card"
              >
                <span className="w-12 shrink-0 text-[13px] font-semibold tabular-nums text-ink">
                  {row.time}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-medium text-ink">{row.title}</p>
                  <p className="truncate text-[13px] text-muted">{row.subtitle}</p>
                </div>
                <AgentPill agent={row.agent} />
              </div>
            ))}
          </ScrollList>
        ) : (
          <p className="rounded-[22px] bg-surface px-4 py-4 text-[13px] leading-relaxed text-muted shadow-card">
            {isPast
              ? selectedHadActivity
                ? "Ada aktivitas tercatat di hari ini."
                : "Tidak ada catatan di hari ini."
              : "Belum ada jadwal untuk hari ini."}
          </p>
        )}
      </section>

      <MedicalDisclaimer />

      {tourOpen && <HomeTour onFinish={onTourFinish} />}
    </div>
  );
}

function Metric({ value, unit, label }: { value: string; unit: string; label: string }) {
  return (
    <div className="min-w-0">
      <p className="flex items-baseline gap-1">
        <span className="tabular-nums text-[19px] font-semibold text-ink">{value}</span>
        <span className="text-[11px] text-ink/70">{unit}</span>
      </p>
      <p className="truncate text-[12px] text-muted">{label}</p>
    </div>
  );
}
