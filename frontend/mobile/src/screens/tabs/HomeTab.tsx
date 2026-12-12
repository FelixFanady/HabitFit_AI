import { BadgeCheck, Check, ChevronRight } from "lucide-react";
import { AgentPill, CalorieRingSvg, FlatCard } from "../../components/ui";
import { computeBmi } from "../../lib/api";
import type { AgendaItem, MainTab, UserProfile } from "../../types/habitfit";

export function HomeTab({
  profile,
  coordinatorBanner,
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
}: {
  profile: UserProfile;
  coordinatorBanner: string;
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
}) {
  const completedCount = agendas.filter((a) => a.isCompleted).length;
  const proteinPct =
    targetProteinG > 0 ? Math.min(100, Math.round((consumedProtein / targetProteinG) * 100)) : 0;
  const bmi = computeBmi(profile);
  const remainingKg = Math.abs(latestWeight - profile.targetWeightKg).toFixed(1);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-xs text-muted">Selamat pagi,</span>
          <h1 className="text-[24px] font-bold tracking-tight text-ink">
            {profile.displayName}
          </h1>
        </div>
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-blueTint text-lg font-semibold text-brand-blue">
          {profile.displayName.charAt(0).toUpperCase() || "H"}
        </div>
      </div>

      <div className="w-full rounded-[14px] bg-brand-blue p-4 text-white">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-brand-blueTint">
            COORDINATOR
          </span>
          <BadgeCheck className="h-[18px] w-[18px] text-brand-blueTint" />
        </div>
        <p className="mt-2 text-sm font-semibold leading-snug">{coordinatorBanner}</p>
      </div>

      <FlatCard>
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-ink">Asupan hari ini</h2>
          <button
            type="button"
            onClick={() => onSwitchTab("nutrisi")}
            className="inline-flex items-center gap-0.5 text-xs font-semibold text-brand-orangeDark hover:underline"
          >
            Catat makanan
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex items-center gap-4">
          <CalorieRingSvg consumed={consumedCalories} target={targetCalories} />
          <div className="min-w-0 flex-1 space-y-2.5">
            <div>
              <div className="mb-1 flex items-baseline justify-between">
                <span className="text-xs font-semibold text-ink">Protein</span>
                <span className="tabular-nums text-xs font-bold text-brand-blue">
                  {Math.round(consumedProtein)} / {Math.round(targetProteinG)} g
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-border">
                <div
                  className="h-full rounded-full bg-brand-blue transition-all"
                  style={{ width: `${proteinPct}%` }}
                />
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-border pt-2 text-[11px]">
              <span className="text-muted">Target {targetCalories} kkal</span>
              <span className="font-semibold text-ink">
                Sisa {remainingCalories} kkal
              </span>
            </div>
          </div>
        </div>
      </FlatCard>

      <FlatCard>
        <div className="flex items-center justify-between pb-2">
          <h2 className="text-sm font-bold text-ink">Agenda hari ini</h2>
          <span className="text-xs font-medium text-muted">
            {completedCount}/{agendas.length} selesai
          </span>
        </div>

        <div className="divide-y divide-border">
          {agendas.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onToggleAgenda(item.id)}
              className="flex w-full items-center justify-between gap-3 py-3 text-left"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border-[1.5px] transition-colors ${
                    item.isCompleted
                      ? "border-brand-blue bg-brand-blue text-white"
                      : "border-border bg-surface"
                  }`}
                >
                  {item.isCompleted && <Check className="h-3.5 w-3.5" />}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs font-bold ${
                        item.isCompleted ? "text-muted" : "text-ink"
                      }`}
                    >
                      {item.timeLabel}
                    </span>
                    <span
                      className={`truncate text-sm font-semibold ${
                        item.isCompleted ? "text-muted line-through" : "text-ink"
                      }`}
                    >
                      {item.title}
                    </span>
                  </div>
                  <p className="truncate text-xs text-muted">{item.subtitle}</p>
                </div>
              </div>
              <AgentPill agent={item.agent} />
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => onSwitchTab("jadwal")}
          className="mt-1 flex w-full items-center justify-center gap-1 border-t border-border pt-3 text-xs font-semibold text-brand-orangeDark hover:underline"
        >
          Lihat jadwal lengkap
          <ChevronRight className="h-4 w-4" />
        </button>
      </FlatCard>

      <div className="grid grid-cols-3 gap-2.5">
        <FlatCard className="p-3">
          <span className="text-[11px] text-muted">Sekarang</span>
          <div className="my-1 flex items-baseline gap-0.5">
            <span className="tabular-nums text-[18px] font-bold text-ink">
              {latestWeight.toFixed(1).replace(".", ",")}
            </span>
            <span className="text-[10px] text-muted">kg</span>
          </div>
          <span className="text-[10px] text-muted">
            BMI {bmi.value.toFixed(1).replace(".", ",")}
          </span>
        </FlatCard>

        <FlatCard className="p-3">
          <span className="text-[11px] text-muted">Target</span>
          <div className="my-1 flex items-baseline gap-0.5">
            <span className="tabular-nums text-[18px] font-bold text-brand-orangeDark">
              {Math.round(profile.targetWeightKg)}
            </span>
            <span className="text-[10px] text-brand-orangeDark">kg</span>
          </div>
          <span className="block truncate text-[10px] text-muted">
            Kurang {remainingKg.replace(".", ",")} kg
          </span>
        </FlatCard>

        <FlatCard className="p-3">
          <span className="text-[11px] text-muted">Runtun</span>
          <div className="my-1 flex items-baseline gap-0.5">
            <span className="tabular-nums text-[18px] font-bold text-brand-blue">
              {streakDays}
            </span>
            <span className="text-[10px] text-brand-blue">hari</span>
          </div>
          <span className="block truncate text-[10px] text-muted">Aktif beruntun</span>
        </FlatCard>
      </div>
    </div>
  );
}
