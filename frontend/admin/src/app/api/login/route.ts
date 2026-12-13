import { createHash, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, SESSION_TTL_SECONDS, createSessionToken } from "../../../lib/session";

export const dynamic = "force-dynamic";

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 60_000;
const attempts = new Map<string, number[]>();

function tooManyAttempts(key: string): boolean {
  const now = Date.now();
  const recent = (attempts.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  attempts.set(key, recent);
  return recent.length > MAX_ATTEMPTS;
}

function passwordMatches(input: string, secret: string): boolean {
  // Hash dulu agar panjang sama dan perbandingan konstan waktu.
  const a = createHash("sha256").update(input).digest();
  const b = createHash("sha256").update(secret).digest();
  return timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  const secret = process.env.ADMIN_SECRET;
  if (!secret) {
    return NextResponse.json({ detail: "ADMIN_SECRET belum diset di .env.local." }, { status: 503 });
  }

  const client = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "lokal";
  if (tooManyAttempts(client)) {
    return NextResponse.json(
      { detail: "Terlalu banyak percobaan. Coba lagi sebentar lagi." },
      { status: 429, headers: { "Retry-After": "60" } }
    );
  }

  let password = "";
  try {
    const body = (await request.json()) as { password?: unknown };
    password = typeof body.password === "string" ? body.password : "";
  } catch {
    return NextResponse.json({ detail: "Permintaan tidak valid." }, { status: 400 });
  }

  if (!password || !passwordMatches(password, secret)) {
    await new Promise((resolve) => setTimeout(resolve, 400)); // memperlambat tebakan beruntun
    return NextResponse.json({ detail: "Kata sandi salah." }, { status: 401 });
  }

  const secure =
    request.nextUrl.protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";
  const response = NextResponse.json({ ok: true });
  response.cookies.set({
    name: SESSION_COOKIE,
    value: await createSessionToken(secret),
    httpOnly: true,
    sameSite: "strict",
    secure,
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
  attempts.delete(client);
  return response;
}
