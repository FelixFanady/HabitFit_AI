import { createRoot, type Root } from "react-dom/client";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NutritionTab, mealTypeForHour } from "./NutritionTab";
import { TAB_TOURS } from "../../lib/tours";
import type { AiPlan, FoodVisionResult, MealSuggestion, PantryResult, UserProfile } from "../../types/habitfit";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const profile: UserProfile = {
  displayName: "Uji",
  email: "",
  sex: "male",
  age: 22,
  heightCm: 170,
  weightKg: 72,
  targetWeightKg: 66,
  foodAllergies: [],
  medicalHistory: [],
  dietPreference: "Bebas",
  activityLevel: "Sedang",
  wakeTime: "05:30",
  busiestTime: "Siang",
  goal: "Tetap bugar",
};

const plan: AiPlan = {
  source: "ai",
  summary: "ok",
  nutrition: [],
  movement: [],
  habit: [],
  tracking: [],
  questions: [],
  safetyNotes: [],
  adjustments: [],
  keywords: {},
  weekly: [],
  meals: [],
  generatedAt: "2026-12-13T00:00:00Z",
};

const meals: MealSuggestion[] = [
  { id: "m1", name: "Pepes tahu jamur", caloriesKcal: 210, proteinG: 16 },
  { id: "m2", name: "Ayam kukus sayur", caloriesKcal: 340, proteinG: 32 },
];

let container: HTMLDivElement;
let root: Root;
const onAddMeal = vi.fn();
const onScanPhoto = vi.fn();
const onReplan = vi.fn();

function render(
  props: Partial<{
    suggestedMeals: MealSuggestion[];
    aiPlan: AiPlan | null;
    onSuggestFromPantry: (input: { file?: File | null; ingredients: string[] }) => Promise<PantryResult>;
  }> = {}
) {
  act(() =>
    root.render(
      <NutritionTab
        profile={profile}
        aiPlan={props.aiPlan === undefined ? plan : props.aiPlan}
        targetCalories={2000}
        consumedCalories={500}
        targetProteinG={90}
        consumedProtein={30}
        loggedMeals={[]}
        suggestedMeals={props.suggestedMeals ?? meals}
        onAddMeal={onAddMeal}
        onRemoveMeal={() => undefined}
        onScanPhoto={onScanPhoto}
        onOpenProfile={() => undefined}
        onReplan={onReplan}
        onSuggestFromPantry={props.onSuggestFromPantry}
      />
    )
  );
}

const click = (el: Element) => act(() => el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
const byText = (text: string) =>
  Array.from(container.querySelectorAll("button")).find((b) => b.textContent?.trim().includes(text))!;

function typeInto(selector: string, value: string) {
  const input = container.querySelector(selector) as HTMLInputElement;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  onAddMeal.mockReset();
  onScanPhoto.mockReset();
  onReplan.mockReset();
  URL.createObjectURL = () => "blob:uji";
  URL.revokeObjectURL = () => undefined;
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("Nutrisi: saran menu dari Nutrition AI", () => {
  it("menampilkan menu dari jawaban AI dan tidak ada kartu Kalori per menu", () => {
    render();
    expect(container.textContent).toContain("Pepes tahu jamur");
    expect(container.textContent).toContain("Ayam kukus sayur");
    expect(container.textContent).not.toContain("Kalori per menu");
  });

  it("tanpa jawaban AI tidak ada menu tetap, hanya ajakan menyusun rencana", () => {
    render({ suggestedMeals: [], aiPlan: null });
    expect(container.textContent).not.toContain("Salad ayam");
    click(byText("Susun rencana"));
    expect(onReplan).toHaveBeenCalledOnce();
  });

  it("mencatat menu saran dengan asal 'suggestion'", () => {
    render();
    click(container.querySelector('[aria-label="Catat Pepes tahu jamur"]')!);
    expect(onAddMeal).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Pepes tahu jamur", caloriesKcal: 210, origin: "suggestion" })
    );
  });

  it("tip protein memakai menu AI dengan protein tertinggi dan bisa langsung dicatat", () => {
    render();
    expect(container.textContent).toContain("Sisa 1.500 kkal lagi hari ini");
    expect(container.textContent).toContain("Ayam kukus sayur (32 g)");
    click(container.querySelector('[aria-label="Catat cepat Ayam kukus sayur"]')!);
    expect(onAddMeal).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Ayam kukus sayur", proteinG: 32, origin: "suggestion" })
    );
  });

  it("semua bagian yang dijelaskan tur Nutrisi ada di layar", () => {
    render();
    for (const step of TAB_TOURS.nutrisi) {
      expect(container.querySelector(`[data-tour="${step.target}"]`), `data-tour=${step.target}`).not.toBeNull();
    }
  });
});

