import { useState } from "react";
import { BadgeCheck, Flame, History, Scale, TrendingDown, TrendingUp } from "lucide-react";
import { FlatCard, WeightChartSvg } from "../../components/ui";
import type { UserProfile, WeightEntry } from "../../types/habitfit";

export function ProgressTab({
  profile,
  weightHistory,
  latestWeight,
  totalWeightDrop,
  streakDays,
  progressEvalNote,
  onSaveWeight,
}: {
  profile: UserProfile;
  weightHistory: WeightEntry[];
  latestWeight: number;
  totalWeightDrop: number;
  streakDays: number;
  progressEvalNote: string;
  onSaveWeight: (w: number) => void;
}) {
  const [weightInput, setWeightInput] = useState(latestWeight.toFixed(1));
  const [savedNotice, setSavedNotice] = useState(false);

  const startW = weightHistory.length > 0 ? weightHistory[0].weightKg : profile.weightKg;
  const targetW = profile.targetWeightKg;
  const totalGoalDiff = Math.abs(startW - targetW);
  const achieved = Math.min(totalGoalDiff, Math.max(0, startW - latestWeight));
  const goalPct = totalGoalDiff > 0 ? Math.round((achieved / totalGoalDiff) * 100) : 0;

  const handleSave = () => {
    const parsed = Number(weightInput.replace(",", "."));
    if (!Number.isNaN(parsed) && parsed >= 20 && parsed <= 400) {
      onSaveWeight(parsed);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 1500);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <div className="flex items-center justify-between">
          <h1 className="text-[24px] font-bold tracking-tight text-ink">Progres</h1>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-blueTint px-2.5 py-1 text-[11px] font-semibold text-ink">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-orange" />
            Siklus Aktif
          </span>
        </div>
        <p className="text-xs text-muted">Dievaluasi Progress AI setiap 2 minggu.</p>
      </div>

      <FlatCard>
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-blueTint text-brand-blue">
              <TrendingUp className="h-4 w-4" />
            </div>
            <span className="text-sm font-bold text-ink">Tren berat badan</span>
          </div>
          <span className="rounded-full bg-brand-orangeTint px-2.5 py-0.5 text-[11px] font-semibold text-brand-orangeDark">
            {weightHistory.length} catatan
          </span>
        </div>

        <WeightChartSvg entries={weightHistory} targetWeight={targetW} />

        <div className="mt-3.5 flex items-center justify-between gap-2 rounded-[10px] bg-brand-blueTint p-2.5">
          <div className="flex items-center gap-1.5">
            <Scale className="h-4 w-4 text-brand-orangeDark" />
            <span className="text-xs font-semibold text-ink">Berat hari ini</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="flex items-center rounded-lg border border-border bg-surface px-2 py-1">
              <input
                type="text"
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                className="w-12 bg-transparent text-right text-xs font-bold text-ink outline-none"
              />
              <span className="ml-1 text-[10px] text-muted">kg</span>
            </div>
            <button
              type="button"
              onClick={handleSave}
              className="h-8 rounded-lg bg-brand-orange px-3 text-xs font-semibold text-white active:bg-brand-orangeDark"
            >
              {savedNotice ? "Tersimpan" : "Simpan"}
            </button>
          </div>
        </div>
      </FlatCard>

      <div className="grid grid-cols-2 gap-3">
        <FlatCard>
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-muted">Total penurunan</span>
            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-orangeTint text-brand-orangeDark">
              <TrendingDown className="h-3.5 w-3.5" />
            </div>
          </div>
          <p className="mt-2 tabular-nums text-[22px] font-bold text-brand-orangeDark">
            {totalWeightDrop.toFixed(1).replace(".", ",")} kg
          </p>
          <span className="text-[11px] text-muted">sejak awal</span>
        </FlatCard>

        <FlatCard>
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-muted">Konsistensi</span>
            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-blueTint text-brand-blue">
              <Flame className="h-3.5 w-3.5" />
            </div>
          </div>
          <p className="mt-2 tabular-nums text-[22px] font-bold text-brand-blue">
            {streakDays} hari
          </p>
          <span className="text-[11px] text-muted">aktif beruntun</span>
        </FlatCard>
      </div>

      <FlatCard>
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-ink">Menuju target</span>
          <span className="text-xs font-bold text-brand-blue">
            {Math.round(startW)} → {Math.round(targetW)} kg
          </span>
        </div>
        <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-brand-blueTint">
          <div
            className="h-full rounded-full bg-brand-orange transition-all"
            style={{ width: `${goalPct}%` }}
          />
        </div>
        <div className="mt-2 flex items-center justify-between text-[11px]">
          <span className="font-semibold text-brand-orangeDark">
            {goalPct}% tercapai
          </span>
          <span className="text-muted">estimasi awal 20 minggu</span>
        </div>
      </FlatCard>

      <FlatCard className="bg-brand-blueTint">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-brand-blue">
              Progress AI
            </span>
            <span className="text-[11px] font-semibold text-ink">
              Evaluasi Berkala
            </span>
          </div>
          <BadgeCheck className="h-4 w-4 text-brand-blue" />
        </div>
        <p className="mt-2 text-xs leading-relaxed text-ink">{progressEvalNote}</p>
      </FlatCard>

      <FlatCard>
        <div className="mb-2 flex items-center justify-between">
          <span className="text-sm font-bold text-ink">Riwayat</span>
          <span className="text-[11px] font-medium text-brand-blue">Bulan Ini</span>
        </div>
        <div className="divide-y divide-border">
          {[...weightHistory]
            .reverse()
            .slice(0, 4)
            .map((entry, idx) => (
              <div key={idx} className="flex items-center justify-between py-2.5">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-blueTint text-brand-blue">
                    <History className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-ink">
                      {entry.weightKg.toFixed(1).replace(".", ",")} kg
                    </p>
                    <p className="text-xs text-muted">{entry.dateLabel}</p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-brand-orangeDark">
                  {entry.deltaKg >= 0 ? "+" : ""}
                  {entry.deltaKg.toFixed(1).replace(".", ",")} kg
                </span>
              </div>
            ))}
        </div>
      </FlatCard>
    </div>
  );
}
