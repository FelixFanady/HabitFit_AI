import { useEffect, useState } from "react";
import {
  Check,
  ChevronDown,
  Clock,
  Dumbbell,
  HubIcon,
  Leaf,
  RefreshCw,
  Repeat,
  Shield,
  Sparkles,
  TrendingUp,
} from "./deliberationIcons";
import { ShibaMascot } from "../components/ShibaMascot";
import { MedicalDisclaimer } from "../components/ui";
import {
  AGENT_META,
  SPECIALIST_AGENT_ORDER,
  type AgentDeliberationState,
  type AgentDomain,
  type DeliberationMessage,
} from "../types/habitfit";

function AgentIcon({ domain }: { domain: AgentDomain }) {
  switch (domain) {
    case "coordinator":
      return <HubIcon className="h-4 w-4" />;
    case "nutrition":
      return <Leaf className="h-4 w-4" />;
    case "medical":
      return <Shield className="h-4 w-4" />;
    case "fitness":
      return <Dumbbell className="h-4 w-4" />;
    case "behavioral":
      return <Repeat className="h-4 w-4" />;
    case "progress":
      return <TrendingUp className="h-4 w-4" />;
  }
}

function formatLatency(ms?: number): string | null {
  if (!ms || ms <= 0) return null;
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(1).replace(".", ",")} dtk`;
}

function RationalePreview({ text }: { text: string }) {
  const lines = text
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  return (
    <div className="mt-2.5 space-y-1.5 rounded-2xl bg-canvas p-3 text-[12px] leading-relaxed text-ink/85">
      {lines.map((raw, i) => {
        const clean = raw.replace(/[*_`]+/g, "");
        const heading = clean.match(/^#{1,6}\s*(.+)$/);
        if (heading || clean.endsWith(":") || /^pertimbangan auditabel$/i.test(clean) || /^ringkasan utama$/i.test(clean)) {
          return (
            <p key={i} className="pt-1 first:pt-0 text-[11px] font-bold uppercase tracking-wide text-muted">
              {heading ? heading[1] : clean.replace(/:$/, "")}
            </p>
          );
        }
        const bullet = clean.match(/^[-•]\s+(.+)$/);
        if (bullet) {
          return (
            <p key={i} className="flex gap-2 pl-0.5">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-orange" aria-hidden />
              <span>{bullet[1]}</span>
            </p>
          );
        }
        return <p key={i}>{clean}</p>;
      })}
    </div>
  );
}

function AgentMessageCard({
  msg,
  idx,
  isFinalCoordinator = false,
}: {
  msg: DeliberationMessage;
  idx: number;
  isFinalCoordinator?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const meta = AGENT_META[msg.agent];
  const unavailable = msg.unavailable === true;
  const isMedical = msg.agent === "medical" && !unavailable;
  const isCoordinator = msg.agent === "coordinator";
  const latency = !unavailable ? formatLatency(msg.latencyMs) : null;
  const hasRationale = Boolean(!unavailable && msg.fullRationale?.trim());

  if (isFinalCoordinator && !unavailable) {
    return (
      <div
        className="msg-enter relative flex items-start gap-3"
        style={{ animationDelay: `${idx * 60}ms` }}
      >
        <div className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-orange text-white ring-4 ring-canvas">
          <Sparkles className="h-4 w-4" />
        </div>
        <div className="relative flex-1 overflow-hidden rounded-[24px] bg-gradient-to-br from-ink via-[#1d3358] to-brand-blue p-4 text-white shadow-card">
          <ShibaMascot
            pose="approved_thumbs_up"
            size={76}
            className="pointer-events-none absolute -bottom-2 right-0 opacity-95 drop-shadow-[0_4px_10px_rgba(0,0,0,0.3)]"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#ADC7FF]">
              <Sparkles className="h-3 w-3 text-brand-orange" aria-hidden />
              Kesimpulan Coordinator AI
            </span>
          </div>
          <p className="mt-2 pr-16 break-words text-[13px] font-medium leading-relaxed text-white/95">
            {msg.message}
          </p>
        </div>
      </div>
    );
  }

  const tagClass = unavailable
    ? "bg-surface text-muted ring-1 ring-border"
    : isMedical
      ? "border border-brand-red/40 bg-surface text-brand-red"
      : `${meta.badgeBgClass} ${meta.textClass}`;

  return (
    <div
      className="msg-enter relative flex items-start gap-3"
      style={{ animationDelay: `${idx * 60}ms` }}
    >
      <div
        className={`relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white ring-4 ring-canvas ${
          unavailable ? "bg-muted/60" : meta.bgClass
        }`}
      >
        <AgentIcon domain={msg.agent} />
      </div>
      <div
        className={`min-w-0 flex-1 rounded-[24px] p-3.5 shadow-card ${
          unavailable
            ? "bg-canvas ring-1 ring-border"
            : isMedical
              ? "bg-brand-redTint ring-1 ring-brand-red/15"
              : isCoordinator
                ? "bg-brand-blueTint ring-1 ring-brand-blue/10"
                : "bg-surface"
        }`}
      >
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className={`truncate text-sm font-bold ${unavailable ? "text-muted" : meta.textClass}`}>
              {meta.fullName}
            </span>
            {latency && (
              <span className="inline-flex shrink-0 items-center gap-0.5 text-[10px] font-medium text-muted">
                <Clock className="h-2.5 w-2.5" aria-hidden />
                {latency}
              </span>
            )}
          </div>
          <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${tagClass}`}>
            {msg.tag}
          </span>
        </div>
        <p
          className={`break-words text-[13px] leading-relaxed ${
            unavailable ? "italic text-muted" : "text-ink"
          }`}
        >
          {msg.message}
        </p>
        {hasRationale && (
          <div className="mt-2">
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => setExpanded((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-full bg-canvas px-2.5 py-1 text-[11px] font-semibold text-muted transition-colors hover:text-ink"
            >
              <span>{expanded ? "Sembunyikan alasan" : "Lihat alasan audit"}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-200 ${expanded ? "rotate-180" : ""}`}
                aria-hidden
              />
            </button>
            {expanded && msg.fullRationale && <RationalePreview text={msg.fullRationale} />}
          </div>
        )}
      </div>
    </div>
  );
}

