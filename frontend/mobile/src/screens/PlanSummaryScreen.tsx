import {
  BadgeCheck,
  Clock,
  Dumbbell,
  Shield,
  ShieldCheck,
  Target,
  Utensils,
} from "lucide-react";
import { AgentPill, FlatCard, MedicalDisclaimer } from "../components/ui";
import { clipText, keyPhrase, planKeyword, summarizeAdjustments } from "../lib/health";
import type { AiPlan, UserProfile } from "../types/habitfit";

export function PlanSummaryScreen({
  profile,
  aiPlan,
  targetCalories,
  targetProteinG,
  medicalAdjustmentNote,
  medicalAdjustmentDetail,
  onEditData,
  onStartJourney,
}: {
  profile: UserProfile;
  aiPlan: AiPlan | null;
  targetCalories: number;
  targetProteinG: number;
  medicalAdjustmentNote: string;
  medicalAdjustmentDetail: string;
  onEditData: () => void;
  onStartJourney: () => void;
}) {
  const shownAllergies = profile.foodAllergies.slice(0, 3).map((a) => a.toLowerCase());
  const extraAllergies = profile.foodAllergies.length - shownAllergies.length;
  const allergiesLabel =
    profile.foodAllergies.length === 0
      ? "Tanpa alergi tercatat"
      : `Bebas ${shownAllergies.join(", ")}${extraAllergies > 0 ? ` +${extraAllergies}` : ""}`;
  // Penjelasan koreksi dipadatkan menjadi beberapa kata.
  const adjustmentKeywords = aiPlan?.adjustments.length
    ? summarizeAdjustments(aiPlan.adjustments)
    : medicalAdjustmentDetail
      ? keyPhrase(medicalAdjustmentDetail, 8)
      : "";

  return (
    <div className="mx-auto screen-pad flex min-h-dvh w-full max-w-md flex-col gap-4 pb-0">
      <div>
        <span className="text-[11px] font-bold uppercase tracking-wider text-brand-orange">
          KESIMPULAN
        </span>
        <h1 className="mt-1 text-[28px] font-semibold tracking-tight text-ink">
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
          {aiPlan?.source === "ai"
            ? `Hasil konsultasi lima agen dan Coordinator untuk ${profile.displayName}.`
            : `Estimasi simulasi lokal untuk ${profile.displayName}. Bukan hasil AI.`}
        </p>
      </div>

      <FlatCard>
        <div className="flex flex-col divide-y divide-border">
          <ConsensusRow
            icon={<Utensils className="h-5 w-5 text-brand-green" />}
            iconBg="bg-brand-greenTint"
            agent="NUTRITION AI"
            title={`${targetCalories} kkal · ${Math.round(targetProteinG)} g protein`}
            subtitle={(aiPlan && planKeyword(aiPlan, "nutrition")) || "Makan seimbang"}
          />
          <ConsensusRow
            icon={<ShieldCheck className="h-5 w-5 text-brand-red" />}
            iconBg="bg-brand-redTint"
            agent="MEDICAL AI"
            title={allergiesLabel}
            subtitle={(aiPlan && planKeyword(aiPlan, "safety")) || "Menu disaring profil"}
          />
          <ConsensusRow
            icon={<Dumbbell className="h-5 w-5 text-brand-blue" />}
            iconBg="bg-brand-blueTint"
            agent="FITNESS AI"
            title={(aiPlan && planKeyword(aiPlan, "movement")) || "Belum ada saran"}
            subtitle="Aktivitas hari ini"
          />
          <ConsensusRow
            icon={<Clock className="h-5 w-5 text-brand-orange" />}
            iconBg="bg-brand-orangeTint"
            agent="BEHAVIORAL AI"
            title={(aiPlan && planKeyword(aiPlan, "habit")) || "Belum ada saran"}
            subtitle="Kebiasaan hari ini"
          />
          <ConsensusRow
            icon={<Target className="h-5 w-5 text-muted" />}
            iconBg="bg-canvas"
            agent="PROGRESS AI"
            title={`Target ${Math.round(profile.targetWeightKg)} kg`}
            subtitle={(aiPlan && planKeyword(aiPlan, "progress")) || "Timbang berkala"}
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
            {adjustmentKeywords && (
              <p className="mt-0.5 text-[11px] leading-snug text-muted">{adjustmentKeywords}</p>
            )}
          </div>
        </div>
      </FlatCard>

      {/* mt-auto: peringatan turun ke bawah, tepat di atas tombol, tanpa celah kosong. */}
      <MedicalDisclaimer className="mt-auto pt-2" />

      <div className="sticky bottom-0 -mx-4 grid grid-cols-2 gap-3 bg-canvas/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
        <button
          type="button"
          onClick={onEditData}
          className="h-14 rounded-full bg-surface text-[15px] font-semibold shadow-card text-ink active:bg-canvas"
        >
          Ubah data
        </button>
        <button
          type="button"
          onClick={onStartJourney}
          className="h-14 rounded-full bg-brand-orange text-[15px] font-semibold text-white active:bg-brand-orangeDark"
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
    <div data-row className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${iconBg}`}
      >
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted">
          {agent}
        </span>
        <p className="break-words text-sm font-semibold leading-snug text-ink">{clipText(title)}</p>
        <p className="break-words text-xs leading-snug text-muted">{clipText(subtitle)}</p>
      </div>
    </div>
  );
}
