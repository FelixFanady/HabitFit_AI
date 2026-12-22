import { useEffect, useRef, useState, type ReactElement } from "react";
import { RefreshCw, Send, ShieldAlert, Sparkles, Trash2, X } from "lucide-react";
import { ShibaMascot } from "./ShibaMascot";
import {
  describeApiError,
  sendRagChat,
} from "../lib/api";
import { todayISO } from "../lib/health";
import type { useHabitFitStore } from "../hooks/useHabitFitStore";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  blocked?: boolean;
  sources?: string[];
  pending?: boolean;
}

interface QueuedChatJob {
  clientId: string;
  text: string;
}

const WELCOME_MESSAGE: ChatMessage = {
  id: "welcome",
  role: "assistant",
  content:
    "Halo! Aku asisten HabitFit. Aku sudah membaca profil, target kalori/protein, jadwal latihan, dan catatan makanmu hari ini. Mau tanya soal gym, nutrisi, atau progres kesehatanmu?",
};

const QUICK_PROMPTS = [
  "Saran latihan gym yang aman buat kondisiku?",
  "Cek sisa kalori & protein aku hari ini",
  "Menu makan tinggi protein yang aman buat alergiku?",
  "Tips pemulihan setelah latihan hari ini",
];

function cacheKeyFor(email?: string): string {
  return `habitfit_chat_cache_${(email || "guest").toLowerCase()}`;
}

function loadCachedMessages(email?: string): ChatMessage[] {
  try {
    const raw = localStorage.getItem(cacheKeyFor(email));
    if (!raw) return [WELCOME_MESSAGE];
    const parsed = JSON.parse(raw) as ChatMessage[];
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // Abaikan cache rusak.
  }
  return [WELCOME_MESSAGE];
}

