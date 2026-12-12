import React, { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { BrandHeader, FlatCard } from "../components/ui";
import type { UserProfile } from "../types/habitfit";

export function RegisterScreen({
  profile,
  onFillSample,
  onSubmit,
}: {
  profile: UserProfile;
  onFillSample: () => void;
  onSubmit: (data: { name: string; email: string; password: string }) => Promise<void>;
}) {
  const [name, setName] = useState(profile.displayName);
  const [email, setEmail] = useState(profile.email);
  const [password, setPassword] = useState("sehat123");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      setError("Kata sandi minimal 6 karakter.");
      return;
    }
    setError(null);
    setSubmitting(true);
    await onSubmit({ name, email, password });
    setSubmitting(false);
  };

  const handleSample = () => {
    onFillSample();
    setName("Budi Santoso");
    setEmail("budi@sehat.id");
    setPassword("prototipe2026");
  };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 py-5">
      <BrandHeader />

      <div className="mt-5">
        <span className="text-[11px] font-bold uppercase tracking-widest text-brand-orange">
          DAFTAR AKUN
        </span>
        <h1 className="mt-1 text-[24px] font-bold leading-8 tracking-tight text-ink">
          Mulai hidup lebih sehat
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-muted">
          Lima pendamping AI menyusun rencana nutrisi, latihan, dan kebiasaan khusus
          untukmu, lalu saling memeriksa agar tetap aman.
        </p>
      </div>

      <FlatCard className="mt-5">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label htmlFor="name-input" className="text-xs font-semibold text-ink">
              Nama panggilan
            </label>
            <input
              id="name-input"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nirel"
              className="mt-1.5 h-12 w-full rounded-[10px] border border-border bg-surface px-4 text-sm text-ink outline-none transition-colors focus:border-brand-orange"
            />
          </div>

          <div>
            <label htmlFor="email-input" className="text-xs font-semibold text-ink">
              Email
            </label>
            <input
              id="email-input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nirel@contoh.id"
              className="mt-1.5 h-12 w-full rounded-[10px] border border-border bg-surface px-4 text-sm text-ink outline-none transition-colors focus:border-brand-orange"
            />
          </div>

          <div>
            <label htmlFor="password-input" className="text-xs font-semibold text-ink">
              Kata sandi
            </label>
            <div className="relative mt-1.5">
              <input
                id="password-input"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="h-12 w-full rounded-[10px] border border-border bg-surface pl-4 pr-11 text-sm text-ink outline-none transition-colors focus:border-brand-orange"
              />
              <button
                type="button"
                aria-label="Tampilkan atau sembunyikan kata sandi"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-ink"
              >
                {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
            <p className="mt-1 text-xs text-muted">Minimal 6 karakter.</p>
          </div>

          {error && (
            <p className="rounded-lg bg-brand-redTint px-3 py-2 text-xs font-semibold text-brand-red">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mt-1 flex h-12 w-full items-center justify-center rounded-[10px] bg-brand-orange text-sm font-bold text-white transition-colors active:bg-brand-orangeDark disabled:opacity-60"
          >
            {submitting ? "Memproses..." : "Buat akun"}
          </button>
        </form>
      </FlatCard>

      <div className="mt-4 flex flex-col gap-3">
        <button
          type="button"
          onClick={handleSample}
          className="flex h-12 w-full items-center justify-center rounded-[10px] border border-border bg-surface text-sm font-semibold text-ink transition-colors active:bg-canvas"
        >
          Coba dengan data contoh
        </button>
        <p className="px-2 text-center text-xs leading-normal text-muted">
          Progressive Web App: mendukung Supabase Auth atau mode lokal otomatis di
          browser.
        </p>
      </div>
    </div>
  );
}
