import { useState } from "react";
import {
  BadgeCheck,
  Beef,
  Flame,
  Footprints,
  History,
  MoreHorizontal,
  Scale,
  Target,
  TrendingDown,
  Zap,
} from "lucide-react";
import {
  DateStrip,
  FlatCard,
  IconDot,
  ProgressRing,
  ScreenHeader,
  SectionTitle,
  StatTile,
  WeightChartSvg,
} from "../../components/ui";
import { computeBmi } from "../../lib/api";
import type { UserProfile, WeightEntry } from "../../types/habitfit";

const fmt = (n: number) => n.toFixed(1).replace(".", ",");

export function ProgressTab({
  profile,
  weightHistory,
  latestWeight,
  totalWeightDrop,
  streakDays,
  progressEvalNote,
  consumedCalories,
  consumedProtein,
  onSaveWeight,
  onBack,
}: {
  profile: UserProfile;
  weightHistory: WeightEntry[];
  latestWeight: number;
  totalWeightDrop: number;
  streakDays: number;
  progressEvalNote: string;
  consumedCalories: number;
  consumedProtein: number;
  onSaveWeight: (w: number) => void;
  onBack: () => void;
}) {
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [weightInput, setWeightInput] = useState(latestWeight.toFixed(1));
  const [savedNotice, setSavedNotice] = useState(false);
  const [showAllHistory, setShowAllHistory] = useState(false);

  const startW = weightHistory.length > 0 ? weightHistory[0].weightKg : profile.weightKg;
  const targetW = profile.targetWeightKg;
  const totalGoalDiff = Math.abs(startW - targetW);
  const achieved = Math.min(totalGoalDiff, Math.max(0, startW - latestWeight));
  const goalPct = totalGoalDiff > 0 ? Math.round((achieved / totalGoalDiff) * 100) : 0;
  const bmi = computeBmi(profile);

  const handleSave = () => {
    const parsed = Number(weightInput.replace(",", "."));
    if (!Number.isNaN(parsed) && parsed >= 20 && parsed <= 400) {
      onSaveWeight(parsed);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 1500);
    }
  };

  const history = [...weightHistory].reverse().slice(0, showAllHistory ? undefined : 4);

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader
        title="Progres"
        onBack={onBack}
        actionLabel="Tampilkan semua riwayat"
        actionIcon={<MoreHorizontal className="h-5 w-5" />}
        onAction={() => setShowAllHistory((v) => !v)}
      />

      <DateStrip selected={selectedDate} onSelect={setSelectedDate} />

      {/* Ringkasan utama */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[17px] text-ink">Berat Saat Ini</p>
          <p className="mt-1 tabular-nums text-[38px] font-semibold leading-none tracking-tight text-ink">
            {fmt(latestWeight)} Kg
          </p>
          <div className="mt-4 flex flex-col gap-2.5 text-[14px] text-ink/80">
            <span className="flex items-center gap-2">
              <Target className="h-[18px] w-[18px] text-brand-blue" />
              Target {Math.round(targetW)} kg
            </span>
            <span className="flex items-center gap-2">
              <Flame className="h-[18px] w-[18px] text-brand-orange" />
              Runtun {streakDays} hari
            </span>
          </div>
        </div>
        <ProgressRing percent={goalPct} label="Tercapai" size={152} />
      </div>

      {/* Tiga chip */}
      <div className="grid grid-cols-[1fr_1.55fr_1fr] gap-2">
        <Chip value={`${Math.round(startW)} Kg`} label="Berat awal" />
        <div className="flex items-center gap-2.5 rounded-[18px] bg-surface px-3 py-3 shadow-card">
          <IconDot className="h-8 w-8 bg-brand-blueTint text-brand-blue">
            <TrendingDown className="h-4 w-4" />
          </IconDot>
          <div className="min-w-0">
            <p className="tabular-nums text-[16px] font-semibold text-ink">
              {fmt(Math.abs(totalWeightDrop))} Kg
            </p>
            <p className="truncate text-[12px] text-muted">Total turun</p>
          </div>
        </div>
        <Chip value={`${Math.round(targetW)} Kg`} label="Target" />
      </div>

      {/* Statistik */}
      <section className="flex flex-col gap-3">
        <SectionTitle
          title="Statistik"
          actionLabel={showAllHistory ? "Ringkas" : "Lihat semua"}
          onAction={() => setShowAllHistory((v) => !v)}
        />
        <div className="grid grid-cols-2 gap-3">
          <StatTile
            label="Kalori"
            value={consumedCalories.toLocaleString("id-ID")}
            unit="kkal"
            icon={<Flame className="h-3.5 w-3.5" />}
            iconClass="bg-brand-orangeTint text-brand-orange"
          />
          <StatTile
            label="Protein"
            value={String(Math.round(consumedProtein))}
            unit="g"
            icon={<Beef className="h-3.5 w-3.5" />}
            iconClass="bg-brand-redTint text-brand-red"
          />
          <StatTile
            label="BMI"
            value={fmt(bmi.value)}
            unit={bmi.category}
            icon={<Scale className="h-3.5 w-3.5" />}
            iconClass="bg-brand-blueTint text-brand-blue"
          />
          <StatTile
            label="Konsistensi"
            value={String(streakDays)}
            unit="hari"
            icon={<Zap className="h-3.5 w-3.5" />}
            iconClass="bg-brand-greenTint text-brand-green"
          />
        </div>
      </section>

      {/* Grafik tren */}
      <FlatCard className="p-5">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[16px] font-semibold text-ink">Tren berat badan</span>
          <span className="text-[13px] text-muted">{weightHistory.length} catatan</span>
        </div>
        {weightHistory.length === 0 && (
          <p className="py-6 text-center text-[13px] text-muted">
            Belum ada catatan berat. Simpan berat hari ini untuk memulai grafik.
          </p>
        )}
        <WeightChartSvg entries={weightHistory} targetWeight={targetW} />

        <div className="mt-4 flex items-center justify-between gap-2 rounded-full bg-canvas p-1.5 pl-4">
          <span className="flex items-center gap-1.5 text-[13px] font-medium text-ink">
            <Footprints className="h-4 w-4 text-brand-orange" />
            Berat hari ini
          </span>
          <div className="flex items-center gap-1.5">
            <div className="flex items-center rounded-full bg-surface px-3 py-1.5">
              <input
                type="text"
                inputMode="decimal"
                aria-label="Berat hari ini (kg)"
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                className="w-12 bg-transparent text-right text-[13px] font-semibold text-ink outline-none"
              />
              <span className="ml-1 text-[11px] text-muted">kg</span>
            </div>
            <button
              type="button"
              onClick={handleSave}
              className="h-9 rounded-full bg-brand-orange px-4 text-[13px] font-semibold text-white active:bg-brand-orangeDark"
            >
              {savedNotice ? "Tersimpan" : "Simpan"}
            </button>
          </div>
        </div>
      </FlatCard>

      {/* Evaluasi Progress AI */}
      <div className="rounded-[24px] bg-ink p-5 text-white">
        <div className="flex items-center justify-between">
          <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold">
            Evaluasi tren · dihitung dari catatanmu
          </span>
          <BadgeCheck className="h-5 w-5 text-brand-orange" />
        </div>
        <p className="mt-3 text-[13px] leading-relaxed text-white/85">{progressEvalNote}</p>
      </div>

      {/* Riwayat */}
      <section className="flex flex-col gap-3">
        <SectionTitle title="Riwayat" />
        <div className="flex flex-col gap-2.5">
          {history.map((entry) => (
            <div
              key={entry.id}
              className="flex items-center gap-3.5 rounded-[22px] bg-surface px-4 py-3.5 shadow-card"
            >
              <IconDot className="h-10 w-10 bg-brand-blueTint text-brand-blue">
                <History className="h-[18px] w-[18px]" />
              </IconDot>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-medium text-ink">{fmt(entry.weightKg)} kg</p>
                <p className="text-[13px] text-muted">{entry.dateLabel}</p>
              </div>
              <div className="text-right">
                <p className="text-[12px] text-muted">Perubahan</p>
                <p
                  className={`text-[15px] font-semibold ${
                    entry.deltaKg <= 0 ? "text-brand-green" : "text-brand-orangeDark"
                  }`}
                >
                  {entry.deltaKg >= 0 ? "+" : ""}
                  {fmt(entry.deltaKg)} kg
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function Chip({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-[18px] bg-surface px-3 py-3 shadow-card">
      <p className="tabular-nums text-[16px] font-semibold text-ink">{value}</p>
      <p className="truncate text-[12px] text-muted">{label}</p>
    </div>
  );
}
