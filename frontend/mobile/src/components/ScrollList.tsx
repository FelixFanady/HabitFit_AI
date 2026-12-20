import { useEffect, useState } from "react";
import type { ReactNode, UIEvent } from "react";

export const SCROLL_ROW_HEIGHT = 70;
const ROW_GAP = 10;
const VERTICAL_PADDING = 8;

/** Tinggi daftar yang pas menampilkan `visible` baris (baris harus setinggi `rowHeight`). */
export function scrollListMaxHeight(visible: number, rowHeight = SCROLL_ROW_HEIGHT): number {
  return visible * rowHeight + (visible - 1) * ROW_GAP + VERTICAL_PADDING;
}

/**
 * Daftar yang menampilkan paling banyak `visible` baris. Sisanya digulir ke bawah.
 * Setiap anak harus berupa baris setinggi `rowHeight` dengan kelas `shrink-0 snap-start`.
 */
export function ScrollList({
  count,
  label,
  visible = 3,
  rowHeight = SCROLL_ROW_HEIGHT,
  children,
}: {
  count: number;
  label: string;
  visible?: number;
  rowHeight?: number;
  children: ReactNode;
}) {
  const scrollable = count > visible;
  const hiddenAtStart = Math.max(0, count - visible);
  const [remaining, setRemaining] = useState(hiddenAtStart);

  // Saat jumlah item berubah, mulai lagi dari jumlah awal.
  useEffect(() => setRemaining(hiddenAtStart), [hiddenAtStart]);

  function handleScroll(e: UIEvent<HTMLDivElement>) {
    const el = e.currentTarget;
    const atEnd = el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
    const scrolledRows = Math.round(el.scrollTop / (rowHeight + ROW_GAP));
    setRemaining(atEnd ? 0 : Math.max(0, hiddenAtStart - scrolledRows));
  }

  const showHint = scrollable && remaining > 0;
  return (
    <div>
      <div className="relative">
        <div
          role="region"
          aria-label={label}
          tabIndex={scrollable ? 0 : undefined}
          style={{ maxHeight: scrollListMaxHeight(visible, rowHeight) }}
            onScroll={scrollable ? handleScroll : undefined}
          className="no-scrollbar -mx-1 flex snap-y snap-mandatory scroll-py-1 flex-col gap-2.5 overflow-y-auto overscroll-contain px-1 py-1"
        >
          {children}
        </div>
        {scrollable && (
          <div
            aria-hidden
            className={`pointer-events-none absolute inset-x-1 bottom-0 h-8 rounded-b-[24px] bg-gradient-to-t from-canvas to-transparent transition-opacity duration-200 motion-reduce:transition-none ${
              showHint ? "opacity-100" : "opacity-0"
            }`}
          />
        )}
      </div>
      {showHint && (
        <div className="mt-2 flex justify-center">
          <p
            aria-live="polite"
            className="inline-flex items-center gap-1 rounded-full bg-brand-blueTint px-3 py-1 text-[12px] font-semibold text-brand-blue"
          >
            Geser ke bawah untuk melihat {remaining} lagi
            <svg aria-hidden viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 9l6 6 6-6" />
            </svg>
          </p>
        </div>
      )}
    </div>
  );
}
