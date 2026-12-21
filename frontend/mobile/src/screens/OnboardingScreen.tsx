import React, { useEffect, useState } from "react";
import { NumberField } from "../components/NumberField";
import { ShibaMascot } from "../components/ShibaMascot";
import { WheelTimePicker } from "../components/WheelTimePicker";
import {
  ArrowForwardIcon,
  Check,
  ChevronLeft,
  Clock,
  Dumbbell,
  Flame,
  Heart,
  Info,
  Leaf,
  Minus,
  Moon,
  Plus,
  Scale,
  ShieldCheck,
  Sun,
  Sunrise,
  Sunset,
  TrendingDown,
  Utensils,
} from "./onboardingIcons";
import { BrandHeader, OnboardingHeader, OnboardingProgress } from "../components/ui";
import { computeBmi } from "../lib/api";
import { estimateTargetCalories, estimateTargetProtein } from "../lib/health";
import { personalTimes } from "../lib/schedule";
import type { UserProfile } from "../types/habitfit";

const ALLERGY_OPTIONS = ["Tidak ada", "Kacang", "Seafood", "Susu", "Telur", "Gluten"];
const CONDITION_OPTIONS = ["Tidak ada", "Maag", "Hipertensi", "Diabetes"];
const MAX_CUSTOM_ENTRIES = 12;
const MAX_ENTRY_LENGTH = 40;
const STEP_LABELS = ["25% Selesai", "50% Selesai", "75% Selesai", "Langkah Terakhir"];

