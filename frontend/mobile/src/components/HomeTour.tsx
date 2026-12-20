import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { ArrowRight, ChevronLeft } from "lucide-react";
import { ShibaMascot } from "./ShibaMascot";
import type { ShibaPose } from "../lib/shiba";

export interface TourStep {
  /** Nilai atribut data-tour pada bagian Beranda yang disorot. */
  target: string;
  pose: ShibaPose;
  title: string;
  body: string;
}

export const HOME_TOUR_STEPS: TourStep[] = [
  {
    target: "summary",
    pose: "analyzing_data",
    title: "Asupan hari ini",
    body: "Di sini kalori dan protein yang sudah kamu makan, serta runtun hari aktifmu.",
  },
  {
    target: "target",
    pose: "motivated_ready",
    title: "Target Kamu",
    body: "Ini target berat badanmu. Aku ikut berubah gaya setiap progresmu naik, sampai kamu mencapai target!",
  },
  {
    target: "coordinator",
    pose: "confident_orchestrator",
    title: "Kata Coordinator AI",
    body: "Kesimpulan singkat dari lima AI beserta catatan keamanannya, supaya kamu tidak perlu membaca yang panjang.",
  },
  {
    target: "agenda",
    pose: "cheering_megaphone",
    title: "Agenda Hari Ini",
    body: "Rencana harianmu dari lima AI. Sentuh untuk mencentang yang selesai, geser untuk melihat sisanya. Selamat mencoba!",
  },
];

const SPOT_PADDING = 6;
const TOP_OFFSET = 96;

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

function findTarget(name: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[data-tour="${name}"]`);
}

/**
 * Tur Shiba: menyorot satu bagian layar demi satu dan menjelaskannya. Bila bagian itu tidak
 * ada, layar digelapkan penuh dan penjelasan tetap tampil. Selesai atau Lewati memanggil `onFinish`.
 */
export function HomeTour({
  onFinish,
  steps = HOME_TOUR_STEPS,
  label = "Tur Beranda",
}: {
  onFinish: () => void;
  steps?: TourStep[];
  /** Nama tur untuk pembaca layar. Komponen ini dipakai untuk tur semua tab. */
  label?: string;
}) {
  const [index, setIndex] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const step = steps[index];
  const isLast = index === steps.length - 1;

  const measure = useCallback(() => {
    const el = findTarget(step.target);
    if (!el) {
      setBox(null);
      return;
    }
    const rect = el.getBoundingClientRect();
    setBox({
      top: rect.top - SPOT_PADDING,
      left: rect.left - SPOT_PADDING,
      width: rect.width + SPOT_PADDING * 2,
      height: rect.height + SPOT_PADDING * 2,
    });
  }, [step.target]);

  // Gulir agar bagian yang disorot berada di atas panel penjelasan, lalu ukur posisinya.
  useLayoutEffect(() => {
    const el = findTarget(step.target);
    if (el) {
      const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
      try {
        window.scrollBy({ top: el.getBoundingClientRect().top - TOP_OFFSET, behavior: reduce ? "auto" : "smooth" });
      } catch {
        // Lingkungan tanpa scrollBy: posisi apa adanya.
      }
    }
    measure();
  }, [step.target, measure]);

  useEffect(() => {
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [measure]);

  // Ruang gulir tambahan selama tur: bagian paling bawah (mis. tombol Profil, Riwayat) tetap
  // bisa digulir ke atas panel penjelasan, tidak tertutup panel.
  useEffect(() => {
    const body = document.body;
    const previous = body.style.paddingBottom;
    body.style.paddingBottom = "60vh";
    return () => {
      body.style.paddingBottom = previous;
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onFinish();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onFinish]);

  const next = () => (isLast ? onFinish() : setIndex((i) => i + 1));
  const back = () => setIndex((i) => Math.max(0, i - 1));

  return (
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label={label}>
      {/* Penangkap sentuhan agar Beranda tidak bisa ditekan selama tur */}
      <div className="absolute inset-0" />

      {box ? (
        <div
          aria-hidden
          data-spotlight
          className="pointer-events-none fixed rounded-[28px] transition-[top,left,width,height] duration-300 motion-reduce:transition-none"
          style={{
            top: box.top,
            left: box.left,
            width: box.width,
            height: box.height,
            boxShadow: "0 0 0 9999px rgba(22, 32, 46, 0.74)",
            outline: "2px solid rgba(242, 104, 60, 0.9)",
          }}
        />
      ) : (
        <div aria-hidden className="absolute inset-0 bg-ink/70" />
      )}

      <div className="absolute inset-x-0 bottom-0 mx-auto w-full max-w-md px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div key={index} className="shiba-in relative rounded-[24px] bg-surface px-5 pb-4 pt-5 shadow-card">
          <ShibaMascot
            pose={step.pose}
            size={112}
            priority
            className="pointer-events-none absolute -top-[72px] right-3 drop-shadow-[0_6px_10px_rgba(0,0,0,0.3)]"
          />
          <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-orange">
            {index + 1} dari {steps.length}
          </p>
          <h2 className="mt-0.5 pr-24 text-[20px] font-semibold leading-tight text-ink">{step.title}</h2>
          <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{step.body}</p>

          <div className="mt-4 flex items-center gap-2">
            {!isLast && (
              <button
                type="button"
                onClick={onFinish}
                className="min-h-[44px] px-2 text-[13px] font-semibold text-muted active:text-ink"
              >
                Lewati
              </button>
            )}
            <div className="flex-1" />
            {index > 0 && (
              <button
                type="button"
                onClick={back}
                aria-label="Kembali"
                className="flex h-12 w-12 items-center justify-center rounded-full bg-canvas text-ink active:bg-border"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}
            <button
              type="button"
              onClick={next}
              autoFocus
              className="flex h-12 min-w-[120px] items-center justify-center gap-2 rounded-full bg-brand-orange px-5 text-[15px] font-semibold text-white active:bg-brand-orangeDark"
            >
              {isLast ? "Selesai" : "Lanjut"}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
