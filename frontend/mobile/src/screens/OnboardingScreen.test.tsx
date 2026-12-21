import { createRoot, type Root } from "react-dom/client";
import { act, useState } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { OnboardingScreen, parseCustomEntries } from "./OnboardingScreen";
import type { UserProfile } from "../types/habitfit";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const base: UserProfile = {
  displayName: "Uji",
  email: "uji@contoh.id",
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

let container: HTMLDivElement;
let root: Root;
let current: UserProfile;

function Harness() {
  const [profile, setProfile] = useState<UserProfile>(base);
  current = profile;
  return <OnboardingScreen profile={profile} onChangeProfile={setProfile} onComplete={() => undefined} />;
}

function clickButton(text: string | RegExp) {
  const button = Array.from(container.querySelectorAll("button")).find((b) => {
    const content = b.textContent?.trim() ?? "";
    return typeof text === "string" ? content === text : text.test(content);
  });
  if (!button) throw new Error("Tombol tidak ditemukan: " + String(text));
  act(() => button.dispatchEvent(new MouseEvent("click", { bubbles: true })));
}

function typeInto(label: string, value: string) {
  const input = container.querySelector(`input[aria-label="${label}"]`) as HTMLInputElement;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  return input;
}

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root.render(<Harness />));
  clickButton(/Lanjut/); // langkah 2
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("parseCustomEntries", () => {
  it("memecah dengan koma, titik koma, dan baris baru serta merapikan huruf", () => {
    expect(parseCustomEntries("wijen,  kiwi ;asam   urat\nkolesterol", [])).toEqual([
      "Wijen",
      "Kiwi",
      "Asam urat",
      "Kolesterol",
    ]);
  });

  it("mengabaikan kosong, duplikat, 'Tidak ada', dan nama opsi bawaan", () => {
    const options = ["Tidak ada", "Kacang"];
    expect(parseCustomEntries(" , wijen, WIJEN, tidak ada, kacang,", options)).toEqual(["Wijen"]);
  });
});

describe("Onboarding langkah 2: kotak Lainnya", () => {
  it("langsung tersimpan ke profil saat diketik, tanpa tombol Tambah", () => {
    const buttons = Array.from(container.querySelectorAll("button")).map((b) => b.textContent?.trim());
    expect(buttons).not.toContain("Tambah");

    const input = typeInto("Alergi makanan: lainnya", "wijen");
    expect(current.foodAllergies).toEqual(["Wijen"]);
    expect(input.value).toBe("wijen"); // teks mentah tidak diubah saat mengetik
  });

  it("koma di ujung tidak hilang dan beberapa isian tersimpan sekaligus", () => {
    const input = typeInto("Riwayat kondisi: lainnya", "asam urat, ");
    expect(input.value).toBe("asam urat, ");
    expect(current.medicalHistory).toEqual(["Asam urat"]);
    typeInto("Riwayat kondisi: lainnya", "asam urat, kolesterol");
    expect(current.medicalHistory).toEqual(["Asam urat", "Kolesterol"]);
  });

  it("digabung dengan chip yang dipilih dan menghapus teks ikut menghapus isian", () => {
    clickButton("Seafood");
    typeInto("Alergi makanan: lainnya", "wijen");
    expect(current.foodAllergies).toEqual(["Seafood", "Wijen"]);
    typeInto("Alergi makanan: lainnya", "");
    expect(current.foodAllergies).toEqual(["Seafood"]);
  });

  it("Tidak ada mengosongkan chip dan kotak Lainnya", () => {
    clickButton("Seafood");
    const input = typeInto("Alergi makanan: lainnya", "wijen");
    const none = Array.from(container.querySelectorAll("button")).filter(
      (b) => b.textContent?.trim() === "Tidak ada"
    )[0];
    act(() => none.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(current.foodAllergies).toEqual([]);
    expect(input.value).toBe("");
  });

  it("kartu Medical AI memperbarui status dan ringkasan filter sesuai pilihan", () => {
    expect(container.textContent).toContain("Standar Aman");
    clickButton("Seafood");
    clickButton("Maag");
    const text = container.textContent ?? "";
    expect(text).toContain("Filter Aktif");
    expect(text).toContain("Bebas seafood");
    expect(text).toContain("Pantau maag");
    expect(text).toContain("1 dipilih");
  });
});

describe("Onboarding langkah 3: pola makan, aktivitas, dan pratinjau ritme", () => {
  it("mengubah pola makan, aktivitas, dan waktu tersibuk memperbarui pratinjau jadwal", () => {
    clickButton(/Lanjut/); // langkah 3
    expect(container.textContent).toContain("Pratinjau ritme harianmu");
    expect(container.textContent).toContain("06.00"); // bangun 05:30 -> latihan 06.00

    clickButton(/Vegetarian/);
    expect(current.dietPreference).toBe("Vegetarian");

    clickButton(/Tinggi/);
    expect(current.activityLevel).toBe("Tinggi");

    clickButton("Pagi");
    expect(current.busiestTime).toBe("Pagi");
    expect(container.textContent).toContain("17.00"); // waktu sibuk pagi -> latihan sore
  });
});

describe("Onboarding langkah 1: tampilan visual & kalkulasi langsung", () => {
  it("menampilkan spektrum BMI, berat sehat, energi basal (BMR), dan tombol stepper", () => {
    clickButton("Kembali");
    const text = container.textContent ?? "";
    expect(text).toContain("Indeks Massa Tubuh Awal");
    expect(text).toContain("Berat sehat");
    expect(text).toContain("Energi basal");
    expect(text).not.toContain("5 Agen AI HabitFit");

    const addWeight = container.querySelector('button[aria-label="Perbesar berat"]') as HTMLButtonElement;
    act(() => addWeight.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(current.weightKg).toBe(72.5);

    const subAge = container.querySelector('button[aria-label="Kurangi usia"]') as HTMLButtonElement;
    act(() => subAge.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(current.age).toBe(21);
  });
});
