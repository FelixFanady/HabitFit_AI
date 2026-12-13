import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "./lib/session";

// Semua halaman dan API admin memerlukan cookie sesi dari /login.
const PUBLIC_PATHS = new Set(["/login", "/api/login", "/api/health"]);

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const secret = process.env.ADMIN_SECRET;
  if (!secret) {
    return new NextResponse("ADMIN_SECRET belum diset di frontend/admin/.env.local.", {
      status: 503,
    });
  }

  const authenticated = await verifySessionToken(
    request.cookies.get(SESSION_COOKIE)?.value,
    secret
  );

  if (PUBLIC_PATHS.has(pathname)) {
    // Sudah masuk: tidak perlu melihat halaman login lagi.
    if (authenticated && pathname === "/login") {
      return NextResponse.redirect(new URL("/", request.url));
    }
    return NextResponse.next();
  }

  if (authenticated) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ detail: "Belum masuk." }, { status: 401 });
  }
  const loginUrl = new URL("/login", request.url);
  if (pathname !== "/") loginUrl.searchParams.set("next", pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
