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
  onStartDeliberation,
  onViewSummary,
}: {
  messages: DeliberationMessage[];
  isDeliberating: boolean;
  onStartDeliberation: () => void;
  onViewSummary: () => void;
}) {
  const [showDetails] = useState(false);

  useEffect(() => {
    if (messages.length === 0 && !isDeliberating) {
      onStartDeliberation();
    }
  }, [messages.length, isDeliberating, onStartDeliberation]);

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
          <span>Sinkronisasi multi-agen</span>
        </div>
      </div>

      <header className="mt-3">
        <span className="text-[11px] font-bold uppercase tracking-widest text-brand-orange">
          DISKUSI AGEN
        </span>
        <h1 className="mt-1 text-[22px] font-bold leading-7 tracking-tight text-ink">
          Lima pendamping AI sedang menyusun rencanamu
        </h1>
      </header>

      

      <div className="relative mt-3 flex flex-col gap-3">
        {messages.map((msg, idx) => {
          const meta = AGENT_META[msg.agent];
          const unavailable = msg.unavailable === true;
          const isMedical = msg.agent === "medical" && !unavailable;
          const isCoordinator = msg.agent === "coordinator";
          return (
            <div
              key={idx}
              className="msg-enter flex items-start gap-2.5"
              // Masuk bergantian dengan jeda 80 ms per kartu, jadi semua pesan tampil dalam < 1 detik.
              style={{ animationDelay: `${idx * 80}ms` }}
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
        })}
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
          Lihat kesimpulan
        </button>
      </div>
    </div>
  );
}
