import React, { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { BrandHeader, FlatCard, MedicalDisclaimer } from "../components/ui";
import { isSupabaseConfigured } from "../lib/supabase";
import type { AuthResult } from "../hooks/useHabitFitStore";
import type { UserProfile } from "../types/habitfit";

type Mode = "signup" | "login";

export function RegisterScreen({
  profile,
  consent,
  onConsentChange,
  onFillSample,
  onSubmit,
}: {
  profile: UserProfile;
  consent: boolean;
  onConsentChange: (value: boolean) => void;
  onFillSample: () => void;
  onSubmit: (
    data: { name: string; email: string; password: string },
    mode: Mode
  ) => Promise<AuthResult>;
}) {
  const [mode, setMode] = useState<Mode>("signup");
  const [name, setName] = useState(profile.displayName);
  const [email, setEmail] = useState(profile.email);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isLogin = mode === "login";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLogin && !name.trim()) {
      setError("Isi nama panggilan.");
      return;
    }
    if (!email.trim()) {
      setError("Isi email.");
      return;
    }
    if (isSupabaseConfigured && password.length < 6) {
      setError("Kata sandi minimal 6 karakter.");
      return;
    }
    if (!isLogin && !consent) {
      setError("Centang persetujuan pengolahan data untuk melanjutkan.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const result = await onSubmit({ name, email, password }, mode);
      if (!result.ok) setError(result.message ?? "Gagal. Coba lagi.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSample = () => {
    onFillSample();
    setName("Budi Santoso");
    setEmail("budi@sehat.id");
  };

  const inputClass =
    "mt-1.5 h-12 w-full rounded-2xl border border-transparent bg-canvas px-4 text-sm text-ink outline-none transition-colors focus:border-brand-orange";

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 py-5">
      <BrandHeader />

      <div className="mt-5">
        <span className="text-[11px] font-bold uppercase tracking-widest text-brand-orange">
          {isLogin ? "MASUK" : "DAFTAR AKUN"}
        </span>
        <h1 className="mt-1 text-[26px] font-semibold leading-8 tracking-tight text-ink">
          {isLogin ? "Selamat datang kembali" : "Mulai hidup lebih sehat"}
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-muted">
          Lima pendamping AI menyusun rencana nutrisi, latihan, dan kebiasaan khusus untukmu.
          Medical AI memeriksa lebih dulu agar usulan tetap dalam batas aman.
        </p>
      </div>

      <FlatCard className="mt-5">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {!isLogin && (
            <div>
              <label htmlFor="name-input" className="text-xs font-semibold text-ink">
                Nama panggilan
              </label>
              <input
                id="name-input"
                type="text"
                autoComplete="nickname"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nirel"
                className={inputClass}
              />
            </div>
          )}

          <div>
            <label htmlFor="email-input" className="text-xs font-semibold text-ink">
              Email
            </label>
            <input
              id="email-input"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nirel@contoh.id"
              className={inputClass}
            />
          </div>

          {isSupabaseConfigured && (
            <div>
              <label htmlFor="password-input" className="text-xs font-semibold text-ink">
                Kata sandi
              </label>
              <div className="relative mt-1.5">
                <input
                  id="password-input"
                  type={showPassword ? "text" : "password"}
                  autoComplete={isLogin ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="h-12 w-full rounded-2xl border border-transparent bg-canvas pl-4 pr-11 text-sm text-ink outline-none transition-colors focus:border-brand-orange"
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
              {!isLogin && <p className="mt-1 text-xs text-muted">Minimal 6 karakter.</p>}
            </div>
          )}

          {!isLogin && (
            <label className="flex items-start gap-3 rounded-2xl bg-canvas p-3 text-xs leading-relaxed text-ink">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => onConsentChange(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-brand-orange"
              />
              <span>
                Saya setuju data kesehatan saya (usia, tinggi, berat, alergi, kondisi medis, dan
                foto makanan) diproses oleh layanan AI pihak ketiga (Google Gemini dan OpenRouter)
                untuk menyusun rencana. Nama dan email tidak dikirim ke AI. Persetujuan dapat
                dicabut kapan saja di tab Profil.
              </span>
            </label>
          )}

          {error && (
            <p
              role="alert"
              className="rounded-lg bg-brand-redTint px-3 py-2 text-xs font-semibold text-brand-red"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mt-1 flex h-12 w-full items-center justify-center rounded-full bg-brand-orange text-sm font-semibold text-white transition-colors active:bg-brand-orangeDark disabled:opacity-60"
          >
            {submitting ? "Memproses..." : isLogin ? "Masuk" : "Buat akun"}
          </button>
        </form>
      </FlatCard>

      <div className="mt-4 flex flex-col gap-3">
        {isSupabaseConfigured && (
          <button
            type="button"
            onClick={() => {
              setMode(isLogin ? "signup" : "login");
              setError(null);
            }}
            className="text-center text-sm font-semibold text-brand-orange"
          >
            {isLogin ? "Belum punya akun? Daftar" : "Sudah punya akun? Masuk"}
          </button>
        )}
        {!isLogin && (
          <button
            type="button"
            onClick={handleSample}
            className="flex h-12 w-full items-center justify-center rounded-full bg-surface text-sm font-semibold shadow-card text-ink transition-colors active:bg-canvas"
          >
            Isi dengan data contoh
          </button>
        )}
        <p className="px-2 text-center text-xs leading-normal text-muted">
          {isSupabaseConfigured
            ? "Data tersimpan di perangkat dan disinkronkan ke akunmu."
            : "Mode lokal: data hanya tersimpan di perangkat ini."}
        </p>
        <MedicalDisclaimer />
      </div>
    </div>
  );
}
