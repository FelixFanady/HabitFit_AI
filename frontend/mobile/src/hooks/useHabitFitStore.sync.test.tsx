import { createRoot, type Root } from "react-dom/client";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useHabitFitStore } from "./useHabitFitStore";
import { STORAGE_KEY } from "../lib/storage";
import { loadSession } from "../lib/auth";
import { hashState, loadSyncMeta, saveSyncMeta } from "../lib/sync";

vi.mock("../lib/push", () => ({ disablePush: vi.fn(async () => undefined) }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const EMAIL = "uji@contoh.id";
const SESSION = { token: "tok-uji", email: EMAIL };

interface Server {
  remote: { state: Record<string, unknown>; updated_at: string } | null;
  stateStatus: number;
  puts: Array<Record<string, unknown>>;
  deletes: number;
  version: number;
}

let server: Server;
let container: HTMLDivElement;
let root: Root;
let store: ReturnType<typeof useHabitFitStore>;

function Probe() {
  store = useHabitFitStore();
  return null;
}

function reply(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, json: async () => body } as Response;
}

function installFetch() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      if (url.endsWith("/api/v1/me/state")) {
        if (server.stateStatus !== 200) return reply(server.stateStatus, { detail: "x" });
        if (method === "GET") {
          return reply(200, server.remote ?? { state: null, updated_at: null });
        }
        if (method === "PUT") {
          const state = (JSON.parse(String(init?.body)) as { state: Record<string, unknown> }).state;
          server.puts.push(state);
          server.version += 1;
          server.remote = { state, updated_at: `v${server.version}` };
          return reply(200, { ok: true, updated_at: `v${server.version}` });
        }
        server.deletes += 1;
        server.remote = null;
        return reply(200, { ok: true });
      }
      if (url.endsWith("/api/v1/auth/login")) return reply(200, SESSION);
      return reply(200, {});
    })
  );
}

function remoteState(overrides: Record<string, unknown> = {}) {
  return {
    version: 2,
    profile: { displayName: "Dari Server", weightKg: 70 },
    consent: true,
    onboarded: true,
    introSeen: true,
    toursSeen: {},
    agendas: [],
    loggedMeals: [],
    weightHistory: [{ id: "w1", isoDate: "2026-12-01", dateLabel: "1 Des", weightKg: 71, deltaKg: 0 }],
    activityDates: [],
    dailyIntake: {},
    workoutPlans: {},
    aiPlan: null,
    dailyMeals: null,
    weeklyReview: null,
    ...overrides,
  };
}

function fullProfile(overrides: Record<string, unknown> = {}) {
  return {
    displayName: "Lokal",
    email: EMAIL,
    sex: "male",
    age: 25,
    heightCm: 170,
    weightKg: 65,
    targetWeightKg: 60,
    foodAllergies: [],
    medicalHistory: [],
    dietPreference: "Bebas",
    activityLevel: "Sedang",
    wakeTime: "06:00",
    busiestTime: "Siang",
    goal: "Turunkan berat badan",
    ...overrides,
  };
}

function seedLocal(overrides: Record<string, unknown> = {}) {
  localStorage.setItem("habitfit_session_v1", JSON.stringify(SESSION));
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      version: 2,
      ownerEmail: EMAIL,
      profile: fullProfile(),
      consent: true,
      onboarded: true,
      ...overrides,
    })
  );
}

async function mount() {
  await act(async () => {
    root.render(<Probe />);
  });
}

