import { NextRequest, NextResponse } from "next/server";

// Melindungi seluruh dashboard admin dengan HTTP Basic Auth.
// Username bebas, password = ADMIN_SECRET. /api/health tetap terbuka untuk pengecekan hidup.
export function middleware(request: NextRequest) {
  if (request.nextUrl.pathname === "/api/health") return NextResponse.next();

  const secret = process.env.ADMIN_SECRET;
  if (!secret) {
    return new NextResponse("ADMIN_SECRET belum diset di frontend/admin/.env.local.", {
      status: 503,
    });
  }

  const header = request.headers.get("authorization") || "";
  if (header.startsWith("Basic ")) {
    try {
      const decoded = atob(header.slice(6));
      const password = decoded.slice(decoded.indexOf(":") + 1);
      if (password === secret) return NextResponse.next();
    } catch {
      // jatuh ke respons 401 di bawah
    }
  }
  return new NextResponse("Autentikasi admin diperlukan.", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="HabitFit Admin"' },
  });
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
