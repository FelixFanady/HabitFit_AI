"use client";

import { FormEvent, useState } from "react";
import { Activity, Eye, EyeOff, Lock } from "lucide-react";

function safeNextPath(): string {
  const next = new URLSearchParams(window.location.search).get("next") || "/";
  // Hanya path internal. Tolak "//host" dan URL absolut agar tidak jadi open redirect.
  return next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

export default function AdminLoginPage() {
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!password) {
      setError("Isi kata sandi admin.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (res.ok) {
        window.location.replace(safeNextPath());
        return;
      }
      const body = (await res.json().catch(() => ({}))) as { detail?: string };
      setError(body.detail || "Gagal masuk. Coba lagi.");
    } catch {
      setError("Server admin tidak terjangkau.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-[12px] bg-brand-orange text-white">
            <Activity className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-xl font-bold tracking-tight text-ink">HabitFit AI</h1>
          <p className="mt-1 text-sm text-muted">Admin Console</p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-[18px] border border-border bg-surface p-6 shadow-sm"
        >
          <label htmlFor="admin-password" className="text-xs font-semibold text-ink">
            Kata sandi admin
          </label>
          <div className="relative mt-1.5">
            <Lock
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden
            />
            <input
              id="admin-password"
              type={show ? "text" : "password"}
              autoComplete="current-password"
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-12 w-full rounded-[12px] border border-border bg-canvas pl-10 pr-11 text-base text-ink outline-none transition-colors focus:border-brand-orange"
            />
            <button
              type="button"
              aria-label={show ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
              onClick={() => setShow((v) => !v)}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-muted hover:text-ink"
            >
              {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </div>

          {error && (
            <p
              role="alert"
              className="mt-3 rounded-[10px] bg-brand-redTint px-3 py-2 text-xs font-semibold text-brand-red"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mt-4 flex h-12 w-full items-center justify-center rounded-[12px] bg-brand-orange text-sm font-semibold text-white hover:bg-brand-orangeDark disabled:opacity-60"
          >
            {submitting ? "Memeriksa..." : "Masuk"}
          </button>
        </form>

        <p className="mt-4 text-center text-xs text-muted">
          Kata sandi sama dengan <code>ADMIN_SECRET</code> di <code>frontend/admin/.env.local</code>.
        </p>
      </div>
    </main>
  );
}