async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  server = { remote: null, stateStatus: 200, puts: [], deletes: 0, version: 0 };
  installFetch();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("sinkronisasi data ke server", () => {
  it("mengunggah data lokal lama saat server masih kosong", async () => {
    seedLocal();
    await mount();
    await advance(3000);

    expect(server.puts).toHaveLength(1);
    expect((server.puts[0].profile as { displayName: string }).displayName).toBe("Lokal");
    expect(server.puts[0].ownerEmail).toBe(EMAIL);
    expect(loadSyncMeta(EMAIL)?.serverUpdatedAt).toBe("v1");

    await advance(5000);
    expect(server.puts).toHaveLength(1);
  });

  it("memasang data server di perangkat yang belum pernah sinkron, tanpa mengirim balik", async () => {
    seedLocal();
    server.remote = { state: remoteState(), updated_at: "v7" };
    server.version = 7;
    await mount();
    await advance(3000);

    expect(store.profile.displayName).toBe("Dari Server");
    expect(store.profile.email).toBe(EMAIL);
    expect(store.onboarded).toBe(true);
    expect(store.weightHistory).toHaveLength(1);
    expect(server.puts).toHaveLength(0);
    expect(loadSyncMeta(EMAIL)?.serverUpdatedAt).toBe("v7");
  });

  it("mengirim perubahan setelah jeda dan hanya sekali", async () => {
    seedLocal();
    server.remote = { state: remoteState(), updated_at: "v1" };
    server.version = 1;
    await mount();
    await advance(3000);
    expect(server.puts).toHaveLength(0);

    await act(async () => {
      store.setProfile((prev) => ({ ...prev, weightKg: 68 }));
      store.setProfile((prev) => ({ ...prev, weightKg: 67 }));
    });
    expect(server.puts).toHaveLength(0);
    await advance(2000);

    expect(server.puts).toHaveLength(1);
    expect((server.puts[0].profile as { weightKg: number }).weightKg).toBe(67);
    await advance(5000);
    expect(server.puts).toHaveLength(1);
  });

  it("server yang berubah dari perangkat lain menang atas data lokal", async () => {
    seedLocal({ profile: fullProfile({ displayName: "Lokal Lama" }) });
    saveSyncMeta({ email: EMAIL, hash: "lama", serverUpdatedAt: "v1" });
    server.remote = { state: remoteState({ profile: { displayName: "Perangkat Lain" } }), updated_at: "v2" };
    server.version = 2;
    await mount();
    await advance(3000);

    expect(store.profile.displayName).toBe("Perangkat Lain");
    expect(server.puts).toHaveLength(0);
  });

  it("perubahan lokal yang belum terkirim dikirim bila server tidak berubah", async () => {
    seedLocal({ profile: fullProfile({ displayName: "Edit Offline" }) });
    saveSyncMeta({ email: EMAIL, hash: "versi-lama", serverUpdatedAt: "v3" });
    server.remote = { state: remoteState(), updated_at: "v3" };
    server.version = 3;
    await mount();
    await advance(3000);

    expect(store.profile.displayName).toBe("Edit Offline");
    expect(server.puts).toHaveLength(1);
    expect((server.puts[0].profile as { displayName: string }).displayName).toBe("Edit Offline");
  });

  it("tidak mengirim atau menimpa apa pun saat server tidak tersedia", async () => {
    seedLocal();
    server.stateStatus = 503;
    await mount();
    await advance(10_000);

    expect(server.puts).toHaveLength(0);
    expect(store.profile.displayName).toBe("Lokal");
    expect(loadSession()).not.toBeNull();
  });

  it("mengulang setelah kembali online", async () => {
    seedLocal();
    server.stateStatus = 503;
    await mount();
    await advance(1000);
    expect(server.puts).toHaveLength(0);

    server.stateStatus = 200;
    await act(async () => {
      window.dispatchEvent(new Event("online"));
    });
    await advance(3000);
    expect(server.puts).toHaveLength(1);
  });

  it("sesi yang ditolak server (401) membuat pengguna keluar", async () => {
    seedLocal();
    server.stateStatus = 401;
    await mount();
    await advance(1000);

    expect(loadSession()).toBeNull();
    expect(store.session).toBeNull();
    expect(server.puts).toHaveLength(0);
  });

  it("login di perangkat baru langsung memakai data server", async () => {
    server.remote = { state: remoteState(), updated_at: "v4" };
    server.version = 4;
    await mount();
    let result: Awaited<ReturnType<typeof store.authenticate>> | undefined;
    await act(async () => {
      result = await store.authenticate({ name: "", email: EMAIL, password: "rahasia123" }, "login");
    });
    await advance(3000);

    expect(result).toEqual({ ok: true, onboarded: true, showIntro: false });
    expect(store.profile.displayName).toBe("Dari Server");
    expect(store.onboarded).toBe(true);
    expect(server.puts).toHaveLength(0);
  });

  it("akun baru tanpa data server mulai dari kosong dan tidak membawa data pemilik lain", async () => {
    seedLocal({ ownerEmail: "orang-lain@contoh.id", profile: fullProfile({ displayName: "Orang Lain", email: "orang-lain@contoh.id" }) });
    localStorage.removeItem("habitfit_session_v1");
    await mount();
    let result: Awaited<ReturnType<typeof store.authenticate>> | undefined;
    await act(async () => {
      result = await store.authenticate({ name: "", email: EMAIL, password: "rahasia123" }, "login");
    });
    await advance(4000);

    expect(result).toEqual({ ok: true, onboarded: false, showIntro: true });
    const sent = JSON.stringify(server.puts);
    expect(sent).not.toContain("Orang Lain");
    expect(server.puts.length).toBeGreaterThan(0);
    expect(server.puts[0].ownerEmail).toBe(EMAIL);
  });

  it("hapus semua data menghapus salinan server dan tidak mengirim apa pun lagi", async () => {
    seedLocal();
    server.remote = { state: remoteState(), updated_at: "v1" };
    server.version = 1;
    await mount();
    await advance(3000);

    await act(async () => {
      await store.resetAllData();
    });
    await advance(10_000);

    expect(server.deletes).toBe(1);
    expect(server.puts).toHaveLength(0);
    expect(loadSession()).toBeNull();
    expect(loadSyncMeta(EMAIL)).toBeNull();
  });

  it("hash snapshot berubah bila isi berubah", () => {
    expect(hashState({ a: 1 })).toBe(hashState({ a: 1 }));
    expect(hashState({ a: 1 })).not.toBe(hashState({ a: 2 }));
  });
});
