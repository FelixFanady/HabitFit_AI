import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChefHat,
  Clock,
  Flame,
  Image as ImageIcon,
  Leaf,
  Loader2,
  MessageCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
  Utensils,
  X,
  XCircle,
} from "lucide-react";
import { ShibaMascot } from "../../components/ShibaMascot";
import { splitIngredients } from "../../lib/coach";
import { YouTubeButton } from "../../components/YouTubeButton";
import { CalorieRingSvg, FlatCard, IconDot, MedicalDisclaimer, SectionTitle } from "../../components/ui";
import type {
  AiPlan,
  FoodVisionResult,
  MealLog,
  MealSuggestion,
  MealType,
  PantryResult,
  UserProfile,
} from "../../types/habitfit";

const MEAL_TYPES: MealType[] = ["Sarapan", "Makan siang", "Makan malam", "Camilan"];

export function mealTypeForHour(hour: number): MealType {
  if (hour < 10) return "Sarapan";
  if (hour < 15) return "Makan siang";
  if (hour < 18) return "Camilan";
  return "Makan malam";
}

const SCAN_STEPS = [
  "Mengenali makanan...",
  "Menghitung kalori dan gizi...",
  "Memeriksa alergi dan kondisimu...",
];

const SAFETY_STYLE = {
  safe: { label: "Aman untukmu", box: "bg-brand-greenTint text-brand-green", Icon: CheckCircle2 },
  caution: { label: "Perlu hati-hati", box: "bg-brand-orangeTint text-brand-orangeDark", Icon: AlertTriangle },
  veto: { label: "Tidak disarankan", box: "bg-brand-redTint text-brand-red", Icon: ShieldAlert },
} as const;

type MealInput = Omit<MealLog, "id" | "loggedDate">;

