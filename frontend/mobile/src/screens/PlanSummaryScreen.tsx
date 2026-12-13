import {
  BadgeCheck,
  Clock,
  Dumbbell,
  Shield,
  ShieldCheck,
  Target,
  Utensils,
} from "lucide-react";
import { AgentPill, FlatCard } from "../components/ui";
import type { UserProfile } from "../types/habitfit";

export function PlanSummaryScreen({
  profile,
  targetCalories,
  targetProteinG,
  medicalAdjustmentNote,
  medicalAdjustmentDetail,
  onEditData,
  onStartJourney,
}: {
  profile: UserProfile;
  targetCalories: number;
  targetProteinG: number;
  medicalAdjustmentNote: string;
  medicalAdjustmentDetail: string;
  onEditData: () => void;
  onStartJourney: () => void;
}) {
  const allergiesLabel =
    profile.foodAllergies.length === 0
      ? "Tidak ada alergi tercatat"
      : `Bebas ${profile.foodAllergies.join(" dan ").toLowerCase()}`;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 px-4 py-5">
      <div>
        <span className="text-[11px] font-bold uppercase tracking-wider text-brand-orange">
          KESIMPULAN
        </span>
        <h1 className="mt-1 text-[26px] font-semibold tracking-tight text-ink">
          Rencanamu sudah siap
        </h1>
      </div>

      <div className="w-full rounded-[24px] bg-gradient-to-br from-ink via-[#1d3358] to-brand-blue p-5 text-white">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#ADC7FF]">
            TARGET HARIAN
          </span>
          <BadgeCheck className="h-5 w-5 text-[#ADC7FF]" />
        </div>
        <div className="mt-1.5 flex items-baseline gap-1.5">
          <span className="tabular-nums text-[34px] font-bold leading-none">
            {targetCalories}
          </span>
          <span className="text-lg font-semibold text-brand-blueTint">kkal</span>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-brand-blueTint">
          Hasil kesepakatan lima agen dan Coordinator untuk {profile.displayName}.
        </p>
      </div>

      <FlatCard>
        <div className="flex flex-col divide-y divide-border">
          <ConsensusRow
            icon={<Utensils className="h-5 w-5 text-brand-green" />}
            iconBg="bg-brand-greenTint"
            agent="NUTRITION AI"
            title={`${targetCalories} kkal per hari`}
            subtitle={`Protein ${Math.round(targetProteinG)} g · defisit aman`}
          />
          <ConsensusRow
            icon={<ShieldCheck className="h-5 w-5 text-brand-red" />}
            iconBg="bg-brand-redTint"
            agent="MEDICAL AI"
            title={allergiesLabel}
            subtitle="Hindari makanan pedas dan telat makan"
          />
          <ConsensusRow
            icon={<Dumbbell className="h-5 w-5 text-brand-blue" />}
            iconBg="bg-brand-blueTint"
            agent="FITNESS AI"
            title="4 sesi latihan per minggu"
            subtitle="Sen, Rab, Jum, Sab"
          />
          <ConsensusRow
            icon={<Clock className="h-5 w-5 text-brand-orange" />}
            iconBg="bg-brand-orangeTint"
            agent="BEHAVIORAL AI"
            title="Latihan pukul 06.00"
            subtitle="Minum 8 gelas air · tidur sebelum 22.30"
          />
          <ConsensusRow
            icon={<Target className="h-5 w-5 text-muted" />}
            iconBg="bg-canvas"
            agent="PROGRESS AI"
            title={`Target ${Math.round(profile.targetWeightKg)} kg`}
            subtitle="Sekitar 20 minggu · evaluasi tiap 2 minggu"
          />
        </div>
      </FlatCard>

      <FlatCard>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-muted" />
            <span className="text-sm font-semibold text-ink">
              Disesuaikan demi keamanan
            </span>
          </div>
          <AgentPill agent="medical" customLabel="MEDICAL AI" />
        </div>
        <div className="mt-3 flex items-start gap-3 rounded-2xl bg-brand-blueTint p-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-redTint text-brand-red">
            <Shield className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-semibold text-ink">{medicalAdjustmentNote}</p>
            <p className="mt-0.5 text-[11px] text-muted">{medicalAdjustmentDetail}</p>
          </div>
        </div>
      </FlatCard>

      <p className="px-2 text-center text-xs leading-relaxed text-muted">
        HabitFit adalah pendamping gaya hidup, bukan pengganti saran dokter atau ahli
        gizi.
      </p>

      <div className="grid grid-cols-2 gap-3 pt-1">
        <button
          type="button"
          onClick={onEditData}
          className="h-12 rounded-full bg-surface text-sm font-semibold shadow-card text-ink active:bg-canvas"
        >
          Ubah data
        </button>
        <button
          type="button"
          onClick={onStartJourney}
          className="h-12 rounded-full bg-brand-orange text-sm font-semibold text-white active:bg-brand-orangeDark"
        >
          Mulai perjalanan
        </button>
      </div>
    </div>
  );
}

function ConsensusRow({
  icon,
  iconBg,
  agent,
  title,
  subtitle,
}: {
  icon: React.ReactNode;
  iconBg: string;
  agent: string;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${iconBg}`}
      >
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted">
          {agent}
        </span>
        <p className="truncate text-sm font-semibold text-ink">{title}</p>
        <p className="truncate text-xs text-muted">{subtitle}</p>
      </div>
    </div>
  );
}
