import { useEffect } from "react";
import { ShibaMascot } from "./ShibaMascot";

/** Perayaan satu kali saat berat badan mencapai target, ditemani Shiba. */
export function GoalCelebration({
  targetKg,
  onClose,
}: {
  targetKg: number;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const shown = Number.isInteger(targetKg) ? String(targetKg) : targetKg.toFixed(1).replace(".", ",");

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/60 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="goal-celebration-title"
        onClick={(e) => e.stopPropagation()}
        className="shiba-in w-full max-w-md rounded-t-[28px] bg-surface px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-6 text-center sm:max-w-sm sm:rounded-[28px]"
      >
        <div className="relative mx-auto flex h-[250px] w-[250px] items-center justify-center">
          <div aria-hidden className="absolute inset-3 rounded-full bg-brand-orangeTint" />
          <ShibaMascot pose="champion_hoverboard" size={240} priority className="relative" />
        </div>
        <h2 id="goal-celebration-title" className="mt-3 text-[22px] font-semibold tracking-tight text-ink">
          Target tercapai!
        </h2>
        <p className="mt-1.5 text-[15px] leading-relaxed text-muted">
          Kamu sampai di {shown} kg. Konsistensimu terbayar, aku bangga padamu!
        </p>
        <button
          type="button"
          onClick={onClose}
          autoFocus
          className="mt-5 flex h-14 w-full items-center justify-center rounded-full bg-brand-orange text-[15px] font-semibold text-white active:bg-brand-orangeDark"
        >
          Lanjut
        </button>
      </div>
    </div>
  );
}
