import { BACKEND_URL, kindFromStatus, type ApiErrorKind } from "./api";
import type { PersistedState } from "./storage";

/**
 * Sinkronisasi data pengguna ke server (Supabase lewat backend).
 * localStorage tetap dipakai sebagai cache agar aplikasi jalan tanpa jaringan. Metadata di bawah
 * mengingat versi server terakhir yang dilihat perangkat ini dan isi yang sudah terkirim.
 */

const META_KEY = "habitfit_sync_v1";
const REQUEST_TIMEOUT_MS = 20_000;

export interface SyncMeta {
  email: string;
  /** Hash snapshot yang terakhir cocok dengan server. */
  hash: string;
  /** `updated_at` dari server pada saat itu. Berbeda dari server sekarang = ada perubahan dari perangkat lain. */
  serverUpdatedAt: string | null;
}

/** Hash FNV-1a 32-bit dari isi snapshot. Hanya untuk mendeteksi perubahan, bukan keamanan. */
export function hashState(snapshot: unknown): string {
  const text = JSON.stringify(snapshot);
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `${hash.toString(16)}:${text.length}`;
}

export function loadSyncMeta(email: string): SyncMeta | null {
  try {
    const raw = localStorage.getItem(META_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SyncMeta>;
    if (parsed.email !== email || typeof parsed.hash !== "string") return null;
    return {
      email,
      hash: parsed.hash,
      serverUpdatedAt: typeof parsed.serverUpdatedAt === "string" ? parsed.serverUpdatedAt : null,
    };
  } catch {
    return null;
  }
}

export function saveSyncMeta(meta: SyncMeta): void {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(meta));
  } catch {
    // Penyimpanan penuh: data dikirim ulang pada sinkronisasi berikutnya.
  }
}

export function clearSyncMeta(): void {
  try {
    localStorage.removeItem(META_KEY);
  } catch {
    // diabaikan
  }
}

export type RemoteState =
  | { ok: true; state: Partial<PersistedState> | null; updatedAt: string | null }
  | { ok: false; kind: ApiErrorKind; status?: number };

export type PushResult = { ok: true; updatedAt: string } | { ok: false; kind: ApiErrorKind; status?: number };

async function call(
  method: "GET" | "PUT" | "DELETE",
  token: string,
  body?: unknown
): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; kind: ApiErrorKind; status?: number }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const res = await fetch(`${BACKEND_URL}/api/v1/me/state`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) return { ok: false, kind: kindFromStatus(res.status), status: res.status };
    return { ok: true, data: ((await res.json().catch(() => ({}))) as Record<string, unknown>) ?? {} };
  } catch (error) {
    const aborted = error instanceof DOMException && error.name === "AbortError";
    return { ok: false, kind: aborted ? "timeout" : "network" };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchRemoteState(token: string): Promise<RemoteState> {
  const res = await call("GET", token);
  if (!res.ok) return res;
  const state = res.data.state;
  const updatedAt = typeof res.data.updated_at === "string" ? res.data.updated_at : null;
  return {
    ok: true,
    state: state && typeof state === "object" ? (state as Partial<PersistedState>) : null,
    updatedAt,
  };
}

export async function pushRemoteState(token: string, snapshot: PersistedState): Promise<PushResult> {
  const res = await call("PUT", token, { state: snapshot });
  if (!res.ok) return res;
  const updatedAt = res.data.updated_at;
  return typeof updatedAt === "string" ? { ok: true, updatedAt } : { ok: false, kind: "invalid" };
}

export async function deleteRemoteState(token: string): Promise<boolean> {
  return (await call("DELETE", token)).ok;
}
