import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildBackendPayload,
  computeBmi,
  describeApiError,
  kindFromStatus,
  runMultiAgentConsultation,
} from "./api";
import type { UserProfile } from "../types/habitfit";

const profile: UserProfile = {
  displayName: "Nama Rahasia",
  email: "rahasia@contoh.id",
  sex: "female",
  age: 30,
  heightCm: 160,
  weightKg: 55,
  targetWeightKg: 52,
  foodAllergies: ["Kacang"],
  medicalHistory: ["Maag"],
  dietPreference: "Vegetarian",
  activityLevel: "Tinggi",
  wakeTime: "05:00",
  busiestTime: "Sore",
  goal: "Tetap bugar",
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("buildBackendPayload", () => {
  it("tidak mengirim nama atau email ke backend", () => {
    const json = JSON.stringify(buildBackendPayload(profile, true));
    expect(json).not.toContain("Nama Rahasia");
    expect(json).not.toContain("rahasia@contoh.id");
  });

  it("membawa status izin apa adanya", () => {
    expect(buildBackendPayload(profile, true).privacy.health_data_consent).toBe(true);
    expect(buildBackendPayload(profile, false).privacy.health_data_consent).toBe(false);
  });

  it("menormalkan huruf kecil untuk daftar kesehatan", () => {
    const { profile: p } = buildBackendPayload(profile, true);
    expect(p.food_allergies).toEqual(["kacang"]);
    expect(p.medical_history).toEqual(["maag"]);
    expect(p.activity_level).toBe("tinggi");
  });
});

describe("computeBmi", () => {
  it("menghitung kategori", () => {
    expect(computeBmi({ ...profile, heightCm: 170, weightKg: 72 }).category).toBe("Normal");
    expect(computeBmi({ ...profile, heightCm: 170, weightKg: 90 }).category).toBe("Obesitas");
  });
});

describe("pemetaan error", () => {
  it("mengubah status HTTP menjadi jenis error", () => {
    expect(kindFromStatus(401)).toBe("unauthorized");
    expect(kindFromStatus(403)).toBe("forbidden");
    expect(kindFromStatus(413)).toBe("too_large");
    expect(kindFromStatus(429)).toBe("rate_limited");
    expect(kindFromStatus(422)).toBe("invalid");
    expect(kindFromStatus(503)).toBe("unavailable");
  });

  it("pesan menyebut penyebab, bukan selalu API key", () => {
    expect(describeApiError("network")).not.toMatch(/API key/i);
    expect(describeApiError("unauthorized")).toMatch(/masuk lagi/i);
  });
});

describe("runMultiAgentConsultation", () => {
  it("mengirim token Bearer dan mengembalikan data", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ summary: "ok" }) });
    vi.stubGlobal("fetch", fetchMock);
    const result = await runMultiAgentConsultation(profile, { token: "token-123", consent: true });
    expect(result).toEqual({ ok: true, data: { summary: "ok" } });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/v1/ai/consult");
    expect(init.headers.Authorization).toBe("Bearer token-123");
  });

  it("melaporkan 401 sebagai unauthorized, bukan hasil kosong", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 401, json: async () => ({}) }));
    const result = await runMultiAgentConsultation(profile, { consent: true });
    expect(result).toEqual({ ok: false, kind: "unauthorized", status: 401 });
  });

  it("melaporkan kegagalan jaringan", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    const result = await runMultiAgentConsultation(profile, { consent: true });
    expect(result).toEqual({ ok: false, kind: "network" });
  });
});
