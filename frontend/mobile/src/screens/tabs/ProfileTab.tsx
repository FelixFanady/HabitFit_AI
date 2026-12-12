import {
  ClipboardCheck,
  Dumbbell,
  Info,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  User,
  Utensils,
} from "lucide-react";
import { FlatCard } from "../../components/ui";
import { computeBmi } from "../../lib/api";
import type { UserProfile } from "../../types/habitfit";

export function ProfileTab({
  profile,
  targetCalories,
  targetProteinG,
  onReplan,
  onResetAll,
}: {
  profile: UserProfile;
  targetCalories: number;
  targetProteinG: number;
  onReplan: () => void;
  onResetAll: () => void;
}) {
  const bmi = computeBmi(profile);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-[24px] font-bold tracking-tight text-ink">Profil</h1>
        <p className="text-xs text-muted">Data yang dipakai kelima agen.</p>
      </div>

      <FlatCard>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <ClipboardCheck className="h-4 w-4 text-brand-orangeDark" />
            <span className="text-sm font-bold text-ink">Rencana Aktif</span>
          </div>
          <span className="rounded-full bg-brand-greenTint px-2.5 py-0.5 text-[10px] font-semibold text-brand-green">
            Sinkron 5 Agen
          </span>
        </div>

        <div className="mt-3 flex flex-col gap-2">
          <div className="flex items-center gap-3 rounded-[10px] bg-brand-blueTint p-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-greenTint text-brand-green">
              <Utensils className="h-4 w-4" />
            </div>
            <div>
              <span className="block text-[10px] font-bold uppercase text-brand-green">
                Nutrition AI
              </span>
              <span className="text-xs font-semibold text-ink">
                {targetCalories} kkal · protein {Math.round(targetProteinG)} g
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-[10px] bg-brand-blueTint p-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface text-brand-blue">
              <Dumbbell className="h-4 w-4" />
            </div>
            <div>
              <span className="block text-[10px] font-bold uppercase text-brand-blue">
                Fitness AI
              </span>
              <span className="text-xs font-semibold text-ink">
                4 sesi latihan per minggu
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-[10px] bg-brand-blueTint p-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-redTint text-brand-red">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <span className="block text-[10px] font-bold uppercase text-brand-red">
                Medical AI
              </span>
              <span className="text-xs font-semibold text-ink">
                {profile.medicalHistory.length === 0
                  ? "Tidak ada pembatasan medis khusus"
                  : `Penyesuaian keamanan (${profile.medicalHistory.join(", ")})`}
              </span>
            </div>
          </div>
        </div>
      </FlatCard>

      <FlatCard>
        <div className="mb-2 flex items-center gap-1.5">
          <User className="h-4 w-4 text-brand-orangeDark" />
          <span className="text-sm font-bold text-ink">Data Personal Terpadu</span>
        </div>

        <div className="divide-y divide-border text-xs">
          <ProfileRow label="Nama" value={profile.displayName} />
          <ProfileRow label="Email" value={profile.email} />
          <ProfileRow
            label="Jenis kelamin"
            value={profile.sex === "male" ? "Laki-laki" : "Perempuan"}
          />
          <ProfileRow label="Usia" value={`${profile.age} tahun`} />
          <ProfileRow label="Tinggi" value={`${Math.round(profile.heightCm)} cm`} />
          <ProfileRow
            label="BMI"
            value={`${bmi.value.toFixed(1).replace(".", ",")} (${bmi.category})`}
          />
          <ProfileRow label="Aktivitas" value={profile.activityLevel} />
          <ProfileRow label="Pola makan" value={profile.dietPreference} />
          <ProfileRow
            label="Alergi"
            value={
              profile.foodAllergies.length === 0
                ? "Tidak ada"
                : profile.foodAllergies.join(", ")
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
          <ProfileRow label="Tujuan" value={profile.goal} highlight />
        </div>
      </FlatCard>

      <div className="flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onReplan}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-[10px] bg-brand-orange text-sm font-bold text-white active:bg-brand-orangeDark"
        >
          <SlidersHorizontal className="h-4 w-4" />
          Ubah data dan susun ulang rencana
        </button>

        <button
          type="button"
          onClick={onResetAll}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-[10px] border border-border bg-surface text-sm font-semibold text-brand-red active:bg-brand-redTint"
        >
          <Trash2 className="h-4 w-4" />
          Hapus semua data
        </button>
      </div>

      <div className="flex items-start justify-center gap-1.5 pb-4 text-center">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
        <p className="max-w-xs text-xs text-muted">
          HabitFit adalah pendamping gaya hidup, bukan pengganti saran dokter atau
          ahli gizi.
        </p>
      </div>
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
    <div className="flex items-center justify-between gap-4 py-2.5">
      <span className="text-muted">{label}</span>
      <span
        className={`text-right font-semibold ${
          highlight ? "text-brand-orangeDark" : "text-ink"
        }`}
      >
        {value}
      </span>
    </div>
  );
}
