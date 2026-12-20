import { useEffect } from "react";
import { AlertTriangle, HelpCircle } from "lucide-react";

/** Lembar konfirmasi bergaya aplikasi, pengganti window.confirm bawaan browser. */
export function ConfirmSheet({
  title,
  message,
  confirmLabel,
  cancelLabel = "Batal",
  danger = false,
  onConfirm,
  onCancel,
}: {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  /** Aksi berbahaya (misalnya menghapus data): tombol konfirmasi berwarna merah. */
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  const Icon = danger ? AlertTriangle : HelpCircle;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 sm:items-center sm:p-4" onClick={onCancel}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-sheet-title"
        aria-describedby="confirm-sheet-message"
        onClick={(e) => e.stopPropagation()}
        className="shiba-in w-full max-w-md rounded-t-[28px] bg-surface px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 text-center sm:max-w-sm sm:rounded-[28px]"
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-border sm:hidden" />
        <span
          className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full ${
            danger ? "bg-brand-redTint text-brand-red" : "bg-brand-orangeTint text-brand-orange"
          }`}
        >
          <Icon className="h-6 w-6" aria-hidden />
        </span>
        <h3 id="confirm-sheet-title" className="mt-3 text-[20px] font-semibold text-ink">
          {title}
        </h3>
        <p id="confirm-sheet-message" className="mx-auto mt-1.5 max-w-xs text-[15px] leading-snug text-muted">
          {message}
        </p>
        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            onClick={onConfirm}
            className={`h-12 w-full rounded-full text-[15px] font-semibold text-white ${
              danger ? "bg-brand-red active:bg-brand-red/90" : "bg-brand-orange active:bg-brand-orangeDark"
            }`}
          >
            {confirmLabel}
          </button>
          <button
            type="button"
            autoFocus
            onClick={onCancel}
            className="h-12 w-full rounded-full bg-canvas text-[15px] font-semibold text-ink"
          >
            {cancelLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
