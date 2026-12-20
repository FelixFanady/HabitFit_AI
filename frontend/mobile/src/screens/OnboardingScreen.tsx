import React, { useEffect, useState } from "react";
import { NumberField } from "../components/NumberField";
import { WheelTimePicker } from "../components/WheelTimePicker";
import {
  ArrowForwardIcon,
  Calculator,
  Check,
  ChevronLeft,
  Dumbbell,
  Heart,
  Info,
  ShieldCheck,
  TrendingDown,
  Utensils,
} from "./onboardingIcons";
import { BrandHeader, FlatCard, OnboardingHeader, OnboardingProgress } from "../components/ui";
import { computeBmi } from "../lib/api";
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
        <div className={`flex flex-1 flex-col gap-5 ${stepAnim}`}>
          <OnboardingHeader
            title="Profil dasar"
            subtitle="Dipakai untuk menghitung kebutuhan energi harianmu."
          />

          <div>
            <label className="text-sm font-semibold text-ink">Jenis kelamin</label>
            <div className="mt-2 grid grid-cols-2 gap-2.5">
              {(
                [
                  { id: "male", label: "Laki-laki" },
                  { id: "female", label: "Perempuan" },
                ] as const
              ).map((g) => {
                const selected = profile.sex === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => onChangeProfile((p) => ({ ...p, sex: g.id }))}
                    className={`h-11 rounded-full border text-xs font-semibold transition-colors ${
                      selected
                        ? "border-brand-orange bg-brand-orange text-white"
                        : "border-border bg-surface text-ink"
                    }`}
                  >
                    {g.label}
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

          <FlatCard className="bg-brand-blueTint">
            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface text-brand-orange">
                <Calculator className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-ink">Indeks Massa Tubuh Awal</p>
                <p className="mt-0.5 text-xs text-muted">
                  Estimasi BMI kalkulasi adalah{" "}
                  <span className="font-semibold text-ink">
                    {bmi.value.toFixed(1)} kg/m² ({bmi.category})
                  </span>
                  .
                </p>
              </div>
            </div>
          </FlatCard>
        </div>
      )}

      {step === 2 && (
        <div className={`flex flex-1 flex-col gap-5 ${stepAnim}`}>
          <OnboardingHeader
            title="Kondisi kesehatan"
            subtitle="Pilih semua yang sesuai. Lewati jika tidak ada."
          />

          <ChipGroup
            title="Alergi makanan"
            icon={<Utensils className="h-4 w-4 text-brand-orange" />}
            options={ALLERGY_OPTIONS}
            selected={profile.foodAllergies}
            onToggle={(val) => toggleMulti("foodAllergies", val)}
            onCustomChange={(values) => setCustom("foodAllergies", ALLERGY_OPTIONS, values)}
            placeholder="Contoh: Wijen, Kiwi"
          />

          <ChipGroup
            title="Riwayat kondisi"
            icon={<ShieldCheck className="h-4 w-4 text-brand-orange" />}
            options={CONDITION_OPTIONS}
            selected={profile.medicalHistory}
            onToggle={(val) => toggleMulti("medicalHistory", val)}
            onCustomChange={(values) => setCustom("medicalHistory", CONDITION_OPTIONS, values)}
            placeholder="Contoh: Asam urat, Kolesterol"
          />

          <FlatCard className="bg-brand-blueTint">
            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface text-brand-blue">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-brand-blue">
                  Medical AI Agent
                </span>
                <p className="mt-0.5 text-xs leading-relaxed text-ink">
                  Medical AI memakai data ini untuk menyaring menu dan latihan yang
                  tidak aman untukmu.
                </p>
              </div>
            </div>
          </FlatCard>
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
            <div className="mt-2 flex flex-wrap gap-2">
              {(["Bebas", "Vegetarian"] as const).map((diet) => {
                const selected = profile.dietPreference === diet;
                return (
                  <button
                    key={diet}
                    type="button"
                    onClick={() =>
                      onChangeProfile((p) => ({ ...p, dietPreference: diet }))
                    }
                    className={`h-11 rounded-full border px-4 text-xs font-semibold transition-colors ${
                      selected
                        ? "border-brand-orange bg-brand-orange text-white"
                        : "border-border bg-surface text-muted"
                    }`}
                  >
                    {diet}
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
                  { id: "Rendah", desc: "Banyak duduk, jarang olahraga" },
                  { id: "Sedang", desc: "Aktif ringan 1–3 kali seminggu" },
                  { id: "Tinggi", desc: "Olahraga atau kerja fisik hampir setiap hari" },
                ] as const
              ).map((act) => {
                const selected = profile.activityLevel === act.id;
                return (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() =>
                      onChangeProfile((p) => ({ ...p, activityLevel: act.id }))
                    }
                    className={`flex items-center justify-between rounded-[24px] border bg-surface shadow-card p-3.5 text-left transition-colors ${
                      selected ? "border-brand-orange ring-1 ring-brand-orange" : "border-transparent"
                    }`}
                  >
                    <div>
                      <p className="text-sm font-semibold text-ink">{act.id}</p>
                      <p className="text-xs text-muted">{act.desc}</p>
                    </div>
                    <div
                      className={`flex h-5 w-5 items-center justify-center rounded-full border ${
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {(["Pagi", "Siang", "Sore", "Malam"] as const).map((slot) => {
                  const selected = profile.busiestTime === slot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() =>
                        onChangeProfile((p) => ({ ...p, busiestTime: slot }))
                      }
                      className={`h-11 rounded-full border px-3.5 text-xs font-semibold transition-colors ${
                        selected
                          ? "border-brand-orange bg-brand-orange text-white"
                          : "border-border bg-surface text-muted"
                      }`}
                    >
                      {slot}
                    </button>
                  );
                })}
              </div>
            </div>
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
  return (
    <div>
      <label className="text-[11px] font-bold uppercase text-muted">{label}</label>
      <div className="relative mt-1.5">
        <NumberField
          value={value}
          min={min}
          max={max}
          decimal={decimal}
          onCommit={onChange}
          className="h-12 w-full rounded-2xl border border-transparent bg-surface shadow-card pl-3 pr-9 text-sm font-semibold text-ink outline-none focus:border-brand-orange"
        />
        <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-medium text-muted">
          {unit}
        </span>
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
  icon,
  options,
  selected,
  onToggle,
  onCustomChange,
  placeholder,
}: {
  title: string;
  icon: React.ReactNode;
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
    <div>
      <div className="mb-2 flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
          {icon}
          {title}
        </span>
        <span className="text-[11px] font-medium text-muted">Multi-pilih</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => {
          const isNone = opt === "Tidak ada";
          const isSelected = isNone ? selected.length === 0 : selected.includes(opt);
          return (
            <button
              key={opt}
              type="button"
              onClick={() => {
                if (isNone) setText("");
                onToggle(opt);
              }}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors ${
                isSelected
                  ? "border-brand-orange bg-brand-orange text-white"
                  : "border-border bg-surface text-muted"
              }`}
            >
              {isSelected && <Check className="h-3.5 w-3.5" />}
              {opt}
            </button>
          );
        })}
      </div>
      <label className="mt-3 block">
        <span className="text-[11px] font-semibold text-muted">Lainnya</span>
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
          className="mt-1 h-12 w-full rounded-2xl border border-transparent bg-surface px-4 text-sm text-ink shadow-card outline-none focus:border-brand-orange"
        />
      </label>
    </div>
  );
}
