import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  Clock,
  Dumbbell,
  Pause,
  Play,
  PlayCircle,
  RefreshCw,
  ShieldCheck,
  SkipBack,
  SkipForward,
  X,
} from "lucide-react";
import { ShibaMascot } from "./ShibaMascot";
import { buildTimerSteps, formatClock, totalSeconds, youtubeSearchUrl } from "../lib/coach";
import type { WeeklyRoutine, WorkoutPlan } from "../types/habitfit";

type Phase = "loading" | "error" | "overview" | "running" | "done";

const RING = 2 * Math.PI * 92;

function vibrate(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Perangkat tanpa getar.
  }
}

function TutorialLink({ query, label = "Tutorial", dark = false }: { query: string; label?: string; dark?: boolean }) {
  return (
    <a
      href={youtubeSearchUrl(query)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${label} di YouTube: ${query}`}
      className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold ${
        dark ? "bg-white/15 text-white active:bg-white/25" : "bg-brand-redTint text-brand-red active:bg-brand-red/20"
      }`}
    >
      <PlayCircle className="h-4 w-4" aria-hidden />
      {label}
    </a>
  );
}

/**
 * Layar latihan terpandu ala aplikasi fitness: daftar gerakan dari Fitness AI, timer gerak dan
 * istirahat per set, serta tautan tutorial YouTube untuk setiap gerakan.
 */
