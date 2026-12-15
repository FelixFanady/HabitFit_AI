import { beforeEach, describe, expect, it } from "vitest";
import { STORAGE_KEY, clearState, loadState, saveState, type PersistedState } from "./storage";
import type { UserProfile } from "../types/habitfit";

const profile: UserProfile = {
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

const state: PersistedState = {
  version: 2,
  profile,
  consent: true,
  onboarded: true,
  targetCalories: 2100,
  targetProteinG: 90,
  medicalVetoTriggered: false,
  medicalAdjustmentDetail: "",
  coordinatorBanner: "Siap",
  aiPlan: null,
  agendas: [],
  agendaDate: "2026-12-13",
  loggedMeals: [],
  weightHistory: [],
  activityDates: ["2026-12-13"],
};

beforeEach(() => localStorage.clear());

describe("storage", () => {
  it("menyimpan dan memuat state penuh", () => {
    const withTours: PersistedState = { ...state, toursSeen: { beranda: true, nutrisi: true } };
    saveState(withTours);
    expect(loadState()).toEqual(withTours);
  });

  it("memigrasi state lama yang hanya berisi profil", () => {
    localStorage.setItem("habitfit_pwa_state_v1", JSON.stringify({ profile }));
    const loaded = loadState();
    expect(loaded?.profile).toEqual(profile);
    expect(loaded?.onboarded).toBeUndefined();
  });

  it("mengabaikan data rusak", () => {
    localStorage.setItem(STORAGE_KEY, "{bukan json");
    expect(loadState()).toBeNull();
  });

  it("clearState menghapus semua kunci", () => {
    saveState(state);
    localStorage.setItem("habitfit_pwa_state_v1", "{}");
    clearState();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(localStorage.getItem("habitfit_pwa_state_v1")).toBeNull();
  });
});
