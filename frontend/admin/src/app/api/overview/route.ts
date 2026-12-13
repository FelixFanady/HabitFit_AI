import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const BACKEND_URL =
  process.env.BACKEND_URL || process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8000";

// Proxy sisi server: ADMIN_SECRET tidak pernah dikirim ke browser.
export async function GET() {
  const secret = process.env.ADMIN_SECRET;
  if (!secret) {
    return NextResponse.json({ detail: "ADMIN_SECRET belum diset di .env.local." }, { status: 503 });
  }
  try {
    const res = await fetch(`${BACKEND_URL}/api/v1/admin/overview`, {
      headers: { "X-Admin-Secret": secret },
      cache: "no-store",
    });
    const body = await res.json().catch(() => ({ detail: res.statusText }));
    return NextResponse.json(body, { status: res.status });
  } catch {
    return NextResponse.json({ detail: "Backend tidak terjangkau." }, { status: 502 });
  }
}
