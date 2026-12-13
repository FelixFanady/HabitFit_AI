import React, { useState } from "react";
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
import { BrandHeader, FlatCard, OnboardingHeader } from "../components/ui";
import { computeBmi } from "../lib/api";
import type { UserProfile } from "../types/habitfit";

const ALLERGY_OPTIONS = ["Tidak ada", "Kacang", "Seafood", "Susu", "Telur", "Gluten"];
const CONDITION_OPTIONS = ["Tidak ada", "Maag", "Hipertensi", "Diabetes"];

export function OnboardingScreen({
  profile,
  onChangeProfile,
  onComplete,
}: {
  profile: UserProfile;
  onChangeProfile: React.Dispatch<React.SetStateAction<UserProfile>>;
  onComplete: () => void;
}) {
  const [step, setStep] = useState(1);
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

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 py-5">
      <div className="mb-4 flex items-center justify-between">
        <BrandHeader />
        <span className="inline-flex items-center gap-1 rounded-full bg-brand-blueTint px-2.5 py-1 text-[11px] font-semibold text-muted">
          <ShieldCheck className="h-3.5 w-3.5 text-brand-green" />
          Klinis & Aman
        </span>
      </div>

      {step === 1 && (
        <div className="flex flex-1 flex-col gap-5">
          <OnboardingHeader
            step={1}
            rightLabel="25% Selesai"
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
                    className={`h-10 rounded-full border text-xs font-semibold transition-colors ${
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
              onChange={(val) =>
                onChangeProfile((p) => ({ ...p, age: Math.max(13, val || 13) }))
              }
            />
            <MetricBox
              label="TINGGI"
              unit="cm"
              value={profile.heightCm}
              onChange={(val) =>
                onChangeProfile((p) => ({ ...p, heightCm: Math.max(80, val || 80) }))
              }
            />
            <MetricBox
              label="BERAT"
              unit="kg"
              value={profile.weightKg}
              onChange={(val) =>
                onChangeProfile((p) => ({ ...p, weightKg: Math.max(20, val || 20) }))
              }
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
        <div className="flex flex-1 flex-col gap-5">
          <OnboardingHeader
            step={2}
            rightLabel="50% Selesai"
            title="Kondisi kesehatan"
            subtitle="Pilih semua yang sesuai. Lewati jika tidak ada."
          />

          <ChipGroup
            title="Alergi makanan"
            icon={<Utensils className="h-4 w-4 text-brand-orange" />}
            options={ALLERGY_OPTIONS}
            selected={profile.foodAllergies}
            onToggle={(val) => toggleMulti("foodAllergies", val)}
          />

          <ChipGroup
            title="Riwayat kondisi"
            icon={<ShieldCheck className="h-4 w-4 text-brand-orange" />}
            options={CONDITION_OPTIONS}
            selected={profile.medicalHistory}
            onToggle={(val) => toggleMulti("medicalHistory", val)}
          />

          <FlatCard className="bg-brand-blueTint">
            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface text-brand-blue">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-brand-blue">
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
        <div className="flex flex-1 flex-col gap-4">
          <OnboardingHeader
            step={3}
            rightLabel="75% Selesai"
            title="Pola makan dan rutinitas"
            subtitle="Menyelaraskan jadwal makan dan olahraga dengan kesibukanmu."
          />

          <div>
            <label className="text-xs font-semibold text-ink">Pola makan</label>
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
                    className={`h-8 rounded-full border px-4 text-xs font-semibold transition-colors ${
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
            <label className="text-xs font-semibold text-ink">Tingkat aktivitas</label>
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
                    className={`flex items-center justify-between rounded-[22px] border bg-surface shadow-card p-3.5 text-left transition-colors ${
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
              <label htmlFor="wake-time" className="text-xs font-semibold text-ink">
                Jam bangun
              </label>
              <input
                id="wake-time"
                type="time"
                value={profile.wakeTime}
                onChange={(e) =>
                  onChangeProfile((p) => ({ ...p, wakeTime: e.target.value }))
                }
                className="mt-1.5 h-11 w-full rounded-2xl border border-transparent bg-surface shadow-card px-3 text-sm font-semibold text-ink outline-none focus:border-brand-orange"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-ink">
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
                      className={`h-8 rounded-full border px-3 text-xs font-semibold ${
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
        <div className="flex flex-1 flex-col gap-4">
          <OnboardingHeader
            step={4}
            rightLabel="Langkah Terakhir"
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
                  className={`flex items-center justify-between rounded-[22px] border bg-surface shadow-card p-3.5 text-left ${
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
            <label htmlFor="target-weight" className="text-xs font-semibold text-ink">
              Target berat badan
            </label>
            <div className="relative mt-1.5">
              <input
                id="target-weight"
                type="number"
                value={profile.targetWeightKg}
                onChange={(e) =>
                  onChangeProfile((p) => ({
                    ...p,
                    targetWeightKg: Number(e.target.value) || 60,
                  }))
                }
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
                <span className="font-semibold text-ink">53,5–72 kg</span>. Berat sekarang{" "}
                <span className="font-semibold text-ink">{profile.weightKg} kg</span>.
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="mt-6 flex items-center gap-2.5 pt-2">
        {step > 1 && (
          <button
            type="button"
            onClick={() => setStep((s) => s - 1)}
            className="flex h-12 flex-1 items-center justify-center gap-1 rounded-full bg-surface text-sm font-semibold shadow-card text-ink active:bg-canvas"
          >
            <ChevronLeft className="h-4 w-4" />
            Kembali
          </button>
        )}
        <button
          type="button"
          onClick={() => (step < 4 ? setStep((s) => s + 1) : onComplete())}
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
  onChange,
}: {
  label: string;
  unit: string;
  value: number;
  onChange: (val: number) => void;
}) {
  return (
    <div>
      <label className="text-[10px] font-bold uppercase text-muted">{label}</label>
      <div className="relative mt-1.5">
        <input
          type="number"
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="h-12 w-full rounded-2xl border border-transparent bg-surface shadow-card pl-3 pr-9 text-sm font-semibold text-ink outline-none focus:border-brand-orange"
        />
        <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-medium text-muted">
          {unit}
        </span>
      </div>
    </div>
  );
}

function ChipGroup({
  title,
  icon,
  options,
  selected,
  onToggle,
}: {
  title: string;
  icon: React.ReactNode;
  options: string[];
  selected: string[];
  onToggle: (val: string) => void;
}) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
          {icon}
          {title}
        </span>
        <span className="text-[10px] font-medium text-muted">Multi-pilih</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => {
          const isNone = opt === "Tidak ada";
          const isSelected = isNone ? selected.length === 0 : selected.includes(opt);
          return (
            <button
              key={opt}
              type="button"
              onClick={() => onToggle(opt)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors ${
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
    </div>
  );
}
