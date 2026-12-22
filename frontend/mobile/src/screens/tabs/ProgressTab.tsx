import { useEffect, useRef, useState } from "react";
import {
  BadgeCheck,
  Beef,
  Flame,
  Footprints,
  Check,
  History,
  RefreshCw,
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
} from "../../components/ui";
import { ConfirmSheet } from "../../components/ConfirmSheet";
import { ScrollList } from "../../components/ScrollList";
import { WeeklyChart } from "../../components/WeeklyChart";
import { WeightChart } from "../../components/WeightChart";
import { computeBmi } from "../../lib/api";
import { dateLabel, todayISO } from "../../lib/health";
import { buildWeekDays, weekStats } from "../../lib/weekly";
import type { DailyIntake, UserProfile, WeeklyReview, WeightEntry } from "../../types/habitfit";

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
  dailyIntake = {},
  onSaveWeight,
  onBack,
  targetCalories = 0,
  activityDates = [],
  weeklyReview = null,
  weeklyReviewLoading = false,
  onEnsureWeeklyReview,
}: {
  targetCalories?: number;
  activityDates?: string[];
  /** Evaluasi 7 hari terakhir dari Progress AI (atau hitungan lokal). */
  weeklyReview?: WeeklyReview | null;
  weeklyReviewLoading?: boolean;
  /** Buat evaluasi mingguan (sekali sehari). `force` membuat ulang. */
  onEnsureWeeklyReview?: (force?: boolean) => void;
  profile: UserProfile;
  weightHistory: WeightEntry[];
  latestWeight: number;
  totalWeightDrop: number;
  streakDays: number;
  progressEvalNote: string;
  consumedCalories: number;
  consumedProtein: number;
  /** Total kalori dan protein per tanggal (YYYY-MM-DD). */
  dailyIntake?: Record<string, DailyIntake>;
  /** Mengembalikan false bila berat hari ini sudah tercatat (tidak bisa diubah). */
  onSaveWeight: (w: number) => boolean | void;
  onBack: () => void;
}) {
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [weightInput, setWeightInput] = useState(latestWeight.toFixed(1));
  const [weightError, setWeightError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  /** Berat yang menunggu konfirmasi karena berubah lebih dari 5 kg. */
  const [pendingWeight, setPendingWeight] = useState<{ value: number; diff: number } | null>(null);

  const todayIso = todayISO();
  const todayEntry = weightHistory.find((w) => w.isoDate === todayIso);

  // Statistik untuk tanggal yang dipilih di strip tanggal.
  const selectedIso = todayISO(selectedDate);
  const isTodaySelected = selectedIso === todayIso;
  const isFuture = selectedIso > todayIso;
  const intake: DailyIntake | undefined = isTodaySelected
    ? { kcal: consumedCalories, protein: Math.round(consumedProtein) }
    : dailyIntake[selectedIso];
  const selectedWeight = weightHistory.find((w) => w.isoDate === selectedIso);
  const selectedLabel = isTodaySelected ? "Hari ini" : dateLabel(selectedDate);

  const startW = weightHistory.length > 0 ? weightHistory[0].weightKg : profile.weightKg;
  const targetW = profile.targetWeightKg;
  const totalGoalDiff = Math.abs(startW - targetW);
  const achieved = Math.min(totalGoalDiff, Math.max(0, startW - latestWeight));
  const goalPct = totalGoalDiff > 0 ? Math.round((achieved / totalGoalDiff) * 100) : 0;
  const bmi = computeBmi(profile);

  const handleSave = () => {
    const parsed = Number(weightInput.replace(",", "."));
    if (!Number.isFinite(parsed) || parsed < 20 || parsed > 400) {
      setWeightError("Isi berat 20 sampai 400 kg.");
      return;
    }
    // Dibandingkan dengan catatan hari sebelumnya, bukan catatan hari ini yang sedang diperbarui.
    const earlier = weightHistory.filter((w) => w.isoDate !== todayIso);
    const previous = earlier[earlier.length - 1]?.weightKg;
    if (previous !== undefined && Math.abs(parsed - previous) > 5) {
      // Perubahan lebih dari 5 kg sejak catatan terakhir hampir pasti salah ketik, jadi minta konfirmasi.
      setWeightError(null);
      setPendingWeight({ value: Math.round(parsed * 10) / 10, diff: Math.abs(parsed - previous) });
      return;
    }
    commitWeight(Math.round(parsed * 10) / 10);
  };

  const commitWeight = (value: number) => {
    setWeightError(null);
    onSaveWeight(value);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  // Riwayat: 3 baris terlihat, sisanya digulir. Seluruh catatan tetap terlihat di grafik.
  const history = [...weightHistory].reverse();

  // 7 hari terakhir. Asupan hari ini diambil langsung agar selalu terbaru.
  const weekDays = buildWeekDays(
    { ...dailyIntake, [todayIso]: { kcal: consumedCalories, protein: Math.round(consumedProtein) } },
    weightHistory,
    activityDates
  );
  const stats = weekStats(weekDays, targetCalories);

  const ensureRef = useRef(onEnsureWeeklyReview);
  ensureRef.current = onEnsureWeeklyReview;
  useEffect(() => {
    ensureRef.current?.();
  }, []);

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader title="Progres" onBack={onBack} />

      <DateStrip selected={selectedDate} onSelect={setSelectedDate} />

      {/* Ringkasan utama */}
      <div data-tour="progres-summary" className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[17px] text-ink">Berat Saat Ini</p>
          <p className="mt-1 tabular-nums text-[34px] font-semibold leading-none tracking-tight text-ink">
            {fmt(latestWeight)} Kg
          </p>
          <div className="mt-4 flex flex-col gap-2.5 text-[15px] text-ink/80">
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
        <div className="flex items-center gap-2.5 rounded-[24px] bg-surface px-3 py-3 shadow-card">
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

      {/* Statistik tanggal terpilih */}
      <section className="flex flex-col gap-3" aria-live="polite">
        <SectionTitle title={`Statistik · ${selectedLabel}`} />
        <div className="grid grid-cols-2 gap-3">
          <StatTile
            label="Kalori"
            value={intake ? intake.kcal.toLocaleString("id-ID") : "-"}
            unit="kkal"
            icon={<Flame className="h-3.5 w-3.5" />}
            iconClass="bg-brand-orangeTint text-brand-orange"
          />
          <StatTile
            label="Protein"
            value={intake ? String(intake.protein) : "-"}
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
        {(isFuture || !intake || selectedWeight) && (
          <p className="rounded-[24px] bg-surface px-4 py-3 text-[13px] text-muted shadow-card">
            {isFuture
              ? "Tanggal ini belum terjadi."
              : [
                  !intake && "Tidak ada catatan makan di tanggal ini.",
                  selectedWeight && `Berat tercatat: ${fmt(selectedWeight.weightKg)} kg.`,
                ]
                  .filter(Boolean)
                  .join(" ")}
          </p>
        )}
      </section>

      {/* Ringkasan 7 hari terakhir */}
      <section aria-label="7 hari terakhir" className="flex flex-col gap-3">
        <SectionTitle title="7 Hari Terakhir" />
        <FlatCard className="p-5">
          <div className="grid grid-cols-3 gap-2">
            <WeekStat value={stats.avgKcal !== null ? stats.avgKcal.toLocaleString("id-ID") : "-"} unit="kkal" label="Rata-rata" />
            <WeekStat value={stats.avgProtein !== null ? String(stats.avgProtein) : "-"} unit="g" label="Protein" />
            <WeekStat value={`${stats.activeDays}/7`} unit="hari" label="Aktif" />
          </div>
          <div className="mt-5">
            <WeeklyChart
              days={weekDays}
              targetKcal={targetCalories}
              selectedIso={selectedIso}
              onSelect={(iso) => {
                const [y, m, d] = iso.split("-").map(Number);
                setSelectedDate(new Date(y, m - 1, d));
              }}
            />
          </div>
        </FlatCard>

        {/* Evaluasi mingguan */}
        <div className="rounded-[24px] bg-gradient-to-br from-brand-blue to-[#1d3358] p-5 text-white" aria-busy={weeklyReviewLoading}>
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold">
              Evaluasi mingguan · {weeklyReview?.source === "ai" ? "Progress AI" : "dihitung dari catatanmu"}
            </span>
            {onEnsureWeeklyReview && (
              <button
                type="button"
                aria-label="Perbarui evaluasi mingguan"
                disabled={weeklyReviewLoading}
                onClick={() => onEnsureWeeklyReview(true)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 active:bg-white/25 disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${weeklyReviewLoading ? "animate-spin" : ""}`} />
              </button>
            )}
          </div>
          {weeklyReviewLoading ? (
            // Skeleton: kerangka ringkasan, chip sorotan, dan kotak fokus di posisi aslinya, juga saat dimuat ulang.
            <div role="status" aria-label="Progress AI sedang menilai minggumu" className="mt-3 animate-pulse motion-reduce:animate-none">
              <div aria-hidden>
                <div className="h-4 w-full rounded-full bg-white/15" />
                <div className="mt-2 h-4 w-4/5 rounded-full bg-white/15" />
                <div className="mt-3 flex gap-1.5">
                  <div className="h-6 w-20 rounded-full bg-white/15" />
                  <div className="h-6 w-24 rounded-full bg-white/15" />
                  <div className="h-6 w-16 rounded-full bg-white/15" />
                </div>
                <div className="mt-3 h-14 w-full rounded-2xl bg-white/10" />
              </div>
            </div>
          ) : weeklyReview ? (
            <>
              <p className="mt-3 text-[15px] font-medium leading-snug">{weeklyReview.summary}</p>
              {weeklyReview.highlights.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {weeklyReview.highlights.map((item) => (
                    <span key={item} className="rounded-full bg-white/15 px-2.5 py-1 text-[12px] font-semibold">
                      {item}
                    </span>
                  ))}
                </div>
              )}
              {weeklyReview.focus && (
                <p className="mt-3 rounded-2xl bg-white/10 px-3 py-2.5 text-[13px] leading-snug">
                  <span className="font-semibold text-brand-orange">Fokus minggu depan: </span>
                  {weeklyReview.focus}
                </p>
              )}
            </>
          ) : (
            <p className="mt-3 text-[13px] text-white/80">Catat makan dan berat untuk melihat evaluasi mingguan.</p>
          )}
        </div>
      </section>

      {/* Grafik tren */}
      <FlatCard data-tour="progres-chart" className="p-5">
        <div className="mb-3">
          <h2 className="text-[17px] font-semibold tracking-tight text-ink">Tren berat badan</h2>
        </div>
        {weightHistory.length === 0 && (
          <p className="py-6 text-center text-[13px] text-muted">
            Belum ada catatan berat. Simpan berat hari ini untuk memulai grafik.
          </p>
        )}
        <WeightChart entries={weightHistory} targetWeight={targetW} />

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
                aria-invalid={weightError ? true : undefined}
                value={weightInput}
                onChange={(e) => {
                  const next = e.target.value;
                  if (/^\d{0,3}([.,]\d?)?$/.test(next)) {
                    setWeightInput(next);
                    setWeightError(null);
                  }
                }}
                className="w-14 bg-transparent text-right text-[13px] font-semibold text-ink outline-none"
              />
              <span className="ml-1 text-[11px] text-muted">kg</span>
            </div>
            <button
              type="button"
              onClick={handleSave}
              className={`flex h-9 items-center gap-1 rounded-full px-4 text-[13px] font-semibold text-white ${
                savedNotice ? "bg-brand-green" : "bg-brand-orange active:bg-brand-orangeDark"
              }`}
            >
              {savedNotice ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden />
                  Tersimpan
                </>
              ) : todayEntry ? (
                "Perbarui"
              ) : (
                "Simpan"
              )}
            </button>
          </div>
        </div>
        {weightError ? (
          <p role="alert" className="mt-2 px-2 text-[12px] font-medium text-brand-red">
            {weightError}
          </p>
        ) : (
          <p className="mt-2 px-2 text-[12px] text-muted">
            {todayEntry
              ? `Tercatat ${fmt(todayEntry.weightKg)} kg hari ini. Bisa diperbarui kapan saja.`
              : "Belum ada catatan berat hari ini."}
          </p>
        )}
      </FlatCard>

      {/* Evaluasi Progress AI */}
      <div data-tour="progres-eval" className="rounded-[24px] bg-ink p-5 text-white">
        <div className="flex items-center justify-between">
          <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold">
            Evaluasi tren · dihitung dari catatanmu
          </span>
          <BadgeCheck className="h-5 w-5 text-brand-orange" />
        </div>
        <p className="mt-3 text-[13px] leading-relaxed text-white/85">{progressEvalNote}</p>
      </div>

      {/* Riwayat */}
      <section data-tour="progres-history" className="flex flex-col gap-3">
        <SectionTitle title={`Riwayat (${history.length})`} />
        {history.length === 0 && (
          <p className="rounded-[24px] bg-surface px-4 py-4 text-[13px] text-muted shadow-card">
            Belum ada catatan berat.
          </p>
        )}
        <ScrollList count={history.length} label="Riwayat berat">
          {history.map((entry) => (
            <div
              key={entry.id}
              className="flex h-[70px] shrink-0 snap-start items-center gap-3.5 rounded-[24px] bg-surface px-4 shadow-card"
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
        </ScrollList>
      </section>

      {pendingWeight && (
        <ConfirmSheet
          title="Simpan berat ini?"
          message={`Berat berubah ${fmt(pendingWeight.diff)} kg dari catatan terakhir. Pastikan tidak salah ketik.`}
          confirmLabel={`Simpan ${fmt(pendingWeight.value)} kg`}
          cancelLabel="Periksa lagi"
          onConfirm={() => {
            const value = pendingWeight.value;
            setPendingWeight(null);
            commitWeight(value);
          }}
          onCancel={() => setPendingWeight(null)}
        />
      )}
    </div>
  );
}

function WeekStat({ value, unit, label }: { value: string; unit: string; label: string }) {
  return (
    <div className="min-w-0 rounded-2xl bg-canvas px-3 py-2.5">
      <p className="flex items-baseline gap-1">
        <span className="tabular-nums text-[17px] font-semibold text-ink">{value}</span>
        <span className="text-[11px] text-muted">{unit}</span>
      </p>
      <p className="truncate text-[11px] text-muted">{label}</p>
    </div>
  );
}

function Chip({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-[24px] bg-surface px-3 py-3 shadow-card">
      <p className="tabular-nums text-[16px] font-semibold text-ink">{value}</p>
      <p className="truncate text-[12px] text-muted">{label}</p>
    </div>
  );
}
