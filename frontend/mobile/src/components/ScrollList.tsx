import type { ReactNode } from "react";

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
  return (
    <div className="relative">
      <div
        role="region"
        aria-label={label}
        tabIndex={scrollable ? 0 : undefined}
        style={{ maxHeight: scrollListMaxHeight(visible, rowHeight) }}
        className="no-scrollbar -mx-1 flex snap-y snap-mandatory scroll-py-1 flex-col gap-2.5 overflow-y-auto overscroll-contain px-1 py-1"
      >
        {children}
      </div>
      {scrollable && (
        <>
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-1 bottom-0 h-10 rounded-b-[22px] bg-gradient-to-t from-canvas to-transparent"
            style={{ bottom: 0 }}
          />
          <p className="mt-1.5 text-center text-[11px] text-muted">
            Geser ke bawah untuk melihat {count - visible} lagi
          </p>
        </>
      )}
    </div>
  );
}
