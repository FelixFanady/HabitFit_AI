import { BACKEND_URL } from "./api";

const SESSION_KEY = "habitfit_session_v1";

export interface Session {
  token: string;
  email: string;
}

export type AuthApiResult = { ok: true; session: Session } | { ok: false; message: string };

export function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Session>;
    return typeof parsed.token === "string" && typeof parsed.email === "string"
      ? { token: parsed.token, email: parsed.email }
      : null;
  } catch {
    return null;
  }
}

export function saveSession(session: Session): void {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Penyimpanan penuh atau mode privat: sesi hanya hidup sampai halaman ditutup.
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // diabaikan
  }
}

export function describeAuthStatus(status: number, detail?: string): string {
  if (status === 409) return "Email sudah terdaftar. Pilih Masuk.";
  if (status === 401) return "Email atau kata sandi salah.";
  if (status === 422) return detail || "Email atau kata sandi tidak valid (kata sandi minimal 6 karakter).";
  if (status === 429) return "Terlalu banyak percobaan. Coba lagi sebentar lagi.";
  return "Server sedang bermasalah. Coba lagi nanti.";
}

async function submit(path: "register" | "login", email: string, password: string): Promise<AuthApiResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const res = await fetch(`${BACKEND_URL}/api/v1/auth/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
      signal: controller.signal,
    });
    const body = (await res.json().catch(() => ({}))) as {
      token?: string;
      email?: string;
      detail?: unknown;
    };
    if (!res.ok) {
      const detail = typeof body.detail === "string" ? body.detail : undefined;
      return { ok: false, message: describeAuthStatus(res.status, detail) };
    }
    if (!body.token || !body.email) {
      return { ok: false, message: "Respons server tidak dikenali." };
    }
    return { ok: true, session: { token: body.token, email: body.email } };
  } catch (error) {
    const aborted = error instanceof DOMException && error.name === "AbortError";
    return {
      ok: false,
      message: aborted ? "Server terlalu lama menjawab." : "Server tidak terjangkau. Pastikan backend berjalan.",
    };
  } finally {
    clearTimeout(timer);
  }
}

export const registerAccount = (email: string, password: string) => submit("register", email, password);
export const loginAccount = (email: string, password: string) => submit("login", email, password);

export async function logoutAccount(token: string): Promise<void> {
  try {
    await fetch(`${BACKEND_URL}/api/v1/auth/logout`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    // Sesi lokal tetap dihapus walau server tidak terjangkau.
  }
}
