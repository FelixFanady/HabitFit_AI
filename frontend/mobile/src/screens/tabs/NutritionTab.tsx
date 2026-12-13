import { useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  Info,
  Leaf,
  Plus,
  Shield,
  Trash2,
  Utensils,
  X,
} from "lucide-react";
import { CalorieRingSvg, FlatCard, IconDot, SectionTitle } from "../../components/ui";
import type {
  FoodVisionResult,
  MealLog,
  RecommendedMeal,
  UserProfile,
} from "../../types/habitfit";

const inputClass =
  "h-12 w-full rounded-2xl bg-canvas px-4 text-sm text-ink outline-none ring-1 ring-transparent focus:ring-brand-orange";

export function NutritionTab({
  profile,
  targetCalories,
  consumedCalories,
  targetProteinG,
  consumedProtein,
  loggedMeals,
  safeRecommendedMeals,
  filteredOutMealsCount,
  onAddMeal,
  onRemoveMeal,
  onScanPhoto,
  onOpenProfile,
}: {
  profile: UserProfile;
  targetCalories: number;
  consumedCalories: number;
  targetProteinG: number;
  consumedProtein: number;
  loggedMeals: MealLog[];
  safeRecommendedMeals: RecommendedMeal[];
  filteredOutMealsCount: number;
  onAddMeal: (meal: Omit<MealLog, "id" | "loggedDate">) => void;
  onRemoveMeal: (id: string) => void;
  onScanPhoto: (file: File) => Promise<FoodVisionResult>;
  onOpenProfile: () => void;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [scanning, setScanning] = useState(false);
  const [visionResult, setVisionResult] = useState<FoodVisionResult | null>(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  const [manualName, setManualName] = useState("");
  const [manualCal, setManualCal] = useState("350");
  const [manualProt, setManualProt] = useState("20");

  const calPct =
    targetCalories > 0 ? Math.min(100, Math.round((consumedCalories / targetCalories) * 100)) : 0;
  const protPct =
    targetProteinG > 0 ? Math.min(100, Math.round((consumedProtein / targetProteinG) * 100)) : 0;
  const proteinGap = Math.max(0, Math.round(targetProteinG - consumedProtein));
  const topProteinPick = [...safeRecommendedMeals].sort((a, b) => b.proteinG - a.proteinG)[0];

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanning(true);
    setScanError(null);
    try {
      const res = await onScanPhoto(file);
      setVisionResult(res);
    } catch (error) {
      setScanError(error instanceof Error ? error.message : "Foto belum bisa dianalisis.");
    } finally {
      setScanning(false);
      e.target.value = "";
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualName.trim()) return;
    onAddMeal({
      name: manualName.trim(),
      caloriesKcal: Number(manualCal) || 300,
      proteinG: Number(manualProt) || 15,
      safetyStatus: "safe",
    });
    setManualName("");
    setManualOpen(false);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Sapaan */}
      <div className="flex items-center justify-between">
        <p className="text-[15px] text-ink/80">Halo, {profile.displayName}!</p>
        <button
          type="button"
          aria-label="Profil"
          onClick={onOpenProfile}
          className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-brand-orange to-brand-orangeDark text-xl font-semibold text-white ring-4 ring-surface"
        >
          {profile.displayName.charAt(0).toUpperCase() || "H"}
        </button>
      </div>

      <div className="flex items-center justify-between">
        <h1 className="text-[20px] font-semibold tracking-tight text-ink">Ringkasan Nutrisi</h1>
        <button
          type="button"
          aria-label="Info Medical AI"
          onClick={() => setInfoOpen((v) => !v)}
          className="text-ink/70 hover:text-ink"
        >
          <Info className="h-6 w-6" strokeWidth={1.6} />
        </button>
      </div>

      {infoOpen && (
        <p className="-mt-3 rounded-2xl bg-brand-blueTint px-4 py-3 text-[13px] text-brand-blue">
          Menu dipantau Medical AI sesuai alergi dan kondisimu.
        </p>
      )}

      {/* Kartu target harian */}
      <FlatCard className="p-5">
        <div className="flex items-center justify-between">
          <span className="text-[16px] font-semibold text-ink">Target harian</span>
          <span className="text-[13px] text-muted">Hari ini</span>
        </div>
        <div className="mt-4 flex items-center gap-5">
          <CalorieRingSvg
            consumed={consumedCalories}
            target={targetCalories}
            size={112}
            subLabel={`dari ${targetCalories} kkal`}
          />
          <div className="min-w-0 flex-1 space-y-4">
            <Bar label="Protein" value={`${Math.round(consumedProtein)} / ${Math.round(targetProteinG)} g`} pct={protPct} color="bg-brand-blue" />
            <Bar label="Kalori" value={`${calPct}%`} pct={calPct} color="bg-brand-orange" />
          </div>
        </div>
        <div className="mt-4 flex items-start gap-3 rounded-2xl bg-brand-greenTint p-3">
          <IconDot className="bg-surface text-brand-green">
            <Leaf className="h-3.5 w-3.5" />
          </IconDot>
          <p className="text-[13px] leading-snug text-ink">
            <span className="font-semibold text-brand-green">Nutrition AI: </span>
            {topProteinPick
              ? `protein masih kurang ${proteinGap} g. Pilihan aman: `
              : `protein masih kurang ${proteinGap} g.`}
            {topProteinPick && (
              <span className="font-semibold">
                {topProteinPick.name} ({Math.round(topProteinPick.proteinG)} g)
              </span>
            )}
            .
          </p>
        </div>
      </FlatCard>

      {/* Kartu gelap: kalori per menu */}
      <MealBarsCard meals={loggedMeals} targetCalories={targetCalories} />

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleFileChange}
      />
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          disabled={scanning}
          onClick={() => fileInputRef.current?.click()}
          className="flex h-12 items-center justify-center gap-2 rounded-full bg-surface text-[13px] font-semibold text-ink shadow-card active:scale-[0.98] disabled:opacity-60"
        >
          <Camera className="h-4 w-4 text-brand-blue" />
          {scanning ? "Menganalisis..." : "Scan Foto AI"}
        </button>
        <button
          type="button"
          onClick={() => setManualOpen(true)}
          className="flex h-12 items-center justify-center gap-2 rounded-full bg-brand-orange text-[13px] font-semibold text-white active:bg-brand-orangeDark"
        >
          <Plus className="h-4 w-4" />
          Tambah Manual
        </button>
      </div>

      {scanError && (
        <p role="alert" className="rounded-2xl bg-brand-redTint px-4 py-3 text-[13px] text-brand-red">
          {scanError}. Kamu tetap bisa mencatat makanan lewat Tambah Manual.
        </p>
      )}

      {/* Tercatat */}
      <section className="flex flex-col gap-3">
        <SectionTitle title={`Tercatat Hari Ini (${loggedMeals.length})`} />
        {loggedMeals.length === 0 && (
          <p className="rounded-[22px] bg-surface px-4 py-4 text-[13px] text-muted shadow-card">
            Belum ada makanan tercatat hari ini.
          </p>
        )}
        <div className="flex flex-col gap-2.5">
          {loggedMeals.map((meal) => (
            <div
              key={meal.id}
              className="flex items-center gap-3.5 rounded-[22px] bg-surface px-4 py-3.5 shadow-card"
            >
              <IconDot className="h-10 w-10 bg-brand-orangeTint text-brand-orange">
                <Utensils className="h-[18px] w-[18px]" />
              </IconDot>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-medium text-ink">{meal.name}</p>
                <p className="text-[13px] text-muted">
                  {meal.caloriesKcal} kkal · protein {Math.round(meal.proteinG)} g
                </p>
              </div>
              <button
                type="button"
                aria-label={`Hapus ${meal.name}`}
                onClick={() => onRemoveMeal(meal.id)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-canvas text-muted hover:text-brand-red"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {filteredOutMealsCount > 0 && (
        <div className="flex items-center gap-3 rounded-[22px] bg-brand-redTint p-4">
          <IconDot className="h-10 w-10 bg-surface text-brand-red">
            <Shield className="h-5 w-5" />
          </IconDot>
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-brand-red">
              {filteredOutMealsCount} menu disembunyikan Medical AI
            </p>
            <p className="truncate text-[12px] text-muted">
              Disaring karena{" "}
              {profile.medicalHistory.join(", ").toLowerCase() || "kondisi"} & alergi{" "}
              {profile.foodAllergies.join("/").toLowerCase() || "-"}.
            </p>
          </div>
        </div>
      )}

      {/* Rekomendasi */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[18px] font-semibold tracking-tight text-ink">Disarankan</h2>
          <span className="inline-flex items-center gap-1 rounded-full bg-brand-greenTint px-2.5 py-1 text-[11px] font-semibold text-brand-green">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Aman untukmu
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {safeRecommendedMeals.map((rec) => (
            <div key={rec.id} className="flex flex-col rounded-[22px] bg-surface p-4 shadow-card">
              <div className="flex items-start justify-between gap-2">
                <p className="line-clamp-2 text-[14px] font-medium leading-snug text-ink">
                  {rec.name}
                </p>
                {rec.isSpicy && (
                  <span className="shrink-0 rounded-full bg-brand-orangeTint px-2 py-0.5 text-[10px] font-semibold text-brand-orangeDark">
                    Pedas
                  </span>
                )}
              </div>
              <div className="mt-3 flex items-end justify-between">
                <div>
                  <p className="tabular-nums text-[18px] font-semibold leading-none text-ink">
                    {rec.caloriesKcal}
                    <span className="ml-1 text-[11px] font-normal text-muted">kkal</span>
                  </p>
                  <p className="mt-1 text-[12px] text-muted">
                    Protein {Math.round(rec.proteinG)} g
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Tambah ${rec.name}`}
                  onClick={() =>
                    onAddMeal({
                      name: rec.name,
                      caloriesKcal: rec.caloriesKcal,
                      proteinG: rec.proteinG,
                      safetyStatus: "safe",
                    })
                  }
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-orange text-white"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {visionResult && (
        <Sheet title="Hasil Food Vision AI" onClose={() => setVisionResult(null)}>
          <p className="text-[18px] font-semibold text-ink">{visionResult.food_name}</p>
          <p className="mt-1 text-[13px] text-muted">
            {visionResult.calories_kcal} kkal · Protein {visionResult.protein_g} g
            {visionResult.estimated_portion ? ` · ${visionResult.estimated_portion}` : ""}
          </p>
          <p className="mt-2 text-[11px] leading-snug text-muted">
            Estimasi dari foto bisa meleset. Periksa kembali sebelum dicatat. Bukan saran medis.
          </p>
          {visionResult.medical_warning && (
            <div
              className={`mt-3 rounded-2xl p-3 text-[13px] ${
                visionResult.medical_safety_status === "safe"
                  ? "bg-brand-greenTint text-brand-green"
                  : "bg-brand-redTint text-brand-red"
              }`}
            >
              {visionResult.medical_warning}
            </div>
          )}
          <div className="mt-5 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setVisionResult(null)}
              className="h-12 rounded-full bg-canvas text-sm font-semibold text-ink"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={() => {
                onAddMeal({
                  name: visionResult.food_name,
                  caloriesKcal: Math.round(visionResult.calories_kcal),
                  proteinG: Number(visionResult.protein_g) || 0,
                  safetyStatus: visionResult.medical_safety_status,
                });
                setVisionResult(null);
              }}
              className="h-12 rounded-full bg-brand-orange text-sm font-semibold text-white"
            >
              Catat hari ini
            </button>
          </div>
        </Sheet>
      )}

      {manualOpen && (
        <Sheet title="Tambah menu manual" onClose={() => setManualOpen(false)}>
          <form onSubmit={handleManualSubmit} className="space-y-3">
            <input
              type="text"
              value={manualName}
              onChange={(e) => setManualName(e.target.value)}
              placeholder="Nama makanan"
              className={inputClass}
            />
            <input
              type="number"
              value={manualCal}
              onChange={(e) => setManualCal(e.target.value)}
              placeholder="Kalori (kkal)"
              className={inputClass}
            />
            <input
              type="number"
              value={manualProt}
              onChange={(e) => setManualProt(e.target.value)}
              placeholder="Protein (g)"
              className={inputClass}
            />
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setManualOpen(false)}
                className="h-12 rounded-full bg-canvas text-sm font-semibold text-ink"
              >
                Batal
              </button>
              <button
                type="submit"
                className="h-12 rounded-full bg-brand-orange text-sm font-semibold text-white"
              >
                Tambah
              </button>
            </div>
          </form>
        </Sheet>
      )}
    </div>
  );
}

function Bar({
  label,
  value,
  pct,
  color,
}: {
  label: string;
  value: string;
  pct: number;
  color: string;
}) {
  return (
    <div>
      <div className="mb-1.5 flex justify-between text-[13px]">
        <span className="text-muted">{label}</span>
        <span className="tabular-nums font-semibold text-ink">{value}</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-canvas">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/** Kartu gelap berisi batang kalori tiap menu (gaya kartu "Distance"). */
function MealBarsCard({ meals, targetCalories }: { meals: MealLog[]; targetCalories: number }) {
  const items = meals.slice(-4);
  const slots: (MealLog | null)[] = [...items, ...Array(4 - items.length).fill(null)];
  const max = Math.max(1, targetCalories * 0.4, ...items.map((m) => m.caloriesKcal));
  const perMeal = targetCalories / 4;
  const topIdx = items.length
    ? items.reduce((best, m, i) => (m.caloriesKcal > items[best].caloriesKcal ? i : best), 0)
    : -1;
  const barArea = 190;
  const scale = (kcal: number) => (kcal / max) * (barArea - 30);

  return (
    <div className="rounded-[26px] bg-ink p-5 text-white">
      <div className="flex items-center justify-between">
        <span className="text-[16px] font-semibold">Kalori per menu</span>
        <span className="text-[13px] text-white/70">Hari ini</span>
      </div>

      <div className="mt-4 grid grid-cols-4 gap-2.5">
        {slots.map((m, i) => (
          <span key={m?.id ?? `e${i}`} className="truncate text-center text-[12px] text-white/70">
            {m ? m.name : `Menu ${i + 1}`}
          </span>
        ))}
      </div>
      <div className="relative mt-3 grid grid-cols-4 gap-2.5" style={{ height: barArea }}>
        <div
          className="pointer-events-none absolute inset-x-0 z-10 border-t border-dashed border-white/50"
          style={{ bottom: scale(perMeal) }}
        />
        {slots.map((m, i) => {
          if (!m) {
            return (
              <div key={`e${i}`} className="flex items-end justify-center rounded-2xl bg-white/[0.06] pb-3 text-[11px] text-white/35">
                Kosong
              </div>
            );
          }
          const h = Math.max(36, scale(m.caloriesKcal));
          const top = i === topIdx && items.length > 1;
          return (
            <div key={m.id} className="relative flex flex-col justify-end rounded-2xl bg-white/[0.06]">
              {top && (
                <span
                  className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-brand-orange/25 px-2 py-0.5 text-[10px] font-semibold text-brand-orange"
                  style={{ bottom: h + 8 }}
                >
                  Tertinggi
                </span>
              )}
              <div
                className={`relative rounded-2xl ${top || items.length === 1 ? "bg-brand-orange" : "bg-[#2a3a52]"}`}
                style={{ height: h }}
              >
                <span
                  className={`absolute left-1.5 top-2 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    top || items.length === 1 ? "bg-white text-ink" : "bg-brand-orange text-white"
                  }`}
                >
                  {m.caloriesKcal}
                </span>
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-[11px] text-white/60">Garis putus-putus: jatah ideal per makan ({Math.round(perMeal)} kkal)</p>
    </div>
  );
}
function Sheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 sm:items-center sm:p-4">
      <div className="pb-safe w-full max-w-md rounded-t-[28px] bg-surface p-5 sm:max-w-sm sm:rounded-[28px]">
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-border sm:hidden" />
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-[17px] font-semibold text-ink">{title}</h3>
          <button
            type="button"
            aria-label="Tutup"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-canvas text-muted hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