describe("Nutrisi: Siapkan Menu dari isi dapur", () => {
  it("bahan yang diketik dikirim ke AI dan menu bisa dicatat", async () => {
    const onSuggestFromPantry = vi.fn().mockResolvedValue({
      ingredients: ["Telur", "Bayam"],
      allergenWarnings: ["Udang"],
      meals: [
        {
          id: "m1", name: "Omelet bayam", caloriesKcal: 280, proteinG: 18, cookMinutes: 15,
          uses: ["Telur", "Bayam"], missing: ["Keju"], youtubeQuery: "resep omelet bayam",
        },
      ],
    });
    render({ onSuggestFromPantry });
    typeInto('input[aria-label="Bahan yang kamu punya"]', "telur, bayam dan udang");
    const input = container.querySelector('input[aria-label="Bahan yang kamu punya"]') as HTMLInputElement;
    await act(async () => {
      (input.form as HTMLFormElement).dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(onSuggestFromPantry).toHaveBeenCalledWith({ ingredients: ["telur", "bayam", "udang"] });

    const sheet = container.querySelector('[role="dialog"][aria-label="Menu dari dapurmu"]')!;
    expect(sheet.textContent).toContain("Omelet bayam");
    expect(sheet.textContent).toContain("Perlu beli: Keju");
    expect(sheet.textContent).toContain("Tidak dipakai karena alergimu: Udang");
    // Tanpa sesi/API key YouTube, lembar video menawarkan pencarian YouTube dari kata kunci AI.
    const video = sheet.querySelector('button[aria-label="Video cara memasak Omelet bayam di YouTube"]')!;
    await act(async () => {
      video.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    const fallback = document.querySelector('[role="dialog"][aria-label="Video tutorial"] a') as HTMLAnchorElement;
    expect(fallback.href).toContain("youtube.com/results?search_query=resep%20omelet%20bayam");
    click(document.querySelector('[aria-label="Tutup video"]')!);

    click(sheet.querySelector('[aria-label="Catat Omelet bayam"]')!);
    expect(onAddMeal).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Omelet bayam", caloriesKcal: 280, origin: "suggestion" })
    );
  });
});

describe("Nutrisi: tambah manual", () => {
  it("menampilkan galat bila nama dan kalori kosong", () => {
    render();
    click(byText("Tambah manual"));
    click(byText("Simpan makanan"));
    expect(container.textContent).toContain("Isi nama makanan.");
    expect(container.textContent).toContain("Isi kalori");
    expect(onAddMeal).not.toHaveBeenCalled();
  });

  it("menyimpan makanan lengkap dengan waktu makan dan gizi", () => {
    render();
    click(byText("Tambah manual"));
    typeInto("#meal-name", "  Nasi tim ayam ");
    click(byText("Makan malam"));
    typeInto("#meal-kcal", "380");
    typeInto("#meal-protein", "24,5");
    typeInto("#meal-carbs", "46");
    click(byText("Simpan makanan"));
    expect(onAddMeal).toHaveBeenCalledWith({
      name: "Nasi tim ayam",
      caloriesKcal: 380,
      proteinG: 24.5,
      carbsG: 46,
      fatG: undefined,
      safetyStatus: "safe",
      mealType: "Makan malam",
      origin: "manual",
    });
  });
});

describe("Nutrisi: scan foto", () => {
  function pickFile(file: File) {
    const input = container.querySelector('input[aria-label="Pilih foto makanan dari galeri"]') as HTMLInputElement;
    Object.defineProperty(input, "files", { value: [file], configurable: true });
    return act(async () => {
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }

  it("menampilkan hasil scan lengkap dan mencatatnya", async () => {
    const result: FoodVisionResult = {
      food_name: "Gado-gado",
      calories_kcal: 420,
      protein_g: 18,
      carbs_g: 40,
      fat_g: 20,
      is_safe: false,
      medical_safety_status: "veto",
      medical_warning: "Mengandung kacang.",
      detected_ingredients: ["tahu", "bumbu kacang"],
    };
    onScanPhoto.mockResolvedValue(result);
    render();
    await pickFile(new File(["x"], "makan.jpg", { type: "image/jpeg" }));
    const text = container.textContent ?? "";
    expect(text).toContain("Gado-gado");
    expect(text).toContain("Tidak disarankan");
    expect(text).toContain("Mengandung kacang.");
    expect(text).toContain("bumbu kacang");
    click(byText("Catat hari ini"));
    expect(onAddMeal).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Gado-gado", safetyStatus: "veto", origin: "scan", carbsG: 40, fatG: 20 })
    );
  });

  it("Shiba mengacungkan jempol hanya untuk makanan yang aman", async () => {
    const base = { food_name: "Nasi tim", calories_kcal: 380, protein_g: 24, is_safe: true, medical_warning: "" };
    onScanPhoto.mockResolvedValueOnce({ ...base, medical_safety_status: "safe" });
    render();
    await pickFile(new File(["x"], "a.jpg", { type: "image/jpeg" }));
    expect(container.querySelector('[role="dialog"] img[data-pose]')?.getAttribute("data-pose")).toBe("approved_thumbs_up");
    click(byText("Foto ulang"));

    onScanPhoto.mockResolvedValueOnce({ ...base, medical_safety_status: "veto", is_safe: false });
    await pickFile(new File(["x"], "b.jpg", { type: "image/jpeg" }));
    expect(container.querySelector('[role="dialog"] img[data-pose]')).toBeNull();
  });

  it("menampilkan galat yang jelas bila analisis gagal", async () => {
    onScanPhoto.mockRejectedValue(new Error("Server tidak terjangkau"));
    render();
    await pickFile(new File(["x"], "makan.jpg", { type: "image/jpeg" }));
    expect(container.textContent).toContain("Server tidak terjangkau");
    expect(container.textContent).toContain("Tambah manual");
  });

  it("menolak file yang bukan gambar tanpa memanggil AI", async () => {
    render();
    await pickFile(new File(["x"], "dokumen.pdf", { type: "application/pdf" }));
    expect(onScanPhoto).not.toHaveBeenCalled();
    expect(container.textContent).toContain("File harus berupa gambar");
  });
});

describe("mealTypeForHour", () => {
  it("memetakan jam ke waktu makan", () => {
    expect([7, 12, 16, 20].map(mealTypeForHour)).toEqual(["Sarapan", "Makan siang", "Camilan", "Makan malam"]);
  });
});
