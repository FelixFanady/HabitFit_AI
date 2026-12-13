import { useRef, useState } from "react";
import { ArrowRight, ChevronLeft } from "lucide-react";
import { ShibaMascot } from "../components/ShibaMascot";
import type { ShibaPose } from "../lib/shiba";

export interface IntroSlide {
  pose: ShibaPose;
  title: string;
  body: string;
}

export const INTRO_SLIDES: IntroSlide[] = [
  {
    pose: "excited_welcome",
    title: "Halo, aku Shiba!",
    body: "Aku pendamping kesehatanmu di HabitFit. Yuk kenalan dulu dengan aplikasinya, hanya semenit.",
  },
  {
    pose: "conducting_orbs",
    title: "Lima AI bekerja bersama",
    body: "Nutrisi, Medis, Kebugaran, Kebiasaan, dan Progres menyusun rencana khusus untukmu.",
  },
  {
    pose: "thoughtful_protection",
    title: "Keamananmu nomor satu",
    body: "Medical AI memeriksa lebih dulu setiap saran. Data kesehatanmu tersimpan di perangkat, dan izin bisa dicabut kapan saja.",
  },
  {
    pose: "analyzing_data",
    title: "Catat makan lewat foto",
    body: "Foto makananmu, lalu AI memperkirakan kalori dan gizi serta mengecek alergimu.",
  },
  {
    pose: "showing_progress",
    title: "Pantau progresmu",
    body: "Jadwal harian, tren berat badan, dan rutinitasmu ada dalam satu tempat.",
  },
  {
    pose: "motivated_ready",
    title: "Siap mulai?",
    body: "Isi data dirimu sebentar, lalu lima AI menyusun rencanamu.",
  },
];

const SWIPE_THRESHOLD_PX = 50;

/** Tutorial singkat untuk pengguna baru, ditemani maskot Shiba. */
export function IntroScreen({
  onFinish,
  finishLabel = "Mulai",
}: {
  onFinish: () => void;
  finishLabel?: string;
}) {
  const [index, setIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);
  const slide = INTRO_SLIDES[index];
  const isLast = index === INTRO_SLIDES.length - 1;

  const next = () => (isLast ? onFinish() : setIndex((i) => i + 1));
  const back = () => setIndex((i) => Math.max(0, i - 1));

  return (
    <div
      className="screen-pad mx-auto flex min-h-dvh w-full max-w-md flex-col pb-0"
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null) return;
        const delta = e.changedTouches[0].clientX - touchStartX.current;
        touchStartX.current = null;
        if (delta <= -SWIPE_THRESHOLD_PX) next();
        else if (delta >= SWIPE_THRESHOLD_PX) back();
      }}
    >
      <div className="flex h-11 items-center justify-end">
        {!isLast && (
          <button
            type="button"
            onClick={onFinish}
            className="min-h-[44px] px-3 text-sm font-semibold text-muted active:text-ink"
          >
            Lewati
          </button>
        )}
      </div>

      <div key={index} className="shiba-in flex flex-1 flex-col items-center justify-center text-center">
        <div className="relative flex h-[280px] w-[280px] items-center justify-center">
          <div aria-hidden className="absolute inset-4 rounded-full bg-brand-orangeTint" />
          <ShibaMascot pose={slide.pose} size={260} priority className="relative" />
        </div>
        <h1 className="mt-6 text-[26px] font-semibold leading-8 tracking-tight text-ink">
          {slide.title}
        </h1>
        <p className="mt-2 max-w-xs text-[15px] leading-relaxed text-muted">{slide.body}</p>
      </div>

      <div className="sticky bottom-0 -mx-4 bg-canvas/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
        <div
          role="group"
          aria-label={`Langkah ${index + 1} dari ${INTRO_SLIDES.length}`}
          className="mb-4 flex items-center justify-center gap-2"
        >
          {INTRO_SLIDES.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Ke langkah ${i + 1}`}
              aria-current={i === index ? "step" : undefined}
              onClick={() => setIndex(i)}
              className="flex h-6 w-6 items-center justify-center"
            >
              <span
                className={`h-2 rounded-full transition-all ${
                  i === index ? "w-6 bg-brand-orange" : "w-2 bg-border"
                }`}
              />
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          {index > 0 && (
            <button
              type="button"
              onClick={back}
              aria-label="Kembali"
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-surface text-ink shadow-card active:bg-canvas"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          )}
          <button
            type="button"
            onClick={next}
            className="flex h-14 flex-1 items-center justify-center gap-2 rounded-full bg-brand-orange text-[15px] font-semibold text-white active:bg-brand-orangeDark"
          >
            {isLast ? finishLabel : "Lanjut"}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}
