import {
  Dumbbell,
  Info,
  Ruler,
  Scale,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Utensils,
} from "lucide-react";
import { FlatCard, IconDot, ScreenHeader, SectionTitle, StatTile } from "../../components/ui";
import { computeBmi } from "../../lib/api";
import type { UserProfile } from "../../types/habitfit";

export function ProfileTab({
  profile,
  targetCalories,
  targetProteinG,
  onReplan,
  onResetAll,
  onBack,
}: {
  profile: UserProfile;
  targetCalories: number;
  targetProteinG: number;
  onReplan: () => void;
  onResetAll: () => void;
  onBack: () => void;
}) {
  const bmi = computeBmi(profile);

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader
        title="Profil"
        onBack={onBack}
        actionLabel="Ubah data"
        actionIcon={<SlidersHorizontal className="h-5 w-5" />}
        onAction={onReplan}
      />

      {/* Kartu identitas */}
      <div className="flex flex-col items-center text-center">
        <div className="flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-brand-orange to-brand-orangeDark text-4xl font-semibold text-white ring-[6px] ring-surface shadow-card">
          {profile.displayName.charAt(0).toUpperCase() || "H"}
        </div>
        <p className="mt-3 text-[20px] font-semibold text-ink">{profile.displayName}</p>
        <p className="text-[13px] text-muted">{profile.email}</p>
        <span className="mt-2 rounded-full bg-brand-orangeTint px-3 py-1 text-[12px] font-semibold text-brand-orangeDark">
          {profile.goal}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Chip value={`${profile.age}`} label="Tahun" />
        <Chip value={`${Math.round(profile.heightCm)} cm`} label="Tinggi" />
        <Chip value={`${Math.round(profile.weightKg)} kg`} label="Berat" />
      </div>

      {/* Rencana aktif */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[18px] font-semibold tracking-tight text-ink">Rencana Aktif</h2>
          <span className="rounded-full bg-brand-greenTint px-2.5 py-1 text-[11px] font-semibold text-brand-green">
            Sinkron 5 Agen
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <StatTile
            label="Kalori harian"
            value={String(targetCalories)}
            unit="kkal"
            icon={<Utensils className="h-3.5 w-3.5" />}
            iconClass="bg-brand-greenTint text-brand-green"
          />
          <StatTile
            label="Protein"
            value={String(Math.round(targetProteinG))}
            unit="g"
            icon={<Utensils className="h-3.5 w-3.5" />}
            iconClass="bg-brand-orangeTint text-brand-orange"
          />
          <StatTile
            label="Latihan"
            value="4"
            unit="sesi/minggu"
            icon={<Dumbbell className="h-3.5 w-3.5" />}
            iconClass="bg-brand-blueTint text-brand-blue"
          />
          <StatTile
            label="BMI"
            value={bmi.value.toFixed(1).replace(".", ",")}
            unit={bmi.category}
            icon={<Scale className="h-3.5 w-3.5" />}
            iconClass="bg-brand-redTint text-brand-red"
          />
        </div>
        <div className="flex items-center gap-3 rounded-[22px] bg-surface px-4 py-3.5 shadow-card">
          <IconDot className="h-10 w-10 bg-brand-redTint text-brand-red">
            <ShieldCheck className="h-[18px] w-[18px]" />
          </IconDot>
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-brand-red">Medical AI</p>
            <p className="text-[13px] text-ink">
              {profile.medicalHistory.length === 0
                ? "Tidak ada pembatasan medis khusus"
                : `Penyesuaian keamanan (${profile.medicalHistory.join(", ")})`}
            </p>
          </div>
        </div>
      </section>

      {/* Data personal */}
      <section className="flex flex-col gap-3">
        <SectionTitle title="Data Personal" />
        <FlatCard className="px-5 py-1">
          <div className="divide-y divide-border text-[14px]">
            <ProfileRow
              label="Jenis kelamin"
              value={profile.sex === "male" ? "Laki-laki" : "Perempuan"}
            />
            <ProfileRow label="Aktivitas" value={profile.activityLevel} />
            <ProfileRow label="Pola makan" value={profile.dietPreference} />
            <ProfileRow
              label="Alergi"
              value={
                profile.foodAllergies.length === 0 ? "Tidak ada" : profile.foodAllergies.join(", ")
              }
            />
            <ProfileRow
              label="Kondisi"
              value={
                profile.medicalHistory.length === 0
                  ? "Tidak ada"
                  : profile.medicalHistory.join(", ")
              }
            />
            <ProfileRow label="Jam bangun" value={profile.wakeTime} />
            <ProfileRow label="Waktu tersibuk" value={profile.busiestTime} />
            <ProfileRow
              label="Target berat"
              value={`${Math.round(profile.targetWeightKg)} kg`}
              highlight
            />
          </div>
        </FlatCard>
      </section>

      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={onReplan}
          className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-brand-orange text-[15px] font-semibold text-white active:bg-brand-orangeDark"
        >
          <Ruler className="h-4 w-4" />
          Ubah data & susun ulang rencana
        </button>
        <button
          type="button"
          onClick={onResetAll}
          className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-surface text-[15px] font-semibold text-brand-red shadow-card active:bg-brand-redTint"
        >
          <Trash2 className="h-4 w-4" />
          Hapus semua data
        </button>
      </div>

      <div className="flex items-start justify-center gap-1.5 text-center">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
        <p className="max-w-xs text-xs text-muted">
          HabitFit adalah pendamping gaya hidup, bukan pengganti saran dokter atau ahli gizi.
        </p>
      </div>
    </div>
  );
}

function Chip({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-[18px] bg-surface px-3 py-3 text-center shadow-card">
      <p className="tabular-nums text-[16px] font-semibold text-ink">{value}</p>
      <p className="text-[12px] text-muted">{label}</p>
    </div>
  );
}

function ProfileRow({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3.5">
      <span className="text-muted">{label}</span>
      <span
        className={`text-right font-medium ${highlight ? "text-brand-orangeDark" : "text-ink"}`}
      >
        {value}
      </span>
    </div>
  );
}