function renderInlineFormatting(text: string) {
  const parts = text.split(/(\*\*[\s\S]+?\*\*|\*[^*\n]+?\*|`[^`\n]+?`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-ink">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return (
        <em key={idx} className="italic text-ink/90">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <span key={idx} className="rounded bg-canvas px-1 py-0.5 text-[12px] font-semibold">
          {part.slice(1, -1)}
        </span>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function FormattedChatText({ content }: { content: string }) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactElement[] = [];
  let listItems: { ordered: boolean; text: string }[] = [];

  const flushList = (keyPrefix: string) => {
    if (listItems.length === 0) return;
    const isOrdered = listItems[0].ordered;
    const ListTag = isOrdered ? "ol" : "ul";
    blocks.push(
      <ListTag
        key={`${keyPrefix}-list`}
        className={`space-y-1.5 pl-5 ${isOrdered ? "list-decimal" : "list-disc"} marker:text-brand-orange`}
      >
        {listItems.map((item, idx) => (
          <li key={idx} className="pl-0.5 leading-relaxed">
            {renderInlineFormatting(item.text)}
          </li>
        ))}
      </ListTag>
    );
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(`b-${idx}`);
      return;
    }

    const headingMatch = line.match(/^#{1,3}\s+(.+)$/);
    if (headingMatch) {
      flushList(`h-${idx}`);
      blocks.push(
        <p key={`h-${idx}`} className="pt-1 font-semibold text-ink">
          {renderInlineFormatting(headingMatch[1])}
        </p>
      );
      return;
    }

    const bulletMatch = line.match(/^[-*•]\s+(.+)$/);
    if (bulletMatch) {
      if (listItems.length > 0 && listItems[0].ordered) flushList(`m-${idx}`);
      listItems.push({ ordered: false, text: bulletMatch[1] });
      return;
    }

    const orderedMatch = line.match(/^\d+\.\s+(.+)$/);
    if (orderedMatch) {
      if (listItems.length > 0 && !listItems[0].ordered) flushList(`o-${idx}`);
      listItems.push({ ordered: true, text: orderedMatch[1] });
      return;
    }

    flushList(`p-${idx}`);
    blocks.push(
      <p key={`p-${idx}`} className="leading-relaxed">
        {renderInlineFormatting(line)}
      </p>
    );
  });

  flushList("end");
  return <div className="space-y-2 break-words">{blocks}</div>;
}

export function HabitChatSheet({
  store,
  initialPrompt,
  onConsumeInitialPrompt,
  onNotify,
  onClose,
}: {
  store: ReturnType<typeof useHabitFitStore>;
  initialPrompt?: string | null;
  onConsumeInitialPrompt?: () => void;
  onNotify?: (msg: { title: string; detail?: string; success?: boolean }) => void;
  onClose: () => void;
}) {
  const userEmail = store.session?.email || store.profile.email;
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadCachedMessages(userEmail));
  const [input, setInput] = useState("");
  const [processingQueue, setProcessingQueue] = useState(false);
  const [retryAttempt, setRetryAttempt] = useState(0);

  const mountedRef = useRef(true);
  const queueRef = useRef<QueuedChatJob[]>([]);
  const workerRunningRef = useRef(false);
  const messagesRef = useRef(messages);
  messagesRef.current = messages;
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Simpan riwayat chat di localStorage perangkat setiap kali pesan non-pending berubah.
  useEffect(() => {
    try {
      const persistable = messages.filter((m) => !m.pending);
      localStorage.setItem(cacheKeyFor(userEmail), JSON.stringify(persistable));
    } catch {
      // Abaikan bila storage penuh.
    }
  }, [messages, userEmail]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, processingQueue, retryAttempt]);

  const lastAutoPromptRef = useRef<string | null>(null);
  useEffect(() => {
    const prompt = (initialPrompt || "").trim();
    if (!prompt || lastAutoPromptRef.current === prompt) return;
    lastAutoPromptRef.current = prompt;
    handleSend(prompt);
    onConsumeInitialPrompt?.();
  }, [initialPrompt, onConsumeInitialPrompt]);

  const buildUserContext = () => {
    const today = todayISO();
    const todayMeals = store.loggedMeals
      .filter((m) => m.loggedDate === today)
      .slice(0, 10)
      .map((m) => ({
        name: m.name,
        calories_kcal: m.caloriesKcal,
        protein_g: m.proteinG,
        safety_status: m.safetyStatus,
        meal_type: m.mealType,
      }));
    return {
      targets: {
        calories_kcal: store.targetCalories,
        protein_g: store.targetProteinG,
      },
      today_intake: {
        calories_kcal: store.consumedCalories,
        protein_g: store.consumedProtein,
        remaining_calories_kcal: store.remainingCalories,
      },
      streak_days: store.streakDays,
      latest_weight_kg: store.latestWeight,
      logged_meals: todayMeals,
      agendas: store.agendas.slice(0, 12).map((a) => ({
        time: a.timeLabel,
        title: a.title,
        completed: a.isCompleted,
      })),
      weekly_routines: store.weeklyRoutines.slice(0, 7).map((r) => ({
        day: r.dayOfWeek,
        title: r.title,
        time: r.timeLabel,
        duration_minutes: r.durationMinutes,
        type: r.icon,
      })),
      weight_history: store.weightHistory.slice(0, 7).map((w) => ({
        date: w.isoDate,
        weight_kg: w.weightKg,
        delta_kg: w.deltaKg,
      })),
      ai_plan: store.aiPlan
        ? {
            summary: store.aiPlan.summary,
            medical_adjustment_note: store.medicalAdjustmentDetail,
            safety_notes: store.aiPlan.safetyNotes,
            nutrition: store.aiPlan.nutrition,
            movement: store.aiPlan.movement,
            habit: store.aiPlan.habit,
          }
        : {},
    };
  };

  const processQueue = async () => {
    if (workerRunningRef.current) return;
    workerRunningRef.current = true;
    if (mountedRef.current) setProcessingQueue(true);

    const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

    try {
      while (queueRef.current.length > 0 && mountedRef.current) {
        const job = queueRef.current[0];
        let attempt = 0;

        while (mountedRef.current) {
          attempt += 1;
          setRetryAttempt(attempt);

          const historyPayload = messagesRef.current
            .filter((m) => m.id !== "welcome" && !m.blocked && !m.pending && m.id !== job.clientId)
            .slice(-6)
            .map((m) => ({ role: m.role, content: m.content }));

          const res = await sendRagChat({
            message: job.text,
            clientId: job.clientId,
            history: historyPayload,
            profile: store.profile,
            userContext: buildUserContext(),
            token: store.session?.token,
            consent: store.consent,
          });

          if (!mountedRef.current) return;

          if (res.ok) {
            setMessages((prev) => [
              ...prev.map((m) => (m.id === job.clientId ? { ...m, pending: false } : m)),
              {
                id: `a-${job.clientId}`,
                role: "assistant",
                content: res.data.reply,
                blocked: res.data.blocked,
                sources: res.data.retrieved_sources,
              },
            ]);
            queueRef.current.shift();
            setRetryAttempt(0);
            break;
          }

          if (res.kind === "unauthorized" || res.kind === "forbidden") {
            setMessages((prev) => [
              ...prev.map((m) => (m.id === job.clientId ? { ...m, pending: false } : m)),
              {
                id: `auth-${job.clientId}`,
                role: "assistant",
                content: describeApiError(res.kind),
                blocked: true,
              },
            ]);
            queueRef.current.shift();
            setRetryAttempt(0);
            break;
          }

          // Error sementara (timeout, network, 429, 503): tetap di antrean dan coba lagi otomatis.
          const backoffMs = Math.min(8000, 1500 * Math.min(attempt, 5));
          await sleep(backoffMs);
        }
      }
    } finally {
      workerRunningRef.current = false;
      if (mountedRef.current) {
        setProcessingQueue(false);
        setRetryAttempt(0);
      }
    }
  };

  const handleSend = (rawText?: string) => {
    const text = (rawText ?? input).trim();
    if (!text) return;

    const clientId = `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const userMsg: ChatMessage = {
      id: clientId,
      role: "user",
      content: text,
      pending: true,
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!rawText) setInput("");

    queueRef.current.push({ clientId, text });
    void processQueue();
  };

  const handleClearHistory = () => {
    queueRef.current = [];
    setMessages([WELCOME_MESSAGE]);
    setProcessingQueue(false);
    setRetryAttempt(0);
    try {
      localStorage.removeItem(cacheKeyFor(userEmail));
    } catch {
      // Abaikan.
    }
    onNotify?.({ title: "Riwayat obrolan dihapus", detail: "Percakapan dimulai ulang" });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tanya HabitFit AI"
      className="fixed inset-0 z-50 flex flex-col justify-end bg-ink/45 backdrop-blur-[2px]"
    >
      <div className="mx-auto flex h-[86dvh] w-full max-w-md flex-col rounded-t-[28px] bg-canvas shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border/70 px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-orangeTint">
              <ShibaMascot pose="friendly_greeting" size={34} />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h2 className="text-[20px] font-semibold tracking-tight text-ink">Tanya HabitFit AI</h2>
                <span className="inline-flex items-center gap-0.5 rounded-full bg-brand-blueTint px-2 py-0.5 text-[10px] font-semibold text-brand-blue">
                  <Sparkles className="h-2.5 w-2.5" />
                  RAG
                </span>
              </div>
              <p className="text-[11px] text-muted">
                Tersimpan di perangkat • Gym, nutrisi &amp; data kesehatanmu
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {messages.length > 1 && (
              <button
                type="button"
                onClick={() => void handleClearHistory()}
                aria-label="Hapus riwayat obrolan"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-surface text-muted active:bg-border/60"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup obrolan"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-surface text-ink/70 active:bg-border/60"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
          {messages.map((msg) => {
            const isUser = msg.role === "user";
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed shadow-card ${
                    isUser
                      ? "rounded-br-sm bg-brand-orange text-white"
                      : msg.blocked
                        ? "rounded-bl-sm border border-brand-red/30 bg-brand-redTint text-ink"
                        : "rounded-bl-sm bg-surface text-ink"
                  }`}
                >
                  {msg.blocked && (
                    <div className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-brand-red">
                      <ShieldAlert className="h-3.5 w-3.5" />
                      <span>Di luar topik / dibatasi</span>
                    </div>
                  )}
                  {isUser ? (
                    <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                  ) : (
                    <FormattedChatText content={msg.content} />
                  )}
                  {msg.pending && (
                    <p className="mt-1 text-[10px] text-white/80">Dalam antrean kirim...</p>
                  )}
                  {msg.sources && msg.sources.length > 0 && (
                    <p className="mt-1.5 border-t border-border/50 pt-1 text-[10px] text-muted">
                      Konteks: {msg.sources.join(" • ")}
                    </p>
                  )}
                </div>
              </div>
            );
          })}

          {processingQueue && (
            <div className="flex items-start">
              <div className="rounded-2xl rounded-bl-sm bg-surface px-4 py-3 shadow-card">
                {retryAttempt > 1 ? (
                  <div className="flex items-center gap-2 text-[12px] font-medium text-brand-orange">
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    <span>Menunggu antrean AI (percobaan #{retryAttempt})...</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <span className="h-2 w-2 animate-bounce rounded-full bg-brand-orange [animation-delay:0ms]" />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-brand-orange [animation-delay:150ms]" />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-brand-orange [animation-delay:300ms]" />
                  </div>
                )}
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Saran pertanyaan cepat — selalu tersedia agar tinggal tekan kapan saja */}
        <div className="border-t border-border/50 bg-surface/95 px-3 pt-2 pb-1">
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => handleSend(q)}
                className="shrink-0 rounded-full border border-border bg-canvas px-3 py-1.5 text-[12px] font-medium text-ink active:bg-brand-orangeTint"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="bg-surface px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-1.5"
        >
          <div className="flex items-center gap-2 rounded-full border border-border bg-canvas px-3.5 py-1.5">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Tanya tentang gym, nutrisi, atau progresmu..."
              maxLength={500}
              className="flex-1 bg-transparent text-[13px] text-ink placeholder:text-muted focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim()}
              aria-label="Kirim pertanyaan"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-orange text-white disabled:opacity-45"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
