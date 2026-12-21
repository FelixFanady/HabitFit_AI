import { useEffect, useState } from "react";
import {
  Dumbbell,
  HubIcon,
  Leaf,
  RefreshCw,
  Repeat,
  Shield,
  TrendingUp,
} from "./deliberationIcons";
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
      return <HubIcon className="h-5 w-5" />;
    case "nutrition":
      return <Leaf className="h-5 w-5" />;
    case "medical":
      return <Shield className="h-5 w-5" />;
    case "fitness":
      return <Dumbbell className="h-5 w-5" />;
    case "behavioral":
      return <Repeat className="h-5 w-5" />;
    case "progress":
      return <TrendingUp className="h-5 w-5" />;
  }
}

function AgentMessageCard({
  msg,
  idx,
  showDetails,
}: {
  msg: DeliberationMessage;
  idx: number;
  showDetails: boolean;
}) {
  const meta = AGENT_META[msg.agent];
  const unavailable = msg.unavailable === true;
  const isMedical = msg.agent === "medical" && !unavailable;
  const isCoordinator = msg.agent === "coordinator";
  return (
    <div
      className="msg-enter flex items-start gap-2.5"
      style={{ animationDelay: `${idx * 60}ms` }}
    >
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white ${meta.bgClass}`}
      >
        <AgentIcon domain={msg.agent} />
      </div>
      <div
        className={`flex-1 rounded-[24px] p-3.5 shadow-card ${
          unavailable
            ? "bg-canvas ring-1 ring-border"
            : isMedical
              ? "bg-brand-redTint"
              : isCoordinator
                ? "bg-brand-blueTint"
                : "bg-surface"
        }`}
      >
        <div className="mb-1 flex items-center justify-between gap-2">
          <span className={`text-sm font-bold ${unavailable ? "text-muted" : meta.textClass}`}>
            {meta.fullName}
          </span>
          {isMedical ? (
            <span className="rounded-full border border-brand-red bg-brand-redTint px-2 py-0.5 text-[11px] font-semibold text-brand-red">
              {msg.tag}
            </span>
          ) : (
            <span className="text-[11px] text-muted">{msg.tag}</span>
          )}
        </div>
        <p
          className={`break-words text-[13px] leading-relaxed ${
            unavailable ? "italic text-muted" : "text-ink"
          }`}
        >
          {msg.message}
        </p>
        {showDetails && msg.fullRationale && (
          <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-canvas p-2.5 font-sans text-[11px] leading-relaxed text-muted">
            {msg.fullRationale}
          </pre>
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
      className="flex items-start gap-2.5"
      aria-busy="true"
      aria-label={`${meta.fullName} sedang memproses`}
    >
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white opacity-80 ${meta.bgClass}`}
      >
        <AgentIcon domain={domain} />
      </div>
      <div className="flex-1 rounded-[24px] bg-surface p-3.5 shadow-card ring-1 ring-border/60">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className={`text-sm font-bold ${meta.textClass}`}>{meta.fullName}</span>
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
              isQueueing
                ? "bg-brand-orangeTint text-brand-orange"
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
  const [showDetails] = useState(false);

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

  return (
    <div className="mx-auto screen-pad flex min-h-dvh w-full max-w-md flex-col pb-0">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-brand-orange" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-brand-orange">
            {isDeliberating ? "DISKUSI AKTIF" : "DELIBERASI SELESAI"}
          </span>
        </div>
        <div className="flex items-center gap-1 text-[11px] font-medium text-muted">
          <RefreshCw className={`h-3.5 w-3.5 ${isDeliberating ? "animate-spin" : ""}`} />
          <span>
            {isDeliberating ? `${doneCount}/5 AI selesai` : "Sinkronisasi multi-agen"}
          </span>
        </div>
      </div>

      <header className="mt-3">
        <span className="text-[11px] font-bold uppercase tracking-widest text-brand-orange">
          DISKUSI AGEN
        </span>
        <h1 className="mt-1 text-[22px] font-bold leading-7 tracking-tight text-ink">
          Lima pendamping AI sedang menyusun rencanamu
        </h1>
        {isDeliberating && queuedCount > 0 && (
          <p className="mt-1.5 rounded-xl bg-brand-orangeTint px-3 py-1.5 text-[12px] font-medium text-brand-orange">
            {queuedCount} AI dalam antrean ulang otomatis — tetap mencoba sampai hasil diterima.
          </p>
        )}
      </header>

      <div className="relative mt-3 flex flex-col gap-3">
        {showProgressiveCards ? (
          <>
            {coordinatorIntro && (
              <AgentMessageCard msg={coordinatorIntro} idx={0} showDetails={showDetails} />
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
                    showDetails={showDetails}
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
              <AgentMessageCard msg={coordinatorSummary} idx={6} showDetails={showDetails} />
            )}
          </>
        ) : (
          messages.map((msg, idx) => (
            <AgentMessageCard key={idx} msg={msg} idx={idx} showDetails={showDetails} />
          ))
        )}
      </div>

      <MedicalDisclaimer className="mt-5 mb-6" />

      {/* Tombol menempel di bawah layar agar selalu terjangkau ibu jari */}
      <div className="sticky bottom-0 -mx-4 mt-auto bg-canvas/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
        <button
          type="button"
          onClick={onViewSummary}
          disabled={isDeliberating}
          className="flex h-14 w-full items-center justify-center rounded-full bg-brand-orange text-[15px] font-semibold text-white active:bg-brand-orangeDark disabled:opacity-60"
        >
          {isDeliberating ? `Menunggu ${5 - doneCount > 0 ? `${5 - doneCount} AI lagi...` : "kesimpulan..."}` : "Lihat kesimpulan"}
        </button>
      </div>
    </div>
  );
}