function AgentSkeletonCard({
  domain,
  status,
  attempts,
}: {
  domain: AgentDomain;
  status: "pending" | "queued" | "retrying";
  attempts: number;
}) {
  const meta = AGENT_META[domain];
  const isQueueing = status === "queued" || status === "retrying";
  const badgeText =
    status === "queued"
      ? `Antrean ulang #${attempts}`
      : status === "retrying"
        ? `Mencoba ulang #${attempts}`
        : domain === "coordinator"
          ? "Menyusun kesimpulan..."
          : "Menyusun...";

  return (
    <div
      data-testid={`agent-skeleton-${domain}`}
      className="relative flex items-start gap-3"
      aria-busy="true"
      aria-label={`${meta.fullName} sedang memproses`}
    >
      <div
        className={`relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white opacity-85 ring-4 ring-canvas ${meta.bgClass}`}
      >
        <AgentIcon domain={domain} />
      </div>
      <div className="flex-1 rounded-[24px] bg-surface p-3.5 shadow-card ring-1 ring-border/60">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className={`text-sm font-bold ${meta.textClass}`}>{meta.fullName}</span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
              isQueueing
                ? "bg-brand-orangeTint text-brand-orangeDark"
                : "bg-canvas text-muted"
            }`}
          >
            {badgeText}
          </span>
        </div>
        <div className="animate-pulse space-y-2">
          <div className="h-3 w-11/12 rounded-full bg-border/70" />
          <div className="h-3 w-3/4 rounded-full bg-border/50" />
        </div>
      </div>
    </div>
  );
}

export function DeliberationScreen({
  messages,
  agentStates,
  isDeliberating,
  isSynthesizing = false,
  onStartDeliberation,
  onViewSummary,
}: {
  messages: DeliberationMessage[];
  agentStates?: AgentDeliberationState[];
  isDeliberating: boolean;
  isSynthesizing?: boolean;
  onStartDeliberation: () => void;
  onViewSummary: () => void;
}) {
  useEffect(() => {
    if (messages.length === 0 && !isDeliberating) {
      onStartDeliberation();
    }
  }, [messages.length, isDeliberating, onStartDeliberation]);

  const stateByDomain = new Map<AgentDomain, AgentDeliberationState>(
    (agentStates ?? []).map((item) => [item.domain, item])
  );
  const doneCount = SPECIALIST_AGENT_ORDER.filter((domain) => {
    const st = stateByDomain.get(domain);
    if (st) return st.status === "done";
    return messages.some((m) => m.agent === domain);
  }).length;
  const queuedCount = (agentStates ?? []).filter(
    (s) => s.status === "queued" || s.status === "retrying"
  ).length;
  const showProgressiveCards = isDeliberating || (agentStates?.length ?? 0) > 0;
  const coordinatorMsgs = messages.filter((m) => m.agent === "coordinator");
  const coordinatorIntro = coordinatorMsgs[0];
  const coordinatorSummary = coordinatorMsgs.length > 1 ? coordinatorMsgs[coordinatorMsgs.length - 1] : undefined;
  const progressPct = !isDeliberating
    ? 100
    : Math.min(95, Math.round(((doneCount + (isSynthesizing ? 0.5 : 0)) / 5.5) * 100));

  return (
    <div className="mx-auto screen-pad flex min-h-dvh w-full max-w-md flex-col pb-0">
      <div className="flex items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider ${
            isDeliberating
              ? "bg-brand-orangeTint text-brand-orangeDark"
              : "bg-brand-greenTint text-brand-green"
          }`}
        >
          {isDeliberating ? (
            <span className="h-2 w-2 animate-pulse rounded-full bg-brand-orange" />
          ) : (
            <Check className="h-3.5 w-3.5" strokeWidth={2.75} aria-hidden />
          )}
          {isDeliberating ? "DISKUSI AKTIF" : "DELIBERASI SELESAI"}
        </span>
        <div className="flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-1 text-[11px] font-semibold text-muted shadow-sm">
          <RefreshCw className={`h-3 w-3 ${isDeliberating ? "animate-spin text-brand-orange" : "text-brand-green"}`} />
          <span className="tabular-nums">
            {isDeliberating ? `${doneCount}/5 AI selesai` : "5/5 AI selesai"}
          </span>
        </div>
      </div>

      <header className="mt-3">
        <span className="text-[11px] font-bold uppercase tracking-widest text-brand-orange">
          DISKUSI AGEN
        </span>
        <h1 className="mt-1 text-[22px] font-bold leading-7 tracking-tight text-ink">
          {isDeliberating
            ? "Lima pendamping AI sedang menyusun rencanamu"
            : "Rencana siap dari diskusi lima AI"}
        </h1>
        <p className="mt-1 text-xs leading-relaxed text-muted">
          {isDeliberating
            ? "Medical AI menetapkan batas aman dulu, lalu keempat agen lain menyusun saran."
            : "Ketuk 'Lihat alasan audit' pada kartu agen untuk membaca pertimbangan lengkapnya."}
        </p>

        {/* Progress bar deliberasi */}
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-border/70">
          <div
            className={`h-full rounded-full transition-[width] duration-500 ${
              isDeliberating ? "bg-brand-orange" : "bg-brand-green"
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {isDeliberating && queuedCount > 0 && (
          <p className="mt-2.5 rounded-2xl bg-brand-orangeTint px-3.5 py-2 text-[12px] font-medium text-brand-orangeDark">
            {queuedCount} AI dalam antrean ulang otomatis — tetap mencoba sampai hasil diterima.
          </p>
        )}
      </header>

      <div className="relative mt-4 flex flex-col gap-3">
        {/* Garis timeline vertikal di belakang avatar agen */}
        <span
          aria-hidden
          className="pointer-events-none absolute bottom-6 left-[17px] top-6 w-0.5 bg-border/80"
        />
        {showProgressiveCards ? (
          <>
            {coordinatorIntro && (
              <AgentMessageCard msg={coordinatorIntro} idx={0} />
            )}
            {SPECIALIST_AGENT_ORDER.map((domain, idx) => {
              const st = stateByDomain.get(domain);
              const msg = st?.message ?? messages.find((m) => m.agent === domain);
              if (msg) {
                return (
                  <AgentMessageCard
                    key={domain}
                    msg={msg}
                    idx={idx + 1}
                  />
                );
              }
              return (
                <AgentSkeletonCard
                  key={domain}
                  domain={domain}
                  status={st?.status === "queued" || st?.status === "retrying" ? st.status : "pending"}
                  attempts={st?.attempts ?? 0}
                />
              );
            })}
            {isSynthesizing && !coordinatorSummary && (
              <AgentSkeletonCard domain="coordinator" status="pending" attempts={0} />
            )}
            {coordinatorSummary && (
              <AgentMessageCard msg={coordinatorSummary} idx={6} isFinalCoordinator />
            )}
          </>
        ) : (
          messages.map((msg, idx) => (
            <AgentMessageCard
              key={idx}
              msg={msg}
              idx={idx}
              isFinalCoordinator={msg.agent === "coordinator" && idx > 0 && idx === messages.length - 1}
            />
          ))
        )}
      </div>

      <MedicalDisclaimer className="mt-6 mb-6" />

      {/* Tombol menempel di bawah layar agar selalu terjangkau ibu jari */}
      <div className="sticky bottom-0 z-20 -mx-4 mt-auto border-t border-border/50 bg-canvas/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
        <button
          type="button"
          onClick={onViewSummary}
          disabled={isDeliberating}
          className="flex h-14 w-full items-center justify-center rounded-full bg-brand-orange text-[15px] font-semibold text-white shadow-card active:bg-brand-orangeDark disabled:opacity-60"
        >
          {isDeliberating ? `Menunggu ${5 - doneCount > 0 ? `${5 - doneCount} AI lagi...` : "kesimpulan..."}` : "Lihat kesimpulan"}
        </button>
      </div>
    </div>
  );
}