export function NutritionTab({
  profile,
  aiPlan,
  targetCalories,
  consumedCalories,
  targetProteinG,
  consumedProtein,
  loggedMeals,
  suggestedMeals,
  onAddMeal,
  onRemoveMeal,
  onScanPhoto,
  onOpenProfile,
  onReplan,
  dailyMealsFresh = false,
  dailyMealsStatus = "idle",
  onEnsureDailyMeals,
  onSuggestFromPantry,
  onAskAi,
}: {
  /** Siapkan Menu: saran masakan dari foto isi dapur atau bahan yang diketik. */
  onSuggestFromPantry?: (input: PantryInput) => Promise<PantryResult>;
  onAskAi?: (prompt: string) => void;
  /** Saran menu sudah menu harian dari Nutrition AI untuk hari ini. */
  dailyMealsFresh?: boolean;
  dailyMealsStatus?: "idle" | "loading" | "error";
  /** Minta menu hari ini ke Nutrition AI (sekali per hari). `force` membuat menu baru. */
  onEnsureDailyMeals?: (force?: boolean) => void;
  profile: UserProfile;
  aiPlan: AiPlan | null;
  targetCalories: number;
  consumedCalories: number;
  targetProteinG: number;
  consumedProtein: number;
  loggedMeals: MealLog[];
  suggestedMeals: MealSuggestion[];
  onAddMeal: (meal: MealInput) => void;
  onRemoveMeal: (id: string) => void;
  onScanPhoto: (file: File) => Promise<FoodVisionResult>;
  onOpenProfile: () => void;
  onReplan: () => void;
}) {
  const cameraRef = useRef<HTMLInputElement | null>(null);
  const galleryRef = useRef<HTMLInputElement | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanStep, setScanStep] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [visionResult, setVisionResult] = useState<FoodVisionResult | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [manualOpen, setManualOpen] = useState(false);

  const calPct =
    targetCalories > 0 ? Math.min(100, Math.round((consumedCalories / targetCalories) * 100)) : 0;
  const protPct =
    targetProteinG > 0 ? Math.min(100, Math.round((consumedProtein / targetProteinG) * 100)) : 0;
  const remainingCalories = targetCalories - consumedCalories;
  const consumedCarbs = loggedMeals.reduce((sum, m) => sum + (m.carbsG ?? 0), 0);
  const consumedFat = loggedMeals.reduce((sum, m) => sum + (m.fatG ?? 0), 0);
  const proteinGap = Math.max(0, Math.round(targetProteinG - consumedProtein));
  const topProteinPick = [...suggestedMeals].sort((a, b) => b.proteinG - a.proteinG)[0];

  // Menu harian diminta saat tab dibuka. Store yang memastikan hanya sekali per hari.
  const ensureRef = useRef(onEnsureDailyMeals);
  ensureRef.current = onEnsureDailyMeals;
  useEffect(() => {
    ensureRef.current?.();
  }, []);
  const mealsLoading = dailyMealsStatus === "loading";

  // Makanan terbaru tampil paling atas. Hanya makanan yang baru ditambah saat tab terbuka
  // yang diberi animasi masuk; daftar awal saat tab dibuka tampil langsung tanpa animasi.
  const loggedNewestFirst = [...loggedMeals].reverse();
  // Kelas animasi tetap menempel pada makanan baru; CSS animation hanya berjalan sekali saat
  // elemennya pertama kali dipasang (key = id), jadi re-render tidak memutarnya ulang.
  const initialMealIds = useRef<Set<string> | null>(null);
  if (initialMealIds.current === null) {
    initialMealIds.current = new Set(loggedMeals.map((m) => m.id));
  }
  const loggedBoxRef = useRef<HTMLDivElement | null>(null);
  const newestMealId = loggedMeals[loggedMeals.length - 1]?.id;
  const prevNewestId = useRef(newestMealId);
  useEffect(() => {
    if (newestMealId && newestMealId !== prevNewestId.current) {
      // Gulir kotak ke atas supaya makanan yang baru masuk langsung terlihat.
      loggedBoxRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    }
    prevNewestId.current = newestMealId;
  }, [newestMealId]);

  // Ganti teks langkah selama analisis agar pengguna tahu proses sedang berjalan.
  useEffect(() => {
    if (!scanning) return;
    setScanStep(0);
    const timer = setInterval(() => setScanStep((s) => Math.min(s + 1, SCAN_STEPS.length - 1)), 1800);
    return () => clearInterval(timer);
  }, [scanning]);

  // Bebaskan URL pratinjau saat diganti atau komponen ditutup.
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setScanError("File harus berupa gambar.");
      return;
    }
    setScanError(null);
    setVisionResult(null);
    setPreviewUrl(URL.createObjectURL(file));
    setScanning(true);
    try {
      setVisionResult(await onScanPhoto(file));
    } catch (error) {
      setScanError(error instanceof Error ? error.message : "Foto belum bisa dianalisis.");
      setPreviewUrl(null);
    } finally {
      setScanning(false);
    }
  };

  const closeResult = () => {
    setVisionResult(null);
    setPreviewUrl(null);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[15px] text-ink/80">Halo, {profile.displayName}!</p>
          <h1 className="text-[20px] font-semibold tracking-tight text-ink">Nutrisi</h1>
        </div>
        <button
          type="button"
          aria-label="Profil"
          onClick={onOpenProfile}
          className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-brand-orange to-brand-orangeDark text-xl font-semibold text-white ring-4 ring-surface"
        >
          {profile.displayName.charAt(0).toUpperCase() || "H"}
        </button>
      </div>

      {/* Target harian */}
      <FlatCard data-tour="nutri-target" className="p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-[17px] font-semibold tracking-tight text-ink">Target harian</h2>
            <p className="mt-0.5 text-[12px] text-muted">
              {remainingCalories >= 0
                ? `Sisa ${remainingCalories.toLocaleString("id-ID")} kkal lagi hari ini`
                : `Melebihi ${Math.abs(remainingCalories).toLocaleString("id-ID")} kkal dari target`}
            </p>
          </div>
          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
              remainingCalories < 0
                ? "bg-brand-orangeTint text-brand-orangeDark"
                : calPct >= 85
                  ? "bg-brand-greenTint text-brand-green"
                  : "bg-canvas text-muted"
            }`}
          >
            <Flame className="h-3 w-3" aria-hidden />
            {calPct}% · Hari ini
          </span>
        </div>

        <div className="mt-4 flex items-center gap-5">
          <CalorieRingSvg
            consumed={consumedCalories}
            target={targetCalories}
            size={116}
            subLabel={`dari ${targetCalories.toLocaleString("id-ID")} kkal`}
          />
          <div className="min-w-0 flex-1 space-y-3.5">
            <Bar
              label="Protein"
              value={`${Math.round(consumedProtein)} / ${Math.round(targetProteinG)} g`}
              pct={protPct}
              color="bg-brand-blue"
              trackColor="bg-brand-blueTint"
            />
            <Bar
              label="Kalori"
              value={`${calPct}%`}
              pct={calPct}
              color={remainingCalories < 0 ? "bg-brand-orangeDark" : "bg-brand-orange"}
              trackColor="bg-brand-orangeTint"
            />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2">
          <div className="rounded-2xl bg-canvas px-3 py-2">
            <p className="text-[11px] text-muted">{remainingCalories >= 0 ? "Sisa kalori" : "Kelebihan"}</p>
            <p
              className={`mt-0.5 tabular-nums text-[14px] font-semibold ${
                remainingCalories < 0 ? "text-brand-orangeDark" : "text-ink"
              }`}
            >
              {Math.abs(remainingCalories).toLocaleString("id-ID")}{" "}
              <span className="text-[11px] font-normal text-muted">kkal</span>
            </p>
          </div>
          <div className="rounded-2xl bg-canvas px-3 py-2">
            <p className="text-[11px] text-muted">Karbo</p>
            <p className="mt-0.5 tabular-nums text-[14px] font-semibold text-ink">
              {consumedCarbs > 0 ? Math.round(consumedCarbs) : "—"}
              {consumedCarbs > 0 && <span className="ml-0.5 text-[11px] font-normal text-muted">g</span>}
            </p>
          </div>
          <div className="rounded-2xl bg-canvas px-3 py-2">
            <p className="text-[11px] text-muted">Lemak</p>
            <p className="mt-0.5 tabular-nums text-[14px] font-semibold text-ink">
              {consumedFat > 0 ? Math.round(consumedFat) : "—"}
              {consumedFat > 0 && <span className="ml-0.5 text-[11px] font-normal text-muted">g</span>}
            </p>
          </div>
        </div>

        {proteinGap > 0 && topProteinPick ? (
          <div className="mt-4 flex items-center gap-3 rounded-2xl border border-brand-green/20 bg-brand-greenTint p-3">
            <IconDot className="h-9 w-9 shrink-0 bg-surface text-brand-green shadow-card">
              <Leaf className="h-4 w-4" />
            </IconDot>
            <p className="min-w-0 flex-1 text-[12.5px] leading-snug text-ink">
              <span className="font-semibold text-brand-green">Nutrition AI: </span>
              protein kurang {proteinGap} g. Coba{" "}
              <span className="font-semibold">
                {topProteinPick.name} ({Math.round(topProteinPick.proteinG)} g)
              </span>
              .
            </p>
            <button
              type="button"
              aria-label={`Catat cepat ${topProteinPick.name}`}
              onClick={() =>
                onAddMeal({
                  name: topProteinPick.name,
                  caloriesKcal: topProteinPick.caloriesKcal,
                  proteinG: topProteinPick.proteinG,
                  safetyStatus: "safe",
                  mealType: mealTypeForHour(new Date().getHours()),
                  origin: "suggestion",
                })
              }
              className="flex h-8 shrink-0 items-center gap-1 rounded-full bg-brand-green px-3 text-[12px] font-semibold text-white active:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden />
              Catat
            </button>
          </div>
        ) : (
          targetProteinG > 0 && (
            <div className="mt-4 flex items-center gap-3 rounded-2xl border border-brand-green/20 bg-brand-greenTint p-3">
              <IconDot className="h-9 w-9 shrink-0 bg-surface text-brand-green shadow-card">
                <CheckCircle2 className="h-4 w-4" />
              </IconDot>
              <p className="text-[12.5px] leading-snug text-ink">
                <span className="font-semibold text-brand-green">Nutrition AI: </span>
                target protein harianmu ({Math.round(targetProteinG)} g) sudah tercapai!
              </p>
            </div>
          )
        )}
      </FlatCard>

      {/* Tercatat */}
      <section data-tour="nutri-logged" className="flex flex-col gap-3">
        <SectionTitle title={`Tercatat Hari Ini (${loggedMeals.length})`} />
        {/* Satu kotak dengan tinggi tetap (muat 3 makanan); sisanya di-scroll di dalam kotak.
            3 baris x 68px + 2 celah x 10px + padding 2 x 10px = 244px. */}
        <div
          role="region"
          aria-label="Daftar makanan tercatat hari ini"
          tabIndex={loggedMeals.length > 3 ? 0 : undefined}
          ref={loggedBoxRef}
          className="h-[244px] overflow-y-auto overscroll-contain rounded-[24px] bg-surface p-2.5 shadow-card"
        >
          {loggedMeals.length === 0 ? (
            <p className="flex h-full items-center justify-center px-6 text-center text-[15px] text-muted">
              Belum ada makanan tercatat hari ini.
            </p>
          ) : (
        <div className="flex flex-col gap-2.5">
          {loggedNewestFirst.map((meal) => {
            const safety = SAFETY_STYLE[meal.safetyStatus];
            const isNew = !initialMealIds.current?.has(meal.id);
            return (
              <div key={meal.id} className={isNew ? "meal-enter" : undefined}>
              <div
                className={`flex items-center gap-3.5 rounded-[16px] bg-canvas px-4 py-3.5${isNew ? " meal-enter-card" : ""}`}
              >
                <IconDot className="h-10 w-10 bg-brand-orangeTint text-brand-orange">
                  <Utensils className="h-[18px] w-[18px]" />
                </IconDot>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-medium text-ink">{meal.name}</p>
                  <p className="text-[13px] text-muted">
                    {[meal.mealType, `${meal.caloriesKcal} kkal`, `P ${Math.round(meal.proteinG)} g`]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  {meal.safetyStatus !== "safe" && (
                    <span
                      className={`mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${safety.box}`}
                    >
                      <safety.Icon className="h-3 w-3" aria-hidden />
                      {safety.label}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  aria-label={`Hapus ${meal.name}`}
                  onClick={() => onRemoveMeal(meal.id)}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface text-muted hover:text-brand-red"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              </div>
            );
          })}
        </div>
          )}
        </div>
      </section>

      {/* Disarankan Nutrition AI */}
      <section data-tour="nutri-suggest" className="flex flex-col gap-3">
        <SectionTitle
          title="Disarankan Nutrition AI"
          subtitle={
            <span className="flex items-center gap-1">
              <Sparkles className="h-3.5 w-3.5 text-brand-green" aria-hidden />
              {mealsLoading
                ? "Menyusun menu hari ini..."
                : dailyMealsFresh
                  ? "Menu baru setiap hari"
                  : "Menu dari rencanamu"}
            </span>
          }
          trailing={
          onEnsureDailyMeals && suggestedMeals.length > 0 && (
            <button
              type="button"
              onClick={() => onEnsureDailyMeals(true)}
              disabled={mealsLoading}
              aria-label="Minta menu lain ke Nutrition AI"
              className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-surface px-3.5 text-[12px] font-semibold text-ink shadow-card disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${mealsLoading ? "animate-spin" : ""}`} aria-hidden />
              Menu lain
            </button>
          )
          }
        />
        {dailyMealsStatus === "error" && (
          <p className="-mt-1 text-[12px] text-brand-orangeDark">
            Menu hari ini belum bisa dibuat AI. {suggestedMeals.length > 0 ? "Menampilkan menu dari rencanamu." : ""}
          </p>
        )}
        {mealsLoading ? (
          // Skeleton: kerangka 4 kartu menu di posisi aslinya, juga saat "Menu lain" ditekan, supaya halaman tidak meloncat saat menu datang.
          <div role="status" aria-label="Nutrition AI menyusun menu sehat untuk hari ini" className="grid grid-cols-2 gap-3">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                aria-hidden
                className="flex flex-col rounded-[24px] bg-surface p-4 shadow-card animate-pulse motion-reduce:animate-none"
              >
                <div className="mb-1.5 h-[18px] w-16 rounded-full bg-canvas" />
                <div className="h-3.5 w-full rounded-full bg-canvas" />
                <div className="mt-2 h-3.5 w-2/3 rounded-full bg-canvas" />
                <div className="mt-4 flex items-end justify-between">
                  <div>
                    <div className="h-4 w-14 rounded-full bg-canvas" />
                    <div className="mt-2 h-3 w-16 rounded-full bg-canvas" />
                  </div>
                  <div className="h-10 w-10 rounded-full bg-canvas" />
                </div>
                <div className="mt-3 h-10 w-full rounded-full bg-canvas" />
              </div>
            ))}
          </div>
        ) : suggestedMeals.length === 0 ? (
          <div className="rounded-[24px] bg-surface px-4 py-4 shadow-card">
            <p className="text-[13px] leading-relaxed text-muted">
              {aiPlan?.source === "local"
                ? "Saran menu muncul setelah konsultasi AI berhasil. Saat ini aplikasi memakai mode simulasi."
                : "Belum ada saran menu. Susun rencana agar Nutrition AI mengusulkan menu untukmu."}
            </p>
            <button
              type="button"
              onClick={onReplan}
              className="mt-3 h-11 rounded-full bg-brand-orange px-5 text-[13px] font-semibold text-white active:bg-brand-orangeDark"
            >
              Susun rencana
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {suggestedMeals.map((meal) => (
              <div key={meal.id} className="flex flex-col rounded-[24px] bg-surface p-4 shadow-card">
                {meal.mealType && (
                  <span className="mb-1.5 self-start rounded-full bg-brand-greenTint px-2 py-0.5 text-[11px] font-semibold text-brand-green">
                    {meal.mealType}
                  </span>
                )}
                <p className="line-clamp-2 min-h-[2.5rem] text-[15px] font-medium leading-snug text-ink">
                  {meal.name}
                </p>
                <div className="mt-3 flex items-end justify-between">
                  <div>
                    <p className="tabular-nums text-[17px] font-semibold leading-none text-ink">
                      {meal.caloriesKcal}
                      <span className="ml-1 text-[11px] font-normal text-muted">kkal</span>
                    </p>
                    <p className="mt-1 text-[12px] text-muted">Protein {Math.round(meal.proteinG)} g</p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Catat ${meal.name}`}
                    onClick={() =>
                      onAddMeal({
                        name: meal.name,
                        caloriesKcal: meal.caloriesKcal,
                        proteinG: meal.proteinG,
                        safetyStatus: "safe",
                        mealType: meal.mealType ?? mealTypeForHour(new Date().getHours()),
                        origin: "suggestion",
                      })
                    }
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-orange text-white active:bg-brand-orangeDark"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
                <YouTubeButton
                  query={meal.youtubeQuery ?? `resep ${meal.name}`}
                  ariaLabel={`Video cara memasak ${meal.name} di YouTube`}
                  className="mt-3 flex h-10 items-center justify-center gap-1.5 rounded-full bg-brand-redTint text-[12px] font-semibold text-brand-red active:bg-brand-red/20"
                >
                  <PlayCircle className="h-4 w-4" aria-hidden />
                  Cara masak
                </YouTubeButton>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Catat makanan */}
      <section aria-label="Catat makanan" data-tour="nutri-log" className="rounded-[24px] bg-surface p-5 shadow-card">
        {scanning || (previewUrl && !visionResult) ? (
          <div role="status" aria-live="polite" className="flex items-center gap-4">
            {previewUrl && (
              <img
                src={previewUrl}
                alt="Foto makanan yang dianalisis"
                className="h-24 w-24 shrink-0 rounded-2xl object-cover"
              />
            )}
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-[15px] font-semibold text-ink">
                <Loader2 className="h-4 w-4 animate-spin text-brand-orange" aria-hidden />
                Menganalisis foto
              </p>
              <p className="mt-1 text-[13px] text-muted">{SCAN_STEPS[scanStep]}</p>
              <div className="mt-3 h-1.5 w-40 max-w-full overflow-hidden rounded-full bg-canvas">
                <div
                  className="h-full rounded-full bg-brand-orange transition-all duration-700"
                  style={{ width: `${((scanStep + 1) / SCAN_STEPS.length) * 100}%` }}
                />
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-start gap-3">
              <IconDot className="h-11 w-11 bg-brand-orangeTint text-brand-orange">
                <Camera className="h-5 w-5" />
              </IconDot>
              <div className="min-w-0">
                <h2 className="text-[17px] font-semibold tracking-tight text-ink">Scan Foto AI</h2>
                <p className="mt-0.5 text-[13px] leading-snug text-muted">
                  Foto makananmu, AI memperkirakan kalori dan gizi, lalu memeriksa keamanannya untukmu.
                </p>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => cameraRef.current?.click()}
                className="flex h-12 items-center justify-center gap-2 rounded-full bg-brand-orange text-[15px] font-semibold text-white active:bg-brand-orangeDark"
              >
                <Camera className="h-4 w-4" aria-hidden />
                Kamera
              </button>
              <button
                type="button"
                onClick={() => galleryRef.current?.click()}
                className="flex h-12 items-center justify-center gap-2 rounded-full bg-canvas text-[15px] font-semibold text-ink active:bg-border"
              >
                <ImageIcon className="h-4 w-4" aria-hidden />
                Galeri
              </button>
            </div>
            <div className="my-4 flex items-center gap-3 text-[12px] text-muted">
              <span className="h-px flex-1 bg-border" />
              atau
              <span className="h-px flex-1 bg-border" />
            </div>
            <button
              type="button"
              onClick={() => setManualOpen(true)}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-full border border-border bg-surface text-[15px] font-semibold text-ink active:bg-canvas"
            >
              <Plus className="h-4 w-4" aria-hidden />
              Tambah manual
            </button>
          </>
        )}
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          aria-label="Ambil foto makanan"
          onChange={handleFile}
        />
        <input
          ref={galleryRef}
          type="file"
          accept="image/*"
          className="hidden"
          aria-label="Pilih foto makanan dari galeri"
          onChange={handleFile}
        />
        {scanError && (
          <p role="alert" className="mt-4 rounded-2xl bg-brand-redTint px-4 py-3 text-[13px] text-brand-red">
            {scanError}. Kamu tetap bisa mencatat lewat Tambah manual.
          </p>
        )}
      </section>

      {/* Siapkan menu dari isi dapur */}
      <PantryPlanner onSuggest={onSuggestFromPantry} onAddMeal={onAddMeal} />

      <MedicalDisclaimer />

      {visionResult && (
        <Sheet title="Hasil Scan Foto AI" onClose={closeResult}>
          <ScanResult
            result={visionResult}
            previewUrl={previewUrl}
            onRetake={() => {
              closeResult();
              cameraRef.current?.click();
            }}
            onSave={() => {
              onAddMeal({
                name: visionResult.food_name,
                caloriesKcal: Math.round(visionResult.calories_kcal),
                proteinG: Number(visionResult.protein_g) || 0,
                carbsG: Number(visionResult.carbs_g) || undefined,
                fatG: Number(visionResult.fat_g) || undefined,
                safetyStatus: visionResult.medical_safety_status,
                mealType: mealTypeForHour(new Date().getHours()),
                origin: "scan",
              });
              closeResult();
            }}
            onAskAi={
              onAskAi
                ? () => {
                    const ingredientsText = (visionResult.detected_ingredients ?? []).join(", ");
                    const prompt = [
                      `Aku baru saja scan makanan: ${visionResult.food_name}`,
                      visionResult.estimated_portion ? `(porsi: ${visionResult.estimated_portion})` : "",
                      `dengan estimasi ${Math.round(visionResult.calories_kcal)} kkal, protein ${visionResult.protein_g ?? 0} g, karbo ${visionResult.carbs_g ?? 0} g, lemak ${visionResult.fat_g ?? 0} g.`,
                      ingredientsText ? `Bahan terdeteksi: ${ingredientsText}.` : "",
                      visionResult.medical_warning ? `Catatan keamanan: ${visionResult.medical_warning}.` : "",
                      "Jelaskan detail gizinya, apakah cocok untuk target dan kondisi kesehatanku hari ini, serta saran porsi atau pelengkapnya?",
                    ]
                      .filter(Boolean)
                      .join(" ");
                    closeResult();
                    onAskAi(prompt);
                  }
                : undefined
            }
          />
        </Sheet>
      )}

      {manualOpen && (
        <Sheet title="Tambah makanan" onClose={() => setManualOpen(false)}>
          <ManualForm
            onCancel={() => setManualOpen(false)}
            onSubmit={(meal) => {
              onAddMeal(meal);
              setManualOpen(false);
            }}
          />
        </Sheet>
      )}
    </div>
  );
}

type PantryInput = { file?: File | null; ingredients: string[] };

const PANTRY_STEPS = [
  "Mengenali bahan di dapurmu...",
  "Mencari menu yang aman untukmu...",
  "Menghitung gizi tiap menu...",
];

/**
 * Siapkan Menu: pengguna memfoto isi dapur/kulkas atau mengetik bahan, lalu Nutrition AI
 * menyarankan menu yang bisa dimasak dari bahan itu (aman untuk alergi dan kondisinya).
 */
function PantryPlanner({
  onSuggest,
  onAddMeal,
}: {
  onSuggest?: (input: PantryInput) => Promise<PantryResult>;
  onAddMeal: (meal: MealInput) => void;
}) {
  const cameraRef = useRef<HTMLInputElement | null>(null);
  const galleryRef = useRef<HTMLInputElement | null>(null);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PantryResult | null>(null);
  const [ingredients, setIngredients] = useState<string[]>([]);
  const [editing, setEditing] = useState(false);
  const [extra, setExtra] = useState("");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [logged, setLogged] = useState<Set<string>>(new Set());
  // Permintaan terakhir, agar tombol "Coba lagi" tidak perlu memfoto ulang.
  const lastInput = useRef<PantryInput | null>(null);

  useEffect(() => {
    return () => {
      if (photoUrl) URL.revokeObjectURL(photoUrl);
    };
  }, [photoUrl]);

  // Teks langkah berganti selama menunggu agar pengguna tahu AI sedang bekerja.
  useEffect(() => {
    if (!loading) return;
    setStep(0);
    const timer = setInterval(() => setStep((s) => Math.min(s + 1, PANTRY_STEPS.length - 1)), 2200);
    return () => clearInterval(timer);
  }, [loading]);

  const run = async (input: PantryInput) => {
    if (!onSuggest || loading) return;
    lastInput.current = input;
    setLoading(true);
    setError(null);
    try {
      const next = await onSuggest(input);
      setResult(next);
      setIngredients(next.ingredients.length > 0 ? next.ingredients : input.ingredients);
      setLogged(new Set());
      setEditing(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Menu belum bisa disarankan.");
    } finally {
      setLoading(false);
    }
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("File harus berupa gambar.");
      return;
    }
    setPhotoUrl(URL.createObjectURL(file));
    void run({ file, ingredients: splitIngredients(text) });
  };

  const typed = splitIngredients(text);
  const close = () => {
    setResult(null);
    setPhotoUrl(null);
    setEditing(false);
  };
  const merged = (list: string[], more: string[]) => [
    ...list,
    ...more.filter((m) => !list.some((p) => p.toLowerCase() === m.toLowerCase())),
  ];
  const addExtra = () => {
    const more = splitIngredients(extra);
    if (more.length === 0) return;
    setIngredients((prev) => merged(prev, more));
    setExtra("");
  };
  const searchAgain = () => {
    const all = merged(ingredients, splitIngredients(extra));
    if (all.length === 0) return;
    setExtra("");
    setPhotoUrl(null);
    void run({ ingredients: all });
  };
  const logMeal = (meal: PantryResult["meals"][number]) => {
    onAddMeal({
      name: meal.name,
      caloriesKcal: meal.caloriesKcal,
      proteinG: meal.proteinG,
      safetyStatus: "safe",
      mealType: mealTypeForHour(new Date().getHours()),
      origin: "suggestion",
    });
    setLogged((prev) => new Set(prev).add(meal.id));
    try {
      navigator.vibrate?.(30);
    } catch {
      // Perangkat tanpa getar.
    }
  };
  // Kolom teks 16px: di iPhone, kolom di bawah 16px membuat layar otomatis memperbesar saat diketuk.
  const fieldClass =
    "h-12 w-full rounded-2xl bg-canvas px-4 text-base text-ink outline-none ring-1 ring-transparent placeholder:text-muted/70 focus:ring-brand-green";

  return (
    <section aria-label="Siapkan menu" data-tour="nutri-pantry" className="rounded-[24px] bg-surface p-5 shadow-card">
      {loading && !result ? (
        <div role="status" aria-live="polite" className="flex items-center gap-4">
          {photoUrl ? (
            <img src={photoUrl} alt="Foto isi dapur" className="h-20 w-20 shrink-0 rounded-2xl object-cover" />
          ) : (
            <ShibaMascot pose="analyzing_data" size={80} className="shrink-0" />
          )}
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 text-[15px] font-semibold text-ink">
              <Loader2 className="h-4 w-4 animate-spin text-brand-green" aria-hidden />
              Menyiapkan menu
            </p>
            <p className="mt-1 text-[13px] text-muted">{PANTRY_STEPS[step]}</p>
            <div className="mt-3 h-1.5 w-full max-w-[180px] overflow-hidden rounded-full bg-canvas">
              <div
                className="h-full rounded-full bg-brand-green transition-all duration-700"
                style={{ width: `${((step + 1) / PANTRY_STEPS.length) * 100}%` }}
              />
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="flex items-start gap-3">
            <IconDot className="h-11 w-11 bg-brand-greenTint text-brand-green">
              <ChefHat className="h-5 w-5" />
            </IconDot>
            <div className="min-w-0">
              <h2 className="text-[17px] font-semibold tracking-tight text-ink">Siapkan Menu</h2>
              <p className="mt-0.5 text-[13px] leading-snug text-muted">
                Foto isi kulkas atau ketik bahannya, AI carikan menu yang bisa kamu masak.
              </p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={!onSuggest}
              onClick={() => cameraRef.current?.click()}
              className="flex h-12 items-center justify-center gap-2 rounded-full bg-brand-green text-[15px] font-semibold text-white active:opacity-90 disabled:opacity-50"
            >
              <Camera className="h-4 w-4" aria-hidden />
              Foto dapur
            </button>
            <button
              type="button"
              disabled={!onSuggest}
              onClick={() => galleryRef.current?.click()}
              className="flex h-12 items-center justify-center gap-2 rounded-full bg-canvas text-[15px] font-semibold text-ink active:bg-border disabled:opacity-50"
            >
              <ImageIcon className="h-4 w-4" aria-hidden />
              Galeri
            </button>
          </div>
          <div className="my-4 flex items-center gap-3 text-[12px] text-muted">
            <span className="h-px flex-1 bg-border" />
            atau ketik bahan
            <span className="h-px flex-1 bg-border" />
          </div>
          <form
            className="flex flex-col gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (typed.length > 0) {
                setPhotoUrl(null);
                void run({ ingredients: typed });
              }
            }}
          >
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={300}
              autoComplete="off"
              autoCapitalize="none"
              enterKeyHint="search"
              aria-label="Bahan yang kamu punya"
              aria-describedby="pantry-hint"
              placeholder="telur, tahu, bayam"
              className={fieldClass}
            />
            <button
              type="submit"
              disabled={!onSuggest || typed.length === 0}
              className="mt-1 h-12 w-full rounded-full bg-ink text-[15px] font-semibold text-white active:opacity-90 disabled:opacity-40"
            >
              Cari menu dari bahan ini
            </button>
          </form>
        </>
      )}
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        aria-label="Foto isi dapur"
        onChange={handleFile}
      />
      <input
        ref={galleryRef}
        type="file"
        accept="image/*"
        className="hidden"
        aria-label="Pilih foto isi dapur dari galeri"
        onChange={handleFile}
      />
      {error && !result && (
        <div role="alert" className="mt-3 flex items-center gap-3 rounded-2xl bg-brand-redTint px-4 py-3">
          <p className="min-w-0 flex-1 text-[13px] leading-snug text-brand-red">{error}</p>
          {lastInput.current && (
            <button
              type="button"
              onClick={() => lastInput.current && void run(lastInput.current)}
              className="h-10 shrink-0 rounded-full bg-surface px-4 text-[13px] font-semibold text-brand-red"
            >
              Coba lagi
            </button>
          )}
        </div>
      )}

      {result && (
        <Sheet title="Menu dari dapurmu" onClose={close}>
          {/* Ringkasan bahan: satu baris, digeser ke samping. "Ubah" membuka mode edit. */}
          <div className="flex items-center gap-3">
            {photoUrl && (
              <img src={photoUrl} alt="Foto isi dapur" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
            )}
            <p className="min-w-0 flex-1 text-[13px] text-muted">
              <span className="font-semibold text-ink">{result.meals.length} menu</span> dari {ingredients.length} bahan
            </p>
            <button
              type="button"
              aria-expanded={editing}
              onClick={() => setEditing((v) => !v)}
              className="h-10 shrink-0 rounded-full bg-canvas px-4 text-[13px] font-semibold text-ink active:bg-border"
            >
              {editing ? "Selesai" : "Ubah bahan"}
            </button>
          </div>
          <div
            role="list"
            aria-label="Bahan di dapurmu"
            className={`mt-3 flex gap-1.5 ${editing ? "flex-wrap" : "no-scrollbar -mx-5 overflow-x-auto px-5"}`}
          >
            {ingredients.map((item) =>
              editing ? (
                <button
                  key={item}
                  type="button"
                  role="listitem"
                  aria-label={`Hapus ${item}`}
                  onClick={() => setIngredients((prev) => prev.filter((p) => p !== item))}
                  className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full bg-brand-greenTint pl-3 pr-2 text-[13px] font-medium text-brand-green active:bg-brand-green/20"
                >
                  {item}
                  <X className="h-3.5 w-3.5" aria-hidden />
                </button>
              ) : (
                <span
                  key={item}
                  role="listitem"
                  className="inline-flex min-h-[32px] shrink-0 items-center rounded-full bg-brand-greenTint px-3 text-[12px] font-medium text-brand-green"
                >
                  {item}
                </span>
              )
            )}
          </div>
          {editing && (
            <form
              className="mt-3 flex flex-col gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                addExtra();
              }}
            >
              <input
                type="text"
                value={extra}
                onChange={(e) => setExtra(e.target.value)}
                autoComplete="off"
                autoCapitalize="none"
                enterKeyHint="done"
                aria-label="Tambah bahan"
                placeholder="Tambah bahan, lalu Enter"
                className={fieldClass}
              />
              <button
                type="button"
                disabled={loading || ingredients.length + splitIngredients(extra).length === 0}
                onClick={searchAgain}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-ink text-[15px] font-semibold text-white disabled:opacity-40"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden />
                {loading ? "Mencari menu..." : "Cari ulang dengan bahan ini"}
              </button>
            </form>
          )}
          {result.allergenWarnings.length > 0 && (
            <p className="mt-3 flex items-start gap-2 rounded-2xl bg-brand-redTint px-3 py-2.5 text-[12px] leading-snug text-brand-red">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              Tidak dipakai karena alergimu: {result.allergenWarnings.join(", ")}.
            </p>
          )}
          {error && (
            <p role="alert" className="mt-3 rounded-2xl bg-brand-redTint px-3 py-2.5 text-[12px] text-brand-red">
              {error}
            </p>
          )}

          <ul
            aria-busy={loading}
            className={`mt-4 flex flex-col gap-3 transition-opacity ${loading ? "pointer-events-none opacity-40" : ""}`}
          >
            {result.meals.map((meal) => {
              const done = logged.has(meal.id);
              return (
                <li key={meal.id} className="rounded-[24px] bg-canvas p-4">
                  <p className="text-[16px] font-semibold leading-snug text-ink">{meal.name}</p>
                  <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-muted">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" aria-hidden />
                      {meal.cookMinutes} mnt
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Flame className="h-3.5 w-3.5 text-brand-orange" aria-hidden />
                      {meal.caloriesKcal} kkal
                    </span>
                    <span>Protein {Math.round(meal.proteinG)} g</span>
                  </div>
                  {meal.uses.length > 0 && (
                    <p className="mt-2.5 text-[13px] leading-snug text-ink">
                      <span className="font-semibold text-brand-green">Pakai: </span>
                      {meal.uses.join(", ")}
                    </p>
                  )}
                  {meal.missing.length > 0 && (
                    <p className="mt-1 text-[13px] leading-snug text-ink">
                      <span className="font-semibold text-brand-orangeDark">Perlu beli: </span>
                      {meal.missing.join(", ")}
                    </p>
                  )}
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <YouTubeButton
                      query={meal.youtubeQuery}
                      ariaLabel={`Video cara memasak ${meal.name} di YouTube`}
                      className="flex h-11 items-center justify-center gap-1.5 rounded-full bg-brand-redTint text-[13px] font-semibold text-brand-red active:bg-brand-red/20"
                    >
                      <PlayCircle className="h-4 w-4" aria-hidden />
                      Cara masak
                    </YouTubeButton>
                    <button
                      type="button"
                      disabled={done}
                      aria-label={done ? `${meal.name} sudah dicatat` : `Catat ${meal.name}`}
                      onClick={() => logMeal(meal)}
                      className="flex h-11 items-center justify-center gap-1.5 rounded-full bg-brand-orange text-[13px] font-semibold text-white active:bg-brand-orangeDark disabled:bg-brand-green"
                    >
                      {done ? <CheckCircle2 className="h-4 w-4" aria-hidden /> : <Plus className="h-4 w-4" aria-hidden />}
                      {done ? "Tercatat" : "Catat"}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-[11px] leading-snug text-muted">
            Gizi adalah perkiraan AI. Periksa kembali bahan bila kamu punya alergi.
          </p>
        </Sheet>
      )}
    </section>
  );
}

function ScanResult({
  result,
  previewUrl,
  onRetake,
  onSave,
  onAskAi,
}: {
  result: FoodVisionResult;
  previewUrl: string | null;
  onRetake: () => void;
  onSave: () => void;
  onAskAi?: () => void;
}) {
  const isNotFood =
    result.is_food === false ||
    (Math.round(result.calories_kcal) === 0 &&
      /bukan makanan|tidak ada makanan|tidak terdeteksi makanan/i.test(
        `${result.food_name} ${result.medical_warning ?? ""} ${result.nutrition_note ?? ""}`
      ));
  const safety = SAFETY_STYLE[result.medical_safety_status] ?? SAFETY_STYLE.caution;
  const ingredients = (result.detected_ingredients ?? []).slice(0, 8);
  return (
    <div>
      {previewUrl && (
        <img
          src={previewUrl}
          alt={result.food_name}
          className="h-40 w-full rounded-2xl object-cover"
        />
      )}
      <p className="mt-4 text-[20px] font-semibold leading-tight text-ink">{result.food_name}</p>
      {result.estimated_portion && !isNotFood && (
        <p className="mt-0.5 text-[13px] text-muted">Porsi: {result.estimated_portion}</p>
      )}

      {!isNotFood && (
        <div className="mt-4 rounded-2xl bg-canvas p-4">
          <p className="tabular-nums text-[34px] font-bold leading-none text-ink">
            {Math.round(result.calories_kcal)}
            <span className="ml-1.5 text-[15px] font-medium text-muted">kkal</span>
          </p>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <Macro label="Protein" value={result.protein_g} />
            <Macro label="Karbo" value={result.carbs_g} />
            <Macro label="Lemak" value={result.fat_g} />
          </div>
        </div>
      )}

      {isNotFood ? (
        <div
          data-testid="not-food-banner"
          className="mt-3 flex items-start gap-2.5 rounded-2xl bg-brand-redTint p-3.5 text-[13px] text-brand-red"
        >
          <XCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Bukan makanan</p>
            <p className="mt-0.5 leading-snug">
              {result.medical_warning ||
                result.nutrition_note ||
                "Foto ini tidak terdeteksi sebagai makanan atau minuman. Silakan unggah foto makanan untuk analisis gizi."}
            </p>
          </div>
        </div>
      ) : (
        <div className={`mt-3 flex items-center gap-2.5 rounded-2xl p-3 text-[13px] ${safety.box}`}>
          <safety.Icon className="h-4 w-4 shrink-0 self-start mt-0.5" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{safety.label}</p>
            {result.medical_warning && <p className="mt-0.5 leading-snug">{result.medical_warning}</p>}
          </div>
          {result.medical_safety_status === "safe" && (
            <ShibaMascot pose="approved_thumbs_up" size={76} className="-my-2 shrink-0" />
          )}
        </div>
      )}

      {ingredients.length > 0 && !isNotFood && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {ingredients.map((item) => (
            <span key={item} className="rounded-full bg-canvas px-2.5 py-1 text-[11px] font-medium text-muted">
              {item}
            </span>
          ))}
        </div>
      )}
      {result.nutrition_note && !isNotFood && (
        <p className="mt-3 text-[12px] leading-snug text-muted">{result.nutrition_note}</p>
      )}
      <p className="mt-3 text-[11px] leading-snug text-muted">
        Estimasi dari foto bisa meleset. Periksa kembali sebelum dicatat. Bukan saran medis.
      </p>

      {isNotFood ? (
        <div className="mt-5">
          <button
            type="button"
            onClick={onRetake}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-brand-orange text-sm font-semibold text-white active:bg-brand-orangeDark"
          >
            <Camera className="h-4 w-4" aria-hidden />
            Foto ulang makanan
          </button>
        </div>
      ) : (
        <div className="mt-4 space-y-2.5">
          {onAskAi && (
            <button
              type="button"
              onClick={onAskAi}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-full border border-brand-blue/30 bg-brand-blueTint text-sm font-semibold text-brand-blue active:opacity-85"
            >
              <MessageCircle className="h-4 w-4" aria-hidden />
              Tanya AI untuk detail lanjutan
            </button>
          )}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onRetake}
              className="flex h-12 items-center justify-center gap-2 rounded-full bg-canvas text-sm font-semibold text-ink"
            >
              <Camera className="h-4 w-4" aria-hidden />
              Foto ulang
            </button>
            <button
              type="button"
              onClick={onSave}
              className="h-12 rounded-full bg-brand-orange text-sm font-semibold text-white active:bg-brand-orangeDark"
            >
              Catat hari ini
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Macro({ label, value }: { label: string; value?: number }) {
  const shown = typeof value === "number" && Number.isFinite(value) ? Math.round(value * 10) / 10 : "-";
  return (
    <div className="rounded-xl bg-surface px-2 py-2">
      <p className="tabular-nums text-[16px] font-semibold text-ink">
        {shown}
        {shown !== "-" && <span className="ml-0.5 text-[11px] font-normal text-muted">g</span>}
      </p>
      <p className="text-[11px] text-muted">{label}</p>
    </div>
  );
}

/** Angka opsional dari teks. Kosong dihitung 0, tidak valid dikembalikan null. */
function parseAmount(text: string, max: number): number | null {
  const trimmed = text.trim();
  if (trimmed === "") return 0;
  const n = Number(trimmed.replace(",", "."));
  return Number.isFinite(n) && n >= 0 && n <= max ? n : null;
}

function ManualForm({
  onCancel,
  onSubmit,
}: {
  onCancel: () => void;
  onSubmit: (meal: MealInput) => void;
}) {
  const [name, setName] = useState("");
  const [mealType, setMealType] = useState<MealType>(() => mealTypeForHour(new Date().getHours()));
  const [calories, setCalories] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const kcal = parseAmount(calories, 5000);
  const proteinG = parseAmount(protein, 500);
  const carbsG = parseAmount(carbs, 1000);
  const fatG = parseAmount(fat, 500);
  const errors = {
    name: name.trim() ? null : "Isi nama makanan.",
    calories: kcal === null || kcal <= 0 ? "Isi kalori 1 sampai 5000 kkal." : null,
    macros: proteinG === null || carbsG === null || fatG === null ? "Gizi harus berupa angka wajar." : null,
  };
  const valid = !errors.name && !errors.calories && !errors.macros;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (!valid) return;
    onSubmit({
      name: name.trim().replace(/\s+/g, " "),
      caloriesKcal: Math.round(kcal ?? 0),
      proteinG: proteinG ?? 0,
      carbsG: carbsG || undefined,
      fatG: fatG || undefined,
      safetyStatus: "safe",
      mealType,
      origin: "manual",
    });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div>
        <label htmlFor="meal-name" className="text-xs font-semibold text-ink">
          Nama makanan
        </label>
        <input
          id="meal-name"
          type="text"
          autoComplete="off"
          maxLength={60}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Contoh: Nasi tim ayam"
          className="mt-1.5 h-12 w-full rounded-2xl bg-canvas px-4 text-sm text-ink outline-none ring-1 ring-transparent focus:ring-brand-orange"
        />
        {submitted && errors.name && <FieldError text={errors.name} />}
      </div>

      <div>
        <p className="text-xs font-semibold text-ink">Waktu makan</p>
        <div className="mt-1.5 flex flex-wrap gap-2" role="radiogroup" aria-label="Waktu makan">
          {MEAL_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              role="radio"
              aria-checked={mealType === type}
              onClick={() => setMealType(type)}
              className={`min-h-[40px] rounded-full border px-3.5 text-xs font-semibold transition-colors ${
                mealType === type
                  ? "border-brand-orange bg-brand-orange text-white"
                  : "border-border bg-surface text-muted"
              }`}
            >
              {type}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label htmlFor="meal-kcal" className="text-xs font-semibold text-ink">
          Kalori
        </label>
        <div className="relative mt-1.5">
          <input
            id="meal-kcal"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={calories}
            onChange={(e) => setCalories(e.target.value.replace(/[^\d]/g, "").slice(0, 4))}
            placeholder="0"
            className="h-12 w-full rounded-2xl bg-canvas pl-4 pr-14 text-base font-semibold tabular-nums text-ink outline-none ring-1 ring-transparent focus:ring-brand-orange"
          />
          <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xs font-medium text-muted">
            kkal
          </span>
        </div>
        {submitted && errors.calories && <FieldError text={errors.calories} />}
      </div>

      <div>
        <p className="text-xs font-semibold text-ink">
          Gizi <span className="font-normal text-muted">(opsional)</span>
        </p>
        <div className="mt-1.5 grid grid-cols-3 gap-2.5">
          <MacroInput id="meal-protein" label="Protein" value={protein} onChange={setProtein} />
          <MacroInput id="meal-carbs" label="Karbo" value={carbs} onChange={setCarbs} />
          <MacroInput id="meal-fat" label="Lemak" value={fat} onChange={setFat} />
        </div>
        {submitted && errors.macros && <FieldError text={errors.macros} />}
      </div>

      <div className="grid grid-cols-2 gap-3 pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="h-12 rounded-full bg-canvas text-sm font-semibold text-ink"
        >
          Batal
        </button>
        <button
          type="submit"
          className="h-12 rounded-full bg-brand-orange text-sm font-semibold text-white active:bg-brand-orangeDark"
        >
          Simpan makanan
        </button>
      </div>
    </form>
  );
}

function MacroInput({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="text-[11px] font-medium text-muted">
        {label} (g)
      </label>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={value}
        onChange={(e) => {
          const next = e.target.value;
          if (/^\d{0,3}([.,]\d?)?$/.test(next)) onChange(next);
        }}
        placeholder="0"
        className="mt-1 h-11 w-full rounded-2xl bg-canvas px-3 text-sm font-semibold tabular-nums text-ink outline-none ring-1 ring-transparent focus:ring-brand-orange"
      />
    </div>
  );
}

function FieldError({ text }: { text: string }) {
  return (
    <p role="alert" className="mt-1.5 text-[12px] font-medium text-brand-red">
      {text}
    </p>
  );
}

function Bar({
  label,
  value,
  pct,
  color,
  trackColor = "bg-canvas",
}: {
  label: string;
  value: string;
  pct: number;
  color: string;
  trackColor?: string;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-2 text-[13px]">
        <span className="font-medium text-muted">{label}</span>
        <span className="tabular-nums font-semibold text-ink">{value}</span>
      </div>
      <div className={`h-2.5 w-full overflow-hidden rounded-full ${trackColor}`}>
        <div
          className={`h-full rounded-full transition-[width] duration-500 ease-out ${color}`}
          style={{ width: `${pct}%` }}
        />
      </div>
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
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Halaman di belakang tidak ikut ter-scroll selama lembar terbuka.
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-[28px] bg-surface pb-[max(1.25rem,env(safe-area-inset-bottom))] pl-[max(1.25rem,env(safe-area-inset-left))] pr-[max(1.25rem,env(safe-area-inset-right))] sm:max-w-sm sm:rounded-[28px]"
      >
        {/* Judul dan tombol tutup tetap terlihat saat isi lembar digulir */}
        <div className="sticky top-0 z-10 -mx-5 bg-surface px-5 pb-3 pt-3">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border sm:hidden" />
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-[17px] font-semibold tracking-tight text-ink">{title}</h3>
            <button
              type="button"
              aria-label="Tutup"
              onClick={onClose}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-canvas text-muted hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}