export function OnboardingScreen({
  profile,
  onChangeProfile,
  onComplete,
}: {
  profile: UserProfile;
  onChangeProfile: React.Dispatch<React.SetStateAction<UserProfile>>;
  onComplete: () => void;
}) {
  const heightM = profile.heightCm / 100;
  const fmtKg = (n: number) => n.toFixed(1).replace(".", ",");
  const healthyRange = `${fmtKg(18.5 * heightM * heightM)}–${fmtKg(24.9 * heightM * heightM)} kg`;
  const [step, setStep] = useState(1);
  // Arah perpindahan langkah: maju masuk dari kanan, mundur masuk dari kiri.
  const [direction, setDirection] = useState<"forward" | "back">("forward");
  const stepAnim = direction === "forward" ? "step-in-forward" : "step-in-back";

  // Setiap langkah dibuka dari atas, bukan dari posisi scroll langkah sebelumnya.
  useEffect(() => {
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [step]);
  const bmi = computeBmi(profile);
  const bmr = Math.round(
    profile.sex === "male"
      ? 10 * profile.weightKg + 6.25 * profile.heightCm - 5 * profile.age + 5
      : 10 * profile.weightKg + 6.25 * profile.heightCm - 5 * profile.age - 161
  );
  const bmiTone =
    bmi.category === "Normal"
      ? { pill: "bg-brand-greenTint text-brand-green", dot: "bg-brand-green" }
      : bmi.category === "Kurang"
        ? { pill: "bg-brand-blueTint text-brand-blue", dot: "bg-brand-blue" }
        : bmi.category === "Kelebihan"
          ? { pill: "bg-brand-orangeTint text-brand-orangeDark", dot: "bg-brand-orange" }
          : { pill: "bg-brand-redTint text-brand-red", dot: "bg-brand-red" };
  const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
  const bmiMarkerPct =
    bmi.value < 18.5
      ? clamp01((bmi.value - 12) / 6.5) * 25
      : bmi.value < 25
        ? 25 + ((bmi.value - 18.5) / 6.5) * 25
        : bmi.value < 30
          ? 50 + ((bmi.value - 25) / 5) * 25
          : 75 + clamp01((bmi.value - 30) / 10) * 25;
  const times = personalTimes(profile);
  const estCalories = estimateTargetCalories(profile);
  const estProtein = estimateTargetProtein(profile);

  const toggleMulti = (field: "foodAllergies" | "medicalHistory", value: string) => {
    onChangeProfile((prev) => {
      if (value === "Tidak ada") {
        return { ...prev, [field]: [] };
      }
      const current = prev[field];
      const next = current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value];
      return { ...prev, [field]: next };
    });
  };

  // Isian "Lainnya": diketik bebas, dipisah koma. Pilihan chip bawaan dipertahankan.
  const setCustom = (
    field: "foodAllergies" | "medicalHistory",
    options: string[],
    values: string[]
  ) => {
    onChangeProfile((prev) => {
      const fromChips = prev[field].filter((item) => options.includes(item));
      return { ...prev, [field]: [...fromChips, ...values] };
    });
  };

  return (
    <div className="mx-auto screen-pad flex min-h-dvh w-full max-w-md flex-col overflow-x-clip pb-0">
      <div className="mb-4 flex items-center justify-between">
        <BrandHeader />
        <span className="inline-flex items-center gap-1 rounded-full bg-brand-blueTint px-2.5 py-1 text-[11px] font-semibold text-muted">
          <ShieldCheck className="h-3.5 w-3.5 text-brand-green" />
          Klinis & Aman
        </span>
      </div>

      {/* Bar langkah di luar isi langkah, jadi ikut diam saat isi langkah bergeser. */}
      <OnboardingProgress step={step} rightLabel={STEP_LABELS[step - 1]} />

      {step === 1 && (
        <div className={`flex flex-1 flex-col gap-4 ${stepAnim}`}>
          <OnboardingHeader
            title="Profil dasar"
            subtitle="Dipakai untuk menghitung kebutuhan energi harianmu."
          />

          <div>
            <label className="text-sm font-semibold text-ink">Jenis kelamin</label>
            <div className="mt-2 grid grid-cols-2 gap-2.5">
              {(
                [
                  { id: "male", label: "Laki-laki", badge: "♂" },
                  { id: "female", label: "Perempuan", badge: "♀" },
                ] as const
              ).map((g) => {
                const selected = profile.sex === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onChangeProfile((p) => ({ ...p, sex: g.id }))}
                    className={`flex h-12 items-center justify-between rounded-2xl border px-3.5 text-sm font-semibold transition-all ${
                      selected
                        ? "border-brand-orange bg-brand-orange text-white shadow-card"
                        : "border-transparent bg-surface text-ink shadow-card"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span
                        aria-hidden
                        className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                          selected
                            ? "bg-white/20 text-white"
                            : "bg-brand-orangeTint text-brand-orangeDark"
                        }`}
                      >
                        {g.badge}
                      </span>
                      {g.label}
                    </span>
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full ${
                        selected ? "bg-white text-brand-orange" : "border border-border bg-canvas"
                      }`}
                    >
                      {selected && <Check className="h-3 w-3" strokeWidth={3} />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <MetricBox
              label="USIA"
              unit="th"
              value={profile.age}
              min={13}
              max={120}
              onChange={(val) => onChangeProfile((p) => ({ ...p, age: val }))}
            />
            <MetricBox
              label="TINGGI"
              unit="cm"
              value={profile.heightCm}
              min={80}
              max={250}
              onChange={(val) => onChangeProfile((p) => ({ ...p, heightCm: val }))}
            />
            <MetricBox
              label="BERAT"
              unit="kg"
              value={profile.weightKg}
              min={20}
              max={400}
              decimal
              onChange={(val) => onChangeProfile((p) => ({ ...p, weightKg: val }))}
            />
          </div>

          {/* Analisis Awal Tubuh: BMI visual + Berat Ideal + Energi Basal */}
          <div className="w-full rounded-[24px] bg-surface p-4 shadow-card">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-muted">
                  <Scale className="h-3.5 w-3.5 text-brand-blue" aria-hidden />
                  <span>Indeks Massa Tubuh Awal</span>
                </div>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="tabular-nums text-[28px] font-bold leading-none text-ink">
                    {bmi.value.toFixed(1).replace(".", ",")}
                  </span>
                  <span className="text-xs font-medium text-muted">kg/m²</span>
                </div>
              </div>
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ${bmiTone.pill}`}>
                {bmi.category}
              </span>
            </div>

            {/* Spektrum BMI 4 zona */}
            <div className="mt-3.5">
              <div className="relative h-2.5 w-full">
                <div className="grid h-full w-full grid-cols-4 gap-1 overflow-hidden rounded-full">
                  <div className="bg-brand-blue/75" />
                  <div className="bg-brand-green/80" />
                  <div className="bg-brand-orange/85" />
                  <div className="bg-brand-red/80" />
                </div>
                <span
                  aria-hidden
                  className={`absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-md transition-[left] duration-300 ${bmiTone.dot}`}
                  style={{ left: `${Math.max(4, Math.min(96, bmiMarkerPct))}%` }}
                />
              </div>
              <div className="mt-1.5 grid grid-cols-4 text-center text-[10px] font-medium text-muted">
                <span>Kurang</span>
                <span>Normal</span>
                <span>Lebih</span>
                <span>Obesitas</span>
              </div>
            </div>

            <div className="mt-3.5 grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl bg-canvas p-3">
                <p className="text-[11px] font-medium text-muted">Berat sehat</p>
                <p className="mt-0.5 tabular-nums text-[13px] font-semibold text-ink">
                  {healthyRange}
                </p>
                <p className="mt-0.5 text-[10px] text-muted">BMI 18,5–24,9</p>
              </div>
              <div className="rounded-2xl bg-canvas p-3">
                <div className="flex items-center gap-1 text-[11px] font-medium text-muted">
                  <Flame className="h-3 w-3 text-brand-orange" aria-hidden />
                  <span>Energi basal</span>
                </div>
                <p className="mt-0.5 tabular-nums text-[13px] font-semibold text-ink">
                  {bmr.toLocaleString("id-ID")} kkal/hr
                </p>
                <p className="mt-0.5 text-[10px] text-muted">Saat istirahat</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className={`flex flex-1 flex-col gap-4 ${stepAnim}`}>
          <OnboardingHeader
            title="Kondisi kesehatan"
            subtitle="Pilih semua yang sesuai. Lewati jika tidak ada."
          />

          <ChipGroup
            title="Alergi makanan"
            subtitle="Bahan yang otomatis disaring dari menu"
            icon={<Utensils className="h-4 w-4 text-brand-orange" />}
            iconBg="bg-brand-orangeTint"
            options={ALLERGY_OPTIONS}
            selected={profile.foodAllergies}
            onToggle={(val) => toggleMulti("foodAllergies", val)}
            onCustomChange={(values) => setCustom("foodAllergies", ALLERGY_OPTIONS, values)}
            placeholder="Contoh: Wijen, Kiwi"
          />

          <ChipGroup
            title="Riwayat kondisi"
            subtitle="Menyesuaikan intensitas & pola makan"
            icon={<ShieldCheck className="h-4 w-4 text-brand-red" />}
            iconBg="bg-brand-redTint"
            options={CONDITION_OPTIONS}
            selected={profile.medicalHistory}
            onToggle={(val) => toggleMulti("medicalHistory", val)}
            onCustomChange={(values) => setCustom("medicalHistory", CONDITION_OPTIONS, values)}
            placeholder="Contoh: Asam urat, Kolesterol"
          />

          <div className="relative w-full overflow-hidden rounded-[24px] bg-brand-blueTint p-4 shadow-card ring-1 ring-brand-blue/10">
            <ShibaMascot
              pose="thoughtful_protection"
              size={92}
              className="pointer-events-none absolute -bottom-2 right-1 drop-shadow-[0_4px_8px_rgba(22,32,46,0.14)]"
            />
            <div className="pr-24">
              <div className="flex flex-wrap items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface text-brand-blue shadow-sm">
                  <ShieldCheck className="h-4 w-4" />
                </span>
                <span className="text-[11px] font-bold uppercase tracking-wider text-brand-blue">
                  Medical AI Agent
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    profile.foodAllergies.length + profile.medicalHistory.length > 0
                      ? "bg-brand-orangeTint text-brand-orangeDark"
                      : "bg-brand-greenTint text-brand-green"
                  }`}
                >
                  {profile.foodAllergies.length + profile.medicalHistory.length > 0
                    ? "Filter Aktif"
                    : "Standar Aman"}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-ink">
                {profile.foodAllergies.length + profile.medicalHistory.length === 0
                  ? "Medical AI memakai data ini untuk menyaring menu dan latihan yang tidak aman untukmu."
                  : "Medical AI akan otomatis menghindari bahan alergi dan menyesuaikan pola makan serta latihan untuk kondisimu."}
              </p>
              {(profile.foodAllergies.length > 0 || profile.medicalHistory.length > 0) && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {profile.foodAllergies.map((item) => (
                    <span
                      key={`a-${item}`}
                      className="rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-brand-orangeDark shadow-sm"
                    >
                      Bebas {item.toLowerCase()}
                    </span>
                  ))}
                  {profile.medicalHistory.map((item) => (
                    <span
                      key={`m-${item}`}
                      className="rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-brand-red shadow-sm"
                    >
                      Pantau {item.toLowerCase()}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className={`flex flex-1 flex-col gap-4 ${stepAnim}`}>
          <OnboardingHeader
            title="Pola makan dan rutinitas"
            subtitle="Menyelaraskan jadwal makan dan olahraga dengan kesibukanmu."
          />

          <div>
            <label className="text-sm font-semibold text-ink">Pola makan</label>
            <div className="mt-2 grid grid-cols-2 gap-2.5">
              {(
                [
                  {
                    id: "Bebas",
                    desc: "Semua menu sehat",
                    icon: <Utensils className="h-4 w-4" />,
                    tint: "bg-brand-orangeTint text-brand-orange",
                  },
                  {
                    id: "Vegetarian",
                    desc: "Berbasis nabati",
                    icon: <Leaf className="h-4 w-4" />,
                    tint: "bg-brand-greenTint text-brand-green",
                  },
                ] as const
              ).map((diet) => {
                const selected = profile.dietPreference === diet.id;
                return (
                  <button
                    key={diet.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      onChangeProfile((p) => ({ ...p, dietPreference: diet.id }))
                    }
                    className={`flex items-center gap-2.5 rounded-[20px] border bg-surface p-3 text-left shadow-card transition-all ${
                      selected
                        ? "border-brand-orange ring-1 ring-brand-orange"
                        : "border-transparent"
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        selected ? "bg-brand-orange text-white" : diet.tint
                      }`}
                    >
                      {diet.icon}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-ink">{diet.id}</p>
                      <p className="truncate text-[11px] text-muted">{diet.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="text-sm font-semibold text-ink">Tingkat aktivitas</label>
            <div className="mt-2 flex flex-col gap-2">
              {(
                [
                  {
                    id: "Rendah",
                    desc: "Banyak duduk, jarang olahraga",
                    bars: 1,
                    sessions: "2x/mgg",
                  },
                  {
                    id: "Sedang",
                    desc: "Aktif ringan 1–3 kali seminggu",
                    bars: 2,
                    sessions: "3x/mgg",
                  },
                  {
                    id: "Tinggi",
                    desc: "Olahraga atau kerja fisik hampir setiap hari",
                    bars: 3,
                    sessions: "4x/mgg",
                  },
                ] as const
              ).map((act) => {
                const selected = profile.activityLevel === act.id;
                return (
                  <button
                    key={act.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      onChangeProfile((p) => ({ ...p, activityLevel: act.id }))
                    }
                    className={`flex items-center justify-between gap-3 rounded-[22px] border bg-surface p-3.5 text-left shadow-card transition-all ${
                      selected
                        ? "border-brand-orange ring-1 ring-brand-orange"
                        : "border-transparent"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        aria-hidden
                        className={`flex h-10 w-10 shrink-0 items-end justify-center gap-1 rounded-2xl p-2.5 ${
                          selected ? "bg-brand-orangeTint" : "bg-canvas"
                        }`}
                      >
                        {[1, 2, 3].map((level) => (
                          <span
                            key={level}
                            className={`w-1.5 rounded-full transition-colors ${
                              level === 1 ? "h-2" : level === 2 ? "h-3.5" : "h-5"
                            } ${
                              level <= act.bars
                                ? selected
                                  ? "bg-brand-orange"
                                  : "bg-brand-blue/70"
                                : "bg-border"
                            }`}
                          />
                        ))}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-ink">{act.id}</p>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              selected
                                ? "bg-brand-orangeTint text-brand-orangeDark"
                                : "bg-canvas text-muted"
                            }`}
                          >
                            {act.sessions}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-muted">{act.desc}</p>
                      </div>
                    </div>
                    <div
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                        selected
                          ? "border-brand-orange bg-brand-orange"
                          : "border-border bg-surface"
                      }`}
                    >
                      {selected && <div className="h-2 w-2 rounded-full bg-white" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3">
            <div>
              <label htmlFor="wake-time" className="text-sm font-semibold text-ink">
                Jam bangun
              </label>
              <WheelTimePicker
                id="wake-time"
                title="Jam bangun"
                value={profile.wakeTime}
                onChange={(value) => onChangeProfile((p) => ({ ...p, wakeTime: value }))}
              />
            </div>

            <div>
              <label className="text-sm font-semibold text-ink">
                Waktu paling sibuk
              </label>
              <div className="mt-1.5 grid grid-cols-4 gap-2">
                {(
                  [
                    { id: "Pagi", icon: <Sunrise className="h-4 w-4" /> },
                    { id: "Siang", icon: <Sun className="h-4 w-4" /> },
                    { id: "Sore", icon: <Sunset className="h-4 w-4" /> },
                    { id: "Malam", icon: <Moon className="h-4 w-4" /> },
                  ] as const
                ).map((slot) => {
                  const selected = profile.busiestTime === slot.id;
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        onChangeProfile((p) => ({ ...p, busiestTime: slot.id }))
                      }
                      className={`flex flex-col items-center justify-center gap-1 rounded-2xl border py-2.5 text-xs font-semibold shadow-card transition-all ${
                        selected
                          ? "border-brand-orange bg-brand-orange text-white"
                          : "border-transparent bg-surface text-ink/80"
                      }`}
                    >
                      {slot.icon}
                      <span>{slot.id}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Pratinjau ritme harian berdasarkan jam bangun & waktu sibuk */}
          <div className="rounded-[24px] bg-brand-blueTint p-4 shadow-card ring-1 ring-brand-blue/10">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-brand-blue">
                <Clock className="h-4 w-4" aria-hidden />
                <span>Pratinjau ritme harianmu</span>
              </div>
              <span className="rounded-full bg-surface px-2.5 py-0.5 text-[10px] font-semibold text-brand-blue">
                8 jam tidur
              </span>
            </div>
            <div className="mt-2.5 grid grid-cols-4 gap-1.5">
              <div className="rounded-2xl bg-surface px-2 py-2 text-center">
                <p className="text-[10px] font-medium text-muted">Sarapan</p>
                <p className="mt-0.5 tabular-nums text-[13px] font-semibold text-ink">
                  {times.breakfast}
                </p>
              </div>
              <div className="rounded-2xl bg-surface px-2 py-2 text-center">
                <p className="text-[10px] font-medium text-muted">Siang</p>
                <p className="mt-0.5 tabular-nums text-[13px] font-semibold text-ink">
                  {times.lunch}
                </p>
              </div>
              <div className="rounded-2xl bg-surface px-2 py-2 text-center">
                <p className="text-[10px] font-medium text-muted">Latihan</p>
                <p className="mt-0.5 tabular-nums text-[13px] font-semibold text-brand-orangeDark">
                  {times.workout}
                </p>
              </div>
              <div className="rounded-2xl bg-surface px-2 py-2 text-center">
                <p className="text-[10px] font-medium text-muted">Tidur</p>
                <p className="mt-0.5 tabular-nums text-[13px] font-semibold text-ink">
                  {times.bedtime}
                </p>
              </div>
            </div>
            <p className="mt-2.5 text-[11px] leading-snug text-ink/75">
              Waktu tersibukmu{" "}
              <span className="font-semibold text-ink">
                {profile.busiestTime.toLowerCase()}
              </span>
              , jadi sesi latihan disarankan pukul{" "}
              <span className="font-semibold text-brand-orangeDark">{times.workout}</span>.
            </p>
          </div>
        </div>
      )}

      {step === 4 && (
        <div className={`flex flex-1 flex-col gap-4 ${stepAnim}`}>
          <OnboardingHeader
            title="Tujuan hidup sehat"
            subtitle="Pilih fokus utamamu. Rencana bisa diubah kapan saja."
          />

          <div className="flex flex-col gap-2.5">
            {(
              [
                {
                  id: "Turunkan berat badan",
                  desc: "Defisit kalori bertahap dan aman",
                  icon: <TrendingDown className="h-5 w-5 text-brand-orange" />,
                  bg: "bg-brand-orangeTint",
                },
                {
                  id: "Bentuk otot",
                  desc: "Latihan beban dengan protein cukup",
                  icon: <Dumbbell className="h-5 w-5 text-brand-blue" />,
                  bg: "bg-brand-blueTint",
                },
                {
                  id: "Tetap bugar",
                  desc: "Jaga berat dan kebiasaan sehat",
                  icon: <Heart className="h-5 w-5 text-brand-green" />,
                  bg: "bg-brand-greenTint",
                },
              ] as const
            ).map((g) => {
              const selected = profile.goal === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => onChangeProfile((p) => ({ ...p, goal: g.id }))}
                  className={`flex items-center justify-between rounded-[24px] border bg-surface shadow-card p-3.5 text-left ${
                    selected ? "border-brand-orange ring-1 ring-brand-orange" : "border-transparent"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${g.bg}`}
                    >
                      {g.icon}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-ink">{g.id}</p>
                      <p className="text-xs text-muted">{g.desc}</p>
                    </div>
                  </div>
                  <div
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                      selected
                        ? "border-brand-orange bg-brand-orange"
                        : "border-border bg-surface"
                    }`}
                  >
                    {selected && <div className="h-2 w-2 rounded-full bg-white" />}
                  </div>
                </button>
              );
            })}
          </div>

          <div>
            <label htmlFor="target-weight" className="text-sm font-semibold text-ink">
              Target berat badan
            </label>
            <div className="relative mt-1.5">
              <NumberField
                id="target-weight"
                value={profile.targetWeightKg}
                min={20}
                max={400}
                decimal
                onCommit={(val) => onChangeProfile((p) => ({ ...p, targetWeightKg: val }))}
                className="h-12 w-full rounded-2xl border border-transparent bg-surface shadow-card pl-4 pr-12 text-base font-semibold text-ink outline-none focus:border-brand-orange"
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted">
                kg
              </span>
            </div>
            <div className="mt-2 flex items-start gap-2 rounded-lg bg-brand-blueTint p-2.5">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-blue" />
              <p className="text-xs text-muted">
                Berat sehat untuk tinggimu:{" "}
                <span className="font-semibold text-ink">{healthyRange}</span>. Berat sekarang{" "}
                <span className="font-semibold text-ink">{profile.weightKg} kg</span>.
              </p>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-ink via-[#1d3358] to-brand-blue p-4 text-white shadow-card">
            <ShibaMascot
              pose="motivated_ready"
              size={104}
              className="pointer-events-none absolute -bottom-2 -right-1 drop-shadow-[0_6px_12px_rgba(0,0,0,0.3)]"
            />
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#ADC7FF]">
              Estimasi awal
            </span>
            <p className="mt-1 pr-24 tabular-nums text-[22px] font-bold leading-tight">
              {estCalories.toLocaleString("id-ID")} kkal · {estProtein} g protein
            </p>
            <p className="mt-1 pr-24 text-xs leading-snug text-white/80">
              Akan diperiksa Medical AI dan disesuaikan oleh keempat agen lainnya.
            </p>
          </div>
        </div>
      )}

      {/* Tombol menempel di bawah layar agar selalu terjangkau ibu jari, sama seperti Intro dan Diskusi Agen. */}
      <div className="sticky bottom-0 z-10 -mx-4 mt-6 flex items-center gap-2.5 bg-canvas/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
        {step > 1 && (
          <button
            type="button"
            onClick={() => {
              setDirection("back");
              setStep((s) => s - 1);
            }}
            className="flex h-12 flex-1 items-center justify-center gap-1 rounded-full bg-surface text-sm font-semibold shadow-card text-ink active:bg-canvas"
          >
            <ChevronLeft className="h-4 w-4" />
            Kembali
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            if (step < 4) {
              setDirection("forward");
              setStep((s) => s + 1);
            } else {
              onComplete();
            }
          }}
          className="flex h-12 flex-[2] items-center justify-center gap-1.5 rounded-full bg-brand-orange text-sm font-semibold text-white active:bg-brand-orangeDark"
        >
          <span>{step === 4 ? "Susun rencanaku" : "Lanjut"}</span>
          <ArrowForwardIcon className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function MetricBox({
  label,
  unit,
  value,
  min,
  max,
  decimal = false,
  onChange,
}: {
  label: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  decimal?: boolean;
  onChange: (val: number) => void;
}) {
  const step = decimal ? 0.5 : 1;
  const adjust = (delta: number) => {
    const next = Math.round(Math.min(max, Math.max(min, value + delta)) * 10) / 10;
    onChange(next);
  };

  return (
    <div className="flex flex-col rounded-[20px] bg-surface p-2.5 shadow-card">
      <div className="flex items-center justify-between px-1">
        <label className="text-[10px] font-bold uppercase tracking-wider text-muted">{label}</label>
        <span className="text-[10px] font-semibold text-muted">{unit}</span>
      </div>
      <NumberField
        value={value}
        min={min}
        max={max}
        decimal={decimal}
        onCommit={onChange}
        className="mt-1 h-9 w-full rounded-xl bg-transparent text-center tabular-nums text-[20px] font-bold text-ink outline-none focus:bg-canvas"
      />
      <div className="mt-1.5 grid grid-cols-2 gap-1">
        <button
          type="button"
          aria-label={`Kurangi ${label.toLowerCase()}`}
          onClick={() => adjust(-step)}
          disabled={value <= min}
          className="flex h-8 items-center justify-center rounded-xl bg-canvas text-ink active:bg-border disabled:opacity-40"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          aria-label={`Perbesar ${label.toLowerCase()}`}
          onClick={() => adjust(step)}
          disabled={value >= max}
          className="flex h-8 items-center justify-center rounded-xl bg-canvas text-ink active:bg-border disabled:opacity-40"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

/** Pecah isian bebas (pisah koma, titik koma, atau baris baru) menjadi daftar rapi tanpa duplikat. */
export function parseCustomEntries(raw: string, options: string[]): string[] {
  const seen = new Set(options.map((o) => o.toLowerCase()));
  const result: string[] = [];
  for (const part of raw.split(/[,;\n]/)) {
    const cleaned = part.trim().replace(/\s+/g, " ").slice(0, MAX_ENTRY_LENGTH);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    // "Tidak ada" dan nama opsi bawaan dipilih lewat chip, bukan lewat kotak ini.
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned.charAt(0).toUpperCase() + cleaned.slice(1));
    if (result.length >= MAX_CUSTOM_ENTRIES) break;
  }
  return result;
}

function ChipGroup({
  title,
  subtitle,
  icon,
  iconBg,
  options,
  selected,
  onToggle,
  onCustomChange,
  placeholder,
}: {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  iconBg: string;
  options: string[];
  selected: string[];
  onToggle: (val: string) => void;
  onCustomChange: (values: string[]) => void;
  placeholder: string;
}) {
  // Teks mentah disimpan lokal agar koma dan spasi di ujung tidak hilang saat mengetik.
  const [text, setText] = useState(() =>
    selected.filter((item) => !options.includes(item)).join(", ")
  );

  return (
    <div className="w-full rounded-[24px] bg-surface p-4 shadow-card">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${iconBg}`}>
            {icon}
          </span>
          <div className="min-w-0">
            <span className="block text-sm font-semibold text-ink">{title}</span>
            <span className="block truncate text-[11px] text-muted">{subtitle}</span>
          </div>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
            selected.length > 0
              ? "bg-brand-orangeTint text-brand-orangeDark"
              : "bg-brand-greenTint text-brand-green"
          }`}
        >
          {selected.length > 0 ? `${selected.length} dipilih` : "Aman"}
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => {
          const isNone = opt === "Tidak ada";
          const isSelected = isNone ? selected.length === 0 : selected.includes(opt);
          const activeClass = isNone
            ? "border-brand-green bg-brand-green text-white shadow-sm"
            : "border-brand-orange bg-brand-orange text-white shadow-sm";
          return (
            <button
              key={opt}
              type="button"
              aria-pressed={isSelected}
              onClick={() => {
                if (isNone) setText("");
                onToggle(opt);
              }}
              className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl border px-3.5 py-2 text-xs font-semibold transition-all ${
                isSelected
                  ? activeClass
                  : "border-transparent bg-canvas text-ink/80 hover:border-border"
              }`}
            >
              {isSelected && <Check className="h-3.5 w-3.5" strokeWidth={2.75} />}
              {opt}
            </button>
          );
        })}
      </div>
      <label className="mt-3.5 block border-t border-border/70 pt-3">
        <span className="flex items-center justify-between text-[11px] font-semibold text-muted">
          <span>Lainnya</span>
          <span className="font-normal">Pisahkan dengan koma</span>
        </span>
        <input
          type="text"
          value={text}
          maxLength={200}
          placeholder={placeholder}
          aria-label={`${title}: lainnya`}
          autoComplete="off"
          autoCapitalize="sentences"
          enterKeyHint="done"
          onChange={(e) => {
            setText(e.target.value);
            onCustomChange(parseCustomEntries(e.target.value, options));
          }}
          className="mt-1.5 h-11 w-full rounded-2xl border border-transparent bg-canvas px-3.5 text-sm text-ink outline-none transition-colors focus:border-brand-orange focus:bg-surface"
        />
      </label>
    </div>
  );
}
