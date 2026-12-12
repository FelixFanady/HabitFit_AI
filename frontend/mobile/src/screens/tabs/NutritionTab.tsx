import { useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  Leaf,
  Plus,
  Shield,
  Trash2,
  X,
} from "lucide-react";
import { CalorieRingSvg, FlatCard } from "../../components/ui";
import type {
  FoodVisionResult,
  MealLog,
  RecommendedMeal,
  UserProfile,
} from "../../types/habitfit";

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
}: {
  profile: UserProfile;
  targetCalories: number;
  consumedCalories: number;
  targetProteinG: number;
  consumedProtein: number;
  loggedMeals: MealLog[];
  safeRecommendedMeals: RecommendedMeal[];
  filteredOutMealsCount: number;
  onAddMeal: (meal: Omit<MealLog, "id">) => void;
  onRemoveMeal: (id: string) => void;
  onScanPhoto: (file: File) => Promise<FoodVisionResult>;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [scanning, setScanning] = useState(false);
  const [visionResult, setVisionResult] = useState<FoodVisionResult | null>(null);
  const [manualOpen, setManualOpen] = useState(false);

  const [manualName, setManualName] = useState("");
  const [manualCal, setManualCal] = useState("350");
  const [manualProt, setManualProt] = useState("20");

  const calPct =
    targetCalories > 0 ? Math.min(100, Math.round((consumedCalories / targetCalories) * 100)) : 0;
  const protPct =
    targetProteinG > 0 ? Math.min(100, Math.round((consumedProtein / targetProteinG) * 100)) : 0;
  const proteinGap = Math.max(0, Math.round(targetProteinG - consumedProtein));

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanning(true);
    try {
      const res = await onScanPhoto(file);
      setVisionResult(res);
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
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-[24px] font-bold tracking-tight text-ink">Nutrisi</h1>
        <p className="text-xs text-muted">
          Menu dipantau Medical AI sesuai alergi dan kondisimu.
        </p>
      </div>

      <FlatCard>
        <div className="flex items-center justify-between">
          <span className="text-sm font-bold text-ink">Ringkasan hari ini</span>
          <span className="rounded-full bg-brand-blueTint px-2.5 py-0.5 text-[10px] font-semibold text-brand-blue">
            Target Harian
          </span>
        </div>

        <div className="mt-3.5 flex items-center gap-4">
          <CalorieRingSvg
            consumed={consumedCalories}
            target={targetCalories}
            size={104}
            subLabel={`dari ${targetCalories} kkal`}
          />
          <div className="min-w-0 flex-1 space-y-3">
            <div>
              <div className="mb-1 flex justify-between text-xs font-semibold">
                <span>Protein</span>
                <span className="tabular-nums text-brand-blue">
                  {Math.round(consumedProtein)} / {Math.round(targetProteinG)} g
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-brand-blueTint">
                <div
                  className="h-full rounded-full bg-brand-blue"
                  style={{ width: `${protPct}%` }}
                />
              </div>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs font-semibold">
                <span>Kalori harian</span>
                <span className="tabular-nums text-brand-orange">{calPct}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-brand-blueTint">
                <div
                  className="h-full rounded-full bg-brand-orange"
                  style={{ width: `${calPct}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="mt-3.5 flex items-start gap-2.5 rounded-[10px] bg-brand-blueTint p-2.5">
          <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface text-brand-green">
            <Leaf className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-bold text-brand-blue">Nutrition AI</span>
            <p className="text-xs leading-snug text-ink">
              Protein masih kurang {proteinGap} g. Pilihan aman:{" "}
              <span className="font-semibold">salad ayam (28 g)</span>.
            </p>
          </div>
        </div>
      </FlatCard>

      <FlatCard>
        <div className="flex items-center justify-between pb-2">
          <span className="text-sm font-bold text-ink">Tercatat hari ini</span>
          <span className="text-[11px] text-muted">{loggedMeals.length} menu</span>
        </div>

        <div className="divide-y divide-border">
          {loggedMeals.map((meal) => (
            <div key={meal.id} className="flex items-center justify-between py-2.5">
              <div className="min-w-0 pr-2">
                <p className="truncate text-sm font-bold text-ink">{meal.name}</p>
                <p className="text-xs text-muted">
                  {meal.caloriesKcal} kkal · protein {Math.round(meal.proteinG)} g
                </p>
              </div>
              <button
                type="button"
                aria-label={`Hapus ${meal.name}`}
                onClick={() => onRemoveMeal(meal.id)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-canvas text-muted hover:text-brand-red"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handleFileChange}
        />

        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={scanning}
            onClick={() => fileInputRef.current?.click()}
            className="flex h-11 items-center justify-center gap-1.5 rounded-[10px] border border-border bg-surface text-xs font-semibold text-ink active:bg-canvas disabled:opacity-60"
          >
            <Camera className="h-4 w-4 text-brand-blue" />
            {scanning ? "Menganalisis..." : "Scan Foto AI"}
          </button>
          <button
            type="button"
            onClick={() => setManualOpen(true)}
            className="flex h-11 items-center justify-center gap-1.5 rounded-[10px] bg-brand-orangeTint text-xs font-semibold text-brand-orange"
          >
            <Plus className="h-4 w-4" />
            Tambah Manual
          </button>
        </div>
      </FlatCard>

      {filteredOutMealsCount > 0 && (
        <div className="flex items-center gap-3 rounded-[14px] border border-brand-red/30 bg-brand-redTint p-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface text-brand-red">
            <Shield className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-brand-red">
              {filteredOutMealsCount} menu disembunyikan Medical AI
            </p>
            <p className="truncate text-[11px] text-muted">
              Disaring karena{" "}
              {profile.medicalHistory.join(", ").toLowerCase() || "kondisi"} & alergi{" "}
              {profile.foodAllergies.join("/").toLowerCase() || "-"}.
            </p>
          </div>
        </div>
      )}

      <FlatCard>
        <div className="flex items-center justify-between pb-2">
          <span className="text-sm font-bold text-ink">Disarankan untukmu</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-brand-greenTint px-2.5 py-0.5 text-[10px] font-semibold text-brand-green">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Aman untukmu
          </span>
        </div>

        <div className="divide-y divide-border">
          {safeRecommendedMeals.map((rec) => (
            <div key={rec.id} className="flex items-center justify-between py-2.5">
              <div className="min-w-0 pr-2">
                <div className="flex items-center gap-1.5">
                  <p className="truncate text-sm font-semibold text-ink">{rec.name}</p>
                  {rec.isSpicy && (
                    <span className="shrink-0 rounded bg-brand-orangeTint px-1.5 py-0.5 text-[10px] font-semibold text-brand-orangeDark">
                      Pedas
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted">
                  {rec.caloriesKcal} kkal · protein {Math.round(rec.proteinG)} g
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
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-orangeTint text-brand-orange"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </FlatCard>

      {visionResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4">
          <div className="w-full max-w-sm rounded-[14px] border border-border bg-surface p-4">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-base font-bold text-ink">Hasil Food Vision AI</h3>
              <button
                type="button"
                onClick={() => setVisionResult(null)}
                className="text-muted hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-base font-bold text-ink">{visionResult.food_name}</p>
            <p className="mt-1 text-xs text-muted">
              {visionResult.calories_kcal} kkal · Protein {visionResult.protein_g} g
              {visionResult.estimated_portion ? ` · ${visionResult.estimated_portion}` : ""}
            </p>
            {visionResult.medical_warning && (
              <div
                className={`mt-3 rounded-lg p-2.5 text-xs ${
                  visionResult.medical_safety_status === "safe"
                    ? "bg-brand-greenTint text-brand-green"
                    : "bg-brand-redTint text-brand-red"
                }`}
              >
                {visionResult.medical_warning}
              </div>
            )}
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setVisionResult(null)}
                className="h-11 rounded-[10px] border border-border text-sm font-semibold text-ink"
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
                className="h-11 rounded-[10px] bg-brand-orange text-sm font-bold text-white"
              >
                Catat hari ini
              </button>
            </div>
          </div>
        </div>
      )}

      {manualOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4">
          <div className="w-full max-w-sm rounded-[14px] border border-border bg-surface p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold text-ink">Tambah menu manual</h3>
              <button
                type="button"
                onClick={() => setManualOpen(false)}
                className="text-muted hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleManualSubmit} className="space-y-3">
              <input
                type="text"
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                placeholder="Nama makanan"
                className="h-11 w-full rounded-[10px] border border-border px-3 text-sm outline-none focus:border-brand-orange"
              />
              <input
                type="number"
                value={manualCal}
                onChange={(e) => setManualCal(e.target.value)}
                placeholder="Kalori (kkal)"
                className="h-11 w-full rounded-[10px] border border-border px-3 text-sm outline-none focus:border-brand-orange"
              />
              <input
                type="number"
                value={manualProt}
                onChange={(e) => setManualProt(e.target.value)}
                placeholder="Protein (g)"
                className="h-11 w-full rounded-[10px] border border-border px-3 text-sm outline-none focus:border-brand-orange"
              />
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setManualOpen(false)}
                  className="h-11 rounded-[10px] border border-border text-sm font-semibold text-ink"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-11 rounded-[10px] bg-brand-orange text-sm font-bold text-white"
                >
                  Tambah
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
