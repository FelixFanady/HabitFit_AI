import { useEffect, useRef, useState } from "react";
import { Clock } from "lucide-react";

export const ITEM_HEIGHT = 44;
const VISIBLE_ROWS = 5;
const WHEEL_HEIGHT = ITEM_HEIGHT * VISIBLE_ROWS;
const SIDE_PADDING = (WHEEL_HEIGHT - ITEM_HEIGHT) / 2;

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = Array.from({ length: 60 }, (_, i) => i);

const pad = (n: number) => String(n).padStart(2, "0");

export function parseTime(value: string): { hour: number; minute: number } {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  const hour = match ? Number(match[1]) : 6;
  const minute = match ? Number(match[2]) : 0;
  return {
    hour: Number.isInteger(hour) && hour >= 0 && hour <= 23 ? hour : 6,
    minute: Number.isInteger(minute) && minute >= 0 && minute <= 59 ? minute : 0,
  };
}

export function formatTime(hour: number, minute: number): string {
  return `${pad(hour)}:${pad(minute)}`;
}

function Wheel({
  label,
  values,
  value,
  onChange,
}: {
  label: string;
  values: number[];
  value: number;
  onChange: (next: number) => void;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const index = Math.max(0, values.indexOf(value));

  // Posisikan roda ke nilai awal tanpa animasi saat pertama tampil.
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = index * ITEM_HEIGHT;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const scrollToIndex = (i: number, smooth: boolean) => {
    ref.current?.scrollTo?.({ top: i * ITEM_HEIGHT, behavior: smooth ? "smooth" : "auto" });
    if (ref.current && !ref.current.scrollTo) ref.current.scrollTop = i * ITEM_HEIGHT;
  };

  return (
    <div className="relative flex-1">
      <p className="mb-1 text-center text-[11px] font-semibold uppercase tracking-wider text-muted">
        {label}
      </p>
      <div className="relative" style={{ height: WHEEL_HEIGHT }}>
        {/* Pita penanda baris terpilih */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-1 rounded-xl bg-brand-orangeTint"
          style={{ top: SIDE_PADDING, height: ITEM_HEIGHT }}
        />
        <div
          ref={ref}
          role="listbox"
          aria-label={label}
          tabIndex={0}
          onScroll={(e) => {
            const i = Math.min(
              values.length - 1,
              Math.max(0, Math.round(e.currentTarget.scrollTop / ITEM_HEIGHT))
            );
            if (values[i] !== value) onChange(values[i]);
          }}
          onKeyDown={(e) => {
            if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
            e.preventDefault();
            const next = Math.min(values.length - 1, Math.max(0, index + (e.key === "ArrowDown" ? 1 : -1)));
            onChange(values[next]);
            scrollToIndex(next, true);
          }}
          className="no-scrollbar relative h-full snap-y snap-mandatory overflow-y-auto overscroll-contain outline-none"
          style={{ paddingTop: SIDE_PADDING, paddingBottom: SIDE_PADDING, touchAction: "pan-y" }}
        >
          {values.map((v, i) => (
            <div
              key={v}
              role="option"
              aria-selected={v === value}
              onClick={() => {
                onChange(v);
                scrollToIndex(i, true);
              }}
              className={`flex snap-center items-center justify-center text-[22px] tabular-nums transition-colors ${
                v === value ? "font-semibold text-brand-orangeDark" : "text-muted"
              }`}
              style={{ height: ITEM_HEIGHT }}
            >
              {pad(v)}
            </div>
          ))}
        </div>
        {/* Pudar atas dan bawah memberi kesan roda */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-surface to-transparent"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-surface to-transparent"
        />
      </div>
    </div>
  );
}

/**
 * Pemilih jam bergaya roda putar. Tombol menampilkan jam saat ini. Ditekan, muncul panel
 * dengan dua roda (jam dan menit) yang bisa diputar atau digeser, lalu Simpan.
 */
export function WheelTimePicker({
  id,
  value,
  onChange,
  title = "Pilih jam",
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  title?: string;
}) {
  const [open, setOpen] = useState(false);
  const initial = parseTime(value);
  const [hour, setHour] = useState(initial.hour);
  const [minute, setMinute] = useState(initial.minute);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const openSheet = () => {
    const current = parseTime(value);
    setHour(current.hour);
    setMinute(current.minute);
    setOpen(true);
  };

  return (
    <>
      <button
        id={id}
        type="button"
        onClick={openSheet}
        aria-haspopup="dialog"
        className="mt-1.5 flex h-11 w-full items-center justify-between rounded-2xl border border-transparent bg-surface px-3 text-sm font-semibold text-ink shadow-card outline-none focus:border-brand-orange"
      >
        <span className="tabular-nums">{formatTime(initial.hour, initial.minute)}</span>
        <Clock className="h-4 w-4 text-brand-orange" aria-hidden />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-[28px] bg-surface px-5 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-border" />
            <h2 className="text-center text-[17px] font-semibold text-ink">{title}</h2>

            <div className="mt-3 flex items-center gap-2">
              <Wheel label="Jam" values={HOURS} value={hour} onChange={setHour} />
              <span aria-hidden className="pt-5 text-[28px] font-semibold text-ink">
                :
              </span>
              <Wheel label="Menit" values={MINUTES} value={minute} onChange={setMinute} />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="h-12 rounded-full bg-canvas text-sm font-semibold text-ink"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  onChange(formatTime(hour, minute));
                  setOpen(false);
                }}
                className="h-12 rounded-full bg-brand-orange text-sm font-semibold text-white active:bg-brand-orangeDark"
              >
                Simpan
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