export function WorkoutSession({
  routine,
  onLoad,
  onComplete,
  onClose,
}: {
  routine: WeeklyRoutine;
  /** Ambil sesi dari cache atau Fitness AI. `fresh` memaksa membuat ulang. */
  onLoad: (routine: WeeklyRoutine, fresh?: boolean) => Promise<WorkoutPlan>;
  onComplete: () => void;
  onClose: () => void;
}) {
  const [phase, setPhase] = useState<Phase>("loading");
  const [plan, setPlan] = useState<WorkoutPlan | null>(null);
  const [error, setError] = useState("");
  const [stepIndex, setStepIndex] = useState(0);
  const [remaining, setRemaining] = useState(0);
  const [paused, setPaused] = useState(false);
  const endAtRef = useRef(0);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);

  const steps = useMemo(() => (plan ? buildTimerSteps(plan) : []), [plan]);
  const step = steps[stepIndex];
  const exercise = plan && step ? plan.exercises[step.exerciseIndex] : null;

  // Ref agar perubahan identitas onLoad (mis. cache store berubah) tidak memuat ulang sesi yang berjalan.
  const onLoadRef = useRef(onLoad);
  onLoadRef.current = onLoad;
  const routineRef = useRef(routine);

  const load = useCallback(async (fresh = false) => {
    setPhase("loading");
    setError("");
    try {
      setPlan(await onLoadRef.current(routineRef.current, fresh));
      setPhase("overview");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Latihan belum bisa dimuat.");
      setPhase("error");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const goTo = useCallback(
    (index: number) => {
      if (index >= steps.length) {
        setPhase("done");
        vibrate([200, 100, 200]);
        return;
      }
      const next = steps[Math.max(0, index)];
      setStepIndex(Math.max(0, index));
      setRemaining(next.seconds);
      endAtRef.current = Date.now() + next.seconds * 1000;
    },
    [steps]
  );

  // Timer berbasis jam dinding agar tidak melenceng saat layar berat atau tab di latar.
  useEffect(() => {
    if (phase !== "running" || paused) return;
    const timer = setInterval(() => {
      const left = (endAtRef.current - Date.now()) / 1000;
      if (left <= 0) {
        vibrate(150);
        goTo(stepIndex + 1);
      } else {
        setRemaining(left);
      }
    }, 250);
    return () => clearInterval(timer);
  }, [goTo, paused, phase, stepIndex]);

  // Layar tetap menyala selama latihan berjalan (bila browser mendukung).
  useEffect(() => {
    if (phase !== "running") return;
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> };
    };
    nav.wakeLock
      ?.request("screen")
      .then((lock) => {
        wakeLockRef.current = lock;
      })
      .catch(() => undefined);
    return () => {
      void wakeLockRef.current?.release().catch(() => undefined);
      wakeLockRef.current = null;
    };
  }, [phase]);

  const start = () => {
    setPaused(false);
    setPhase("running");
    goTo(0);
  };

  const togglePause = () => {
    if (paused) {
      endAtRef.current = Date.now() + remaining * 1000;
      setPaused(false);
    } else {
      setPaused(true);
    }
  };

  const finish = () => {
    onComplete();
    onClose();
  };

  const shell = "fixed inset-0 z-[80] mx-auto flex w-full max-w-md flex-col";
  const pad = "pl-[max(1.25rem,env(safe-area-inset-left))] pr-[max(1.25rem,env(safe-area-inset-right))]";

  if (phase === "loading" || phase === "error") {
    return (
      <div role="dialog" aria-modal="true" aria-label={`Latihan ${routine.title}`} className={`${shell} ${pad} items-center justify-center bg-canvas text-center`}>
        <button
          type="button"
          aria-label="Tutup"
          onClick={onClose}
          className="absolute right-[max(1.25rem,env(safe-area-inset-right))] top-[max(1rem,env(safe-area-inset-top))] flex h-11 w-11 items-center justify-center rounded-full bg-surface text-ink shadow-card"
        >
          <X className="h-5 w-5" />
        </button>
        <ShibaMascot pose={phase === "loading" ? "analyzing_data" : "thoughtful_protection"} size={160} priority />
        {phase === "loading" ? (
          <p role="status" className="mt-4 text-[15px] font-semibold text-ink">
            Fitness AI menyusun latihanmu...
          </p>
        ) : (
          <>
            <p role="alert" className="mt-4 max-w-xs text-[14px] leading-snug text-ink">
              {error}
            </p>
            <button
              type="button"
              onClick={() => void load()}
              className="mt-4 flex h-12 items-center gap-2 rounded-full bg-brand-orange px-6 text-[14px] font-semibold text-white active:bg-brand-orangeDark"
            >
              <RefreshCw className="h-4 w-4" aria-hidden />
              Coba lagi
            </button>
          </>
        )}
      </div>
    );
  }

  if (!plan) return null;

  if (phase === "done") {
    return (
      <div role="dialog" aria-modal="true" aria-label="Latihan selesai" className={`${shell} ${pad} items-center justify-center bg-canvas text-center`}>
        <ShibaMascot pose="celebrating_success" size={200} priority />
        <h2 className="mt-3 text-[24px] font-semibold text-ink">Latihan selesai!</h2>
        <p className="mt-1 text-[14px] text-muted">
          {plan.exercises.length} gerakan · {formatClock(totalSeconds(steps))} menit
        </p>
        <button
          type="button"
          onClick={finish}
          className="mt-6 h-14 w-full max-w-xs rounded-full bg-brand-orange text-[15px] font-semibold text-white active:bg-brand-orangeDark"
        >
          Catat sebagai aktivitas
        </button>
      </div>
    );
  }

  if (phase === "running" && step && exercise) {
    const isWork = step.kind === "work";
    const nextStep = steps[stepIndex + 1];
    const nextName = nextStep ? plan.exercises[nextStep.exerciseIndex].name : null;
    const pct = step.seconds > 0 ? remaining / step.seconds : 0;
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Latihan ${plan.title}`}
        className={`${shell} ${pad} pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] text-white ${
          isWork ? "bg-gradient-to-b from-[#1d3358] to-ink" : "bg-gradient-to-b from-brand-blue to-[#1d3358]"
        }`}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Hentikan latihan"
            onClick={() => setPhase("overview")}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-brand-orange transition-[width] duration-300"
              style={{ width: `${((stepIndex + 1) / steps.length) * 100}%` }}
            />
          </div>
          <span className="w-12 text-right text-[12px] tabular-nums text-white/70">
            {stepIndex + 1}/{steps.length}
          </span>
        </div>

        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <span
            className={`rounded-full px-3 py-1 text-[12px] font-bold uppercase tracking-wider ${
              isWork ? "bg-brand-orange text-white" : "bg-white/20 text-white"
            }`}
          >
            {isWork ? "Gerak" : "Istirahat"}
          </span>
          <h2 className="mt-3 text-[26px] font-semibold leading-tight">
            {isWork ? exercise.name : nextName ? `Siap: ${nextName}` : "Hampir selesai"}
          </h2>
          <p className="mt-1 text-[14px] text-white/70">
            Set {step.set} dari {exercise.sets}
            {isWork && exercise.reps ? ` · ${exercise.reps}` : ""}
          </p>

          <div className="relative mt-6 h-[210px] w-[210px]">
            <svg viewBox="0 0 200 200" className="h-full w-full -rotate-90" aria-hidden>
              <circle cx="100" cy="100" r="92" fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="10" />
              <circle
                cx="100"
                cy="100"
                r="92"
                fill="none"
                stroke={isWork ? "#F2683C" : "#FFFFFF"}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={RING}
                strokeDashoffset={RING * (1 - pct)}
                className="transition-[stroke-dashoffset] duration-200 motion-reduce:transition-none"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span role="timer" aria-live="off" className="tabular-nums text-[54px] font-semibold leading-none">
                {formatClock(remaining)}
              </span>
              {paused && <span className="mt-1 text-[12px] font-semibold text-white/70">Dijeda</span>}
            </div>
          </div>

          {isWork && exercise.tip && (
            <p className="mt-6 max-w-xs text-[14px] leading-snug text-white/85">{exercise.tip}</p>
          )}
          <div className="mt-4">
            <TutorialLink query={exercise.youtubeQuery} label="Lihat cara di YouTube" dark />
          </div>
        </div>

        {nextName && (
          <p className="mb-4 text-center text-[13px] text-white/60">
            Berikutnya: {nextStep?.kind === "rest" ? "Istirahat" : nextName}
          </p>
        )}
        <div className="flex items-center justify-center gap-6">
          <button
            type="button"
            aria-label="Langkah sebelumnya"
            disabled={stepIndex === 0}
            onClick={() => goTo(stepIndex - 1)}
            className="flex h-14 w-14 items-center justify-center rounded-full bg-white/10 disabled:opacity-30"
          >
            <SkipBack className="h-6 w-6" />
          </button>
          <button
            type="button"
            aria-label={paused ? "Lanjutkan" : "Jeda"}
            onClick={togglePause}
            className="flex h-20 w-20 items-center justify-center rounded-full bg-brand-orange shadow-card active:bg-brand-orangeDark"
          >
            {paused ? <Play className="h-8 w-8" /> : <Pause className="h-8 w-8" />}
          </button>
          <button
            type="button"
            aria-label="Lewati langkah"
            onClick={() => goTo(stepIndex + 1)}
            className="flex h-14 w-14 items-center justify-center rounded-full bg-white/10"
          >
            <SkipForward className="h-6 w-6" />
          </button>
        </div>
      </div>
    );
  }

  // Ringkasan sesi sebelum mulai.
  const total = totalSeconds(steps);
  return (
    <div role="dialog" aria-modal="true" aria-label={`Latihan ${plan.title}`} className={`${shell} bg-canvas`}>
      <div className={`flex-1 overflow-y-auto ${pad} pb-6 pt-[max(1rem,env(safe-area-inset-top))]`}>
        <div className="flex items-center justify-between">
          <button
            type="button"
            aria-label="Kembali"
            onClick={onClose}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-surface text-ink shadow-card"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => void load(true)}
            className="flex h-10 items-center gap-1.5 rounded-full bg-surface px-4 text-[13px] font-semibold text-ink shadow-card"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden />
            Buat ulang
          </button>
        </div>

        <div className="relative mt-4 overflow-hidden rounded-[26px] bg-gradient-to-br from-ink via-[#1d3358] to-brand-blue p-5 text-white">
          <ShibaMascot
            pose="power_up_boost"
            size={130}
            priority
            className="pointer-events-none absolute -bottom-2 right-0 drop-shadow-[0_6px_10px_rgba(0,0,0,0.3)]"
          />
          <p className="text-[12px] font-semibold uppercase tracking-wider text-brand-orange">Fitness AI</p>
          <h2 className="mt-1 max-w-[60%] text-[24px] font-semibold leading-tight">{plan.title}</h2>
          <div className="mt-4 flex max-w-[64%] flex-wrap gap-1.5 text-[12px] font-semibold">
            <span className="flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1">
              <Clock className="h-3.5 w-3.5" aria-hidden />
              {formatClock(total)} mnt
            </span>
            <span className="flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1">
              <Dumbbell className="h-3.5 w-3.5" aria-hidden />
              {plan.exercises.length} gerakan
            </span>
            <span className="rounded-full bg-brand-orange px-2.5 py-1">{plan.intensity}</span>
          </div>
        </div>

        {plan.safetyNote && (
          <div className="mt-3 flex items-start gap-2.5 rounded-[20px] bg-brand-greenTint px-4 py-3 text-[13px] leading-snug text-brand-green">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            {plan.safetyNote}
          </div>
        )}

        <h3 className="mt-5 text-[16px] font-semibold text-ink">Gerakan</h3>
        <ol className="mt-3 flex flex-col gap-2.5">
          {plan.exercises.map((move, i) => (
            <li key={`${move.name}-${i}`} className="flex items-center gap-3 rounded-[22px] bg-surface px-4 py-3 shadow-card">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-orangeTint text-[13px] font-semibold text-brand-orange">
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-medium text-ink">{move.name}</p>
                <p className="truncate text-[12px] text-muted">
                  {move.sets} × {move.reps ?? `${move.workSeconds} dtk`}
                  {move.restSeconds > 0 ? ` · istirahat ${move.restSeconds} dtk` : ""}
                </p>
              </div>
              <TutorialLink query={move.youtubeQuery} />
            </li>
          ))}
        </ol>
        <p className="mt-3 text-[11px] leading-snug text-muted">
          Tutorial membuka hasil pencarian YouTube dari kata kunci Fitness AI. Hentikan bila terasa nyeri.
        </p>
      </div>

      <div className={`${pad} border-t border-border bg-surface pb-[max(1rem,env(safe-area-inset-bottom))] pt-3`}>
        <button
          type="button"
          onClick={start}
          className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-brand-orange text-[16px] font-semibold text-white active:bg-brand-orangeDark"
        >
          <Play className="h-5 w-5" aria-hidden />
          Mulai latihan
        </button>
      </div>
    </div>
  );
}
