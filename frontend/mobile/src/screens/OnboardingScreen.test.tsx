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
});
