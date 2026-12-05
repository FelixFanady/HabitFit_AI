"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Database,
  Play,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Users,
} from "lucide-react";

interface OverviewData {
  config: {
    status: string;
    gemini_configured: boolean;
    openrouter_configured: boolean;
    supabase_configured: boolean;
    ai_ready: boolean;
  };
  metrics: {
    total_users: number;
    total_deliberations: number;
    total_agent_calls: number;
    gemini_calls: number;
    openrouter_calls: number;
    fallback_count: number;
    medical_veto_count: number;
    avg_latency_ms: number;
  };
  recent_deliberations: Array<{
    user_id?: string;
    goal?: string;
    daily_calorie_target_kcal?: number;
    daily_protein_target_g?: number;
    medical_veto_triggered?: boolean;
    medical_adjustment_note?: string;
    summary?: string;
    fallback_triggered?: boolean;
    total_ms?: number;
    created_at?: string;
  }>;
  recent_logs: Array<{
    agent_name: string;
    provider: string;
    model_used: string;
    status: string;
    latency_ms: number;
    fallback_triggered: boolean;
    created_at: string;
  }>;
}

const BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8000";

export default function AdminDashboardPage() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [backendOnline, setBackendOnline] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(true);
  const [simulating, setSimulating] = useState<boolean>(false);
  const [simStatus, setSimStatus] = useState<string | null>(null);

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/api/v1/admin/overview`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as OverviewData;
      setData(json);
      setBackendOnline(true);
    } catch {
      setBackendOnline(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const runLiveTestConsultation = async () => {
    setSimulating(true);
    setSimStatus(null);
    try {
      const res = await fetch(`${BACKEND_URL}/api/v1/ai/consult`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profile: {
            age: 22,
            sex: "male",
            height_cm: 170,
            weight_kg: 72,
            target_weight_kg: 66,
            goal: "turunkan berat badan",
            activity_level: "sedang",
            food_allergies: ["kacang", "seafood"],
            medical_history: ["maag"],
            country: "Indonesia",
          },
          daily_context: {
            available_minutes: 30,
            preferred_workout_time: "06:00",
          },
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        setSimStatus(`Gagal: ${body.detail || res.statusText}`);
      } else {
        setSimStatus(
          `Berhasil (${body.execution_metrics?.total_ms ?? 0} ms) — Target ${body.daily_calorie_target_kcal ?? "-"} kkal`
        );
        await fetchOverview();
      }
    } catch {
      setSimStatus("Backend FastAPI belum berjalan di port 8000.");
    } finally {
      setSimulating(false);
    }
  };

  const cfg = data?.config;
  const m = data?.metrics;

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {/* Top Bar */}
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-brand-orange text-white">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight">HabitFit AI</h1>
                <span className="rounded-full border border-border bg-canvas px-2.5 py-0.5 text-[11px] font-semibold text-muted">
                  Admin Console
                </span>
              </div>
              <p className="text-xs text-muted">
                Monitoring Multi-Agent System, Failover Gateway & Medical Guardrails
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                backendOnline
                  ? "border-brand-green bg-brand-greenTint text-brand-green"
                  : "border-brand-red bg-brand-redTint text-brand-red"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  backendOnline ? "bg-brand-green" : "bg-brand-red"
                }`}
              />
              {backendOnline ? "Backend Terhubung" : "Backend Offline"}
            </span>

            <button
              onClick={fetchOverview}
              disabled={loading}
              className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-border bg-surface px-3.5 text-xs font-semibold text-ink hover:bg-canvas disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>

            <button
              onClick={runLiveTestConsultation}
              disabled={simulating}
              className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-brand-orange px-4 text-xs font-semibold text-white hover:bg-brand-orangeDark disabled:opacity-60"
            >
              <Play className="h-4 w-4" />
              {simulating ? "Menjalankan 5 Agen..." : "Uji Deliberasi 5 Agen"}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-6">
        {simStatus && (
          <div className="rounded-[14px] border border-border bg-brand-blueTint px-4 py-3 text-sm font-medium text-brand-blue">
            {simStatus}
          </div>
        )}

        {/* Service Readiness Banner */}
        <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <StatusCard
            icon={<Sparkles className="h-5 w-5 text-brand-blue" />}
            title="Google Gemini API (Primary)"
            ready={Boolean(cfg?.gemini_configured)}
            detail={
              cfg?.gemini_configured
                ? "GEMINI_API_KEY aktif untuk LLM & Food Vision"
                : "Isi GEMINI_API_KEY di file .env root"
            }
          />
          <StatusCard
            icon={<Cpu className="h-5 w-5 text-brand-orange" />}
            title="OpenRouter API (Failover)"
            ready={Boolean(cfg?.openrouter_configured)}
            detail={
              cfg?.openrouter_configured
                ? "OPENROUTER_API_KEY siap sebagai cadangan otomatis"
                : "Isi OPENROUTER_API_KEY di file .env root"
            }
          />
          <StatusCard
            icon={<Database className="h-5 w-5 text-brand-green" />}
            title="Supabase (DB / Auth / Storage)"
            ready={Boolean(cfg?.supabase_configured)}
            detail={
              cfg?.supabase_configured
                ? "Terhubung ke PostgreSQL & Storage food-photos"
                : "Isi SUPABASE_URL & KEY di .env (mode buffer aktif)"
            }
          />
        </section>

        {/* KPI Cards */}
        <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <MetricCard
            label="Total Deliberasi"
            value={String(m?.total_deliberations ?? 0)}
            sub="Sesi Multi-Agent"
            icon={<Activity className="h-4 w-4 text-brand-blue" />}
          />
          <MetricCard
            label="Veto / Koreksi Medis"
            value={String(m?.medical_veto_count ?? 0)}
            sub="Intervensi Medical AI"
            icon={<ShieldAlert className="h-4 w-4 text-brand-red" />}
          />
          <MetricCard
            label="Failover OpenRouter"
            value={String(m?.fallback_count ?? 0)}
            sub={`Gemini: ${m?.gemini_calls ?? 0} · OR: ${m?.openrouter_calls ?? 0}`}
            icon={<AlertTriangle className="h-4 w-4 text-brand-orange" />}
          />
          <MetricCard
            label="Rata-rata Latensi"
            value={`${m?.avg_latency_ms ?? 0} ms`}
            sub={`Pengguna terdaftar: ${m?.total_users ?? 0}`}
            icon={<Users className="h-4 w-4 text-brand-green" />}
          />
        </section>

        {/* Tables */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Recent Deliberations */}
          <div className="rounded-[14px] border border-border bg-surface p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold">Deliberasi Multi-Agen Terbaru</h2>
              <span className="text-xs text-muted">Explainable AI</span>
            </div>
            {data && data.recent_deliberations.length > 0 ? (
              <div className="divide-y divide-border">
                {data.recent_deliberations.map((d, i) => (
                  <div key={i} className="py-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold">
                        {d.daily_calorie_target_kcal
                          ? `${d.daily_calorie_target_kcal} kkal · ${d.daily_protein_target_g ?? "-"} g protein`
                          : d.goal || "Konsultasi Harian"}
                      </span>
                      {d.medical_veto_triggered ? (
                        <span className="rounded-full border border-brand-red bg-brand-redTint px-2.5 py-0.5 text-[10px] font-semibold text-brand-red">
                          Medical Koreksi
                        </span>
                      ) : (
                        <span className="rounded-full border border-brand-green bg-brand-greenTint px-2.5 py-0.5 text-[10px] font-semibold text-brand-green">
                          Aman
                        </span>
                      )}
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-muted">
                      {d.summary || d.medical_adjustment_note || "—"}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="py-8 text-center text-xs text-muted">
                Belum ada deliberasi terekam. Klik &ldquo;Uji Deliberasi 5 Agen&rdquo;
                setelah mengisi API key di .env.
              </p>
            )}
          </div>

          {/* Provider Logs */}
          <div className="rounded-[14px] border border-border bg-surface p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold">Log Provider AI (Gemini & OpenRouter)</h2>
              <span className="text-xs text-muted">
                {data?.recent_logs.length ?? 0} entri
              </span>
            </div>
            {data && data.recent_logs.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-muted">
                      <th className="pb-2 font-semibold">Agen</th>
                      <th className="pb-2 font-semibold">Provider</th>
                      <th className="pb-2 font-semibold">Model</th>
                      <th className="pb-2 text-right font-semibold">Latensi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.recent_logs.map((log, i) => (
                      <tr key={i}>
                        <td className="py-2.5 font-semibold">{log.agent_name}</td>
                        <td className="py-2.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              log.provider === "gemini"
                                ? "bg-brand-blueTint text-brand-blue"
                                : "bg-brand-orangeTint text-brand-orangeDark"
                            }`}
                          >
                            {log.provider}
                            {log.fallback_triggered ? " (failover)" : ""}
                          </span>
                        </td>
                        <td className="max-w-[160px] truncate py-2.5 text-muted">
                          {log.model_used}
                        </td>
                        <td className="py-2.5 text-right font-medium">
                          {log.latency_ms} ms
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="py-8 text-center text-xs text-muted">
                Log panggilan model akan muncul di sini secara real-time.
              </p>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}

function StatusCard({
  icon,
  title,
  ready,
  detail,
}: {
  icon: React.ReactNode;
  title: string;
  ready: boolean;
  detail: string;
}) {
  return (
    <div className="rounded-[14px] border border-border bg-surface p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-canvas">
            {icon}
          </div>
          <span className="text-sm font-bold">{title}</span>
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
            ready
              ? "border-brand-green bg-brand-greenTint text-brand-green"
              : "border-border bg-canvas text-muted"
          }`}
        >
          {ready && <CheckCircle2 className="h-3 w-3" />}
          {ready ? "Siap" : "Belum Diisi"}
        </span>
      </div>
      <p className="mt-2.5 text-xs text-muted">{detail}</p>
    </div>
  );
}

function MetricCard({
  label,
  value,
  sub,
  icon,
}: {
  label: string;
  value: string;
  sub: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-[14px] border border-border bg-surface p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-muted">{label}</span>
        {icon}
      </div>
      <div className="mt-2 text-2xl font-bold tracking-tight">{value}</div>
      <div className="mt-1 text-[11px] text-muted">{sub}</div>
    </div>
  );
}
