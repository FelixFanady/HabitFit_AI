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
import { AGENT_META, type AgentDomain, type DeliberationMessage } from "../types/habitfit";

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

export function DeliberationScreen({
  messages,
  isDeliberating,
  providerSummary,
  onStartDeliberation,
  onViewSummary,
}: {
  messages: DeliberationMessage[];
  isDeliberating: boolean;
  providerSummary: string | null;
  onStartDeliberation: () => void;
  onViewSummary: () => void;
}) {
  const [showDetails] = useState(false);

  useEffect(() => {
    if (messages.length === 0) {
      onStartDeliberation();
    }
  }, [messages.length, onStartDeliberation]);

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 py-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-brand-orange" />
          <span className="text-[10px] font-bold uppercase tracking-wider text-brand-orange">
            {isDeliberating ? "DISKUSI AKTIF" : "DELIBERASI SELESAI"}
          </span>
        </div>
        <div className="flex items-center gap-1 text-[11px] font-medium text-muted">
          <RefreshCw className={`h-3.5 w-3.5 ${isDeliberating ? "animate-spin" : ""}`} />
          <span>Sinkronisasi multi-agen</span>
        </div>
      </div>

      <header className="mt-3">
        <span className="text-[10px] font-bold uppercase tracking-widest text-brand-orange">
          DISKUSI AGEN
        </span>
        <h1 className="mt-1 text-[22px] font-bold leading-7 tracking-tight text-ink">
          Lima pendamping AI sedang menyusun rencanamu
        </h1>
        <p className="mt-1 text-xs leading-5 text-muted">
          Setiap agen memberi usulan, lalu saling mengoreksi. Coordinator merangkum
          hasilnya.
        </p>
      </header>

      <div className="no-scrollbar -mx-4 mt-3 overflow-x-auto px-4 pb-2">
        <div className="flex w-max items-center gap-1.5">
          {(["nutrition", "medical", "fitness", "behavioral", "progress"] as const).map(
            (domain) => {
              const meta = AGENT_META[domain];
              return (
                <div
                  key={domain}
                  className="flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1"
                >
                  <span className={`h-2 w-2 rounded-full ${meta.bgClass}`} />
                  <span className="text-[11px] font-semibold text-ink">
                    {meta.fullName}
                  </span>
                </div>
              );
            }
          )}
        </div>
      </div>

      <div className="relative mt-3 flex flex-col gap-3">
        {messages.map((msg, idx) => {
          const meta = AGENT_META[msg.agent];
          const isMedical = msg.agent === "medical";
          const isCoordinator = msg.agent === "coordinator";
          return (
            <div key={idx} className="flex items-start gap-2.5">
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] text-white ${meta.bgClass}`}
              >
                <AgentIcon domain={msg.agent} />
              </div>
              <div
                className={`flex-1 rounded-[14px] border border-border p-3.5 ${
                  isMedical
                    ? "bg-brand-redTint"
                    : isCoordinator
                      ? "bg-brand-blueTint"
                      : "bg-surface"
                }`}
              >
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className={`text-sm font-bold ${meta.textClass}`}>
                    {meta.fullName}
                  </span>
                  {isMedical ? (
                    <span className="rounded-full border border-brand-red bg-brand-redTint px-2 py-0.5 text-[10px] font-semibold text-brand-red">
                      {msg.tag}
                    </span>
                  ) : (
                    <span className="text-[11px] text-muted">{msg.tag}</span>
                  )}
                </div>
                <p className="text-xs leading-relaxed text-ink">{msg.message}</p>
                {showDetails && msg.fullRationale && (
                  <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-canvas p-2.5 font-sans text-[11px] leading-relaxed text-muted">
                    {msg.fullRationale}
                  </pre>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-6 flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onViewSummary}
          className="flex h-12 w-full items-center justify-center rounded-[10px] bg-brand-orange text-sm font-bold text-white active:bg-brand-orangeDark"
        >
          Lihat kesimpulan
        </button>
      </div>
    </div>
  );
}
