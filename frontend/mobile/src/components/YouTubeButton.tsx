import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ExternalLink, Loader2, PlayCircle, X } from "lucide-react";
import { embedUrl, searchYouTube, watchUrl, youtubeSearchUrl, type YouTubeVideo } from "../lib/youtube";

/**
 * Tombol video tutorial. Membuka pemutar YouTube di dalam aplikasi bila server punya API key
 * YouTube; bila tidak, lembar yang sama menawarkan tautan pencarian YouTube.
 */
export function YouTubeButton({
  query,
  ariaLabel,
  className,
  children,
}: {
  query: string;
  ariaLabel: string;
  className: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" aria-label={ariaLabel} onClick={() => setOpen(true)} className={className}>
        {children}
      </button>
      {open && <VideoSheet query={query} onClose={() => setOpen(false)} />}
    </>
  );
}

/**
 * Pemutar YouTube berukuran piksel pasti. Pemutar YouTube menghitung tata letaknya sekali saat
 * dimuat; bila ukurannya belum final saat itu, video tampil kecil di pojok kotak hitam. Jadi
 * lebar kotak diukur dulu, iframe baru dibuat dengan lebar x tinggi 16:9 yang tepat, dan dimuat
 * ulang bila lebarnya berubah (mis. HP diputar).
 */
function VideoFrame({ videoId, title }: { videoId: string; title: string }) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(0);

  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    // Perubahan kecil (mis. scrollbar muncul) diabaikan agar video tidak dimuat ulang.
    const measure = () => {
      const next = Math.round(box.getBoundingClientRect().width);
      setWidth((prev) => (Math.abs(next - prev) > 8 ? next : prev));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const height = Math.round((width * 9) / 16);
  return (
    <div ref={boxRef} className="w-full overflow-hidden bg-black" style={{ height: height || undefined, aspectRatio: height ? undefined : "16 / 9" }}>
      {width > 0 && (
        <iframe
          key={`${videoId}-${width}`}
          src={embedUrl(videoId)}
          title={title}
          width={width}
          height={height}
          style={{ width, height, border: 0, display: "block" }}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      )}
    </div>
  );
}

function VideoSheet({ query, onClose }: { query: string; onClose: () => void }) {
  const [videos, setVideos] = useState<YouTubeVideo[] | null | undefined>(undefined);
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void searchYouTube(query).then((result) => {
      if (!cancelled) setVideos(result);
    });
    return () => {
      cancelled = true;
    };
  }, [query]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose]);

  const video = videos && videos.length > 0 ? videos[Math.min(current, videos.length - 1)] : null;

  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-ink/80 sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Video tutorial"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-[28px] bg-surface pb-[max(1.25rem,env(safe-area-inset-bottom))] text-ink sm:rounded-[28px]"
      >
        <div className="flex items-center justify-between gap-3 px-5 pb-3 pt-4">
          <h3 className="min-w-0 truncate text-[17px] font-semibold tracking-tight">Video tutorial</h3>
          <button
            type="button"
            aria-label="Tutup video"
            onClick={onClose}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-canvas text-muted hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {videos === undefined ? (
          <div role="status" className="relative w-full bg-canvas" style={{ paddingTop: "56.25%" }}>
            <span className="absolute inset-0 flex items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-brand-red" aria-hidden />
              <span className="sr-only">Mencari video</span>
            </span>
          </div>
        ) : video ? (
          <>
            <VideoFrame videoId={video.id} title={video.title} />
            <div className="px-5 pt-3">
              <p className="text-[15px] font-semibold leading-snug">{video.title}</p>
              <p className="mt-0.5 text-[12px] text-muted">{video.channel}</p>
              {videos && videos.length > 1 && (
                <div className="mt-3 flex flex-col gap-2">
                  <p className="text-[12px] font-semibold text-muted">Video lain</p>
                  {videos.map((item, i) =>
                    i === current ? null : (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setCurrent(i)}
                        className="flex items-center gap-3 rounded-2xl bg-canvas p-2 text-left active:bg-border"
                      >
                        {item.thumbnail && (
                          <img src={item.thumbnail} alt="" className="h-12 w-20 shrink-0 rounded-lg object-cover" />
                        )}
                        <span className="line-clamp-2 text-[13px] font-medium leading-snug">{item.title}</span>
                      </button>
                    )
                  )}
                </div>
              )}
              <a
                href={watchUrl(video.id)}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 flex h-11 items-center justify-center gap-1.5 rounded-full bg-canvas text-[13px] font-semibold"
              >
                <ExternalLink className="h-4 w-4" aria-hidden />
                Buka di aplikasi YouTube
              </a>
            </div>
          </>
        ) : (
          <div className="px-5">
            <p className="rounded-2xl bg-canvas px-4 py-4 text-[13px] leading-snug text-muted">
              Video belum bisa diputar di dalam aplikasi. Cari langsung di YouTube dengan kata kunci dari AI:{" "}
              <span className="font-semibold text-ink">{query}</span>
            </p>
            <a
              href={youtubeSearchUrl(query)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 flex h-12 items-center justify-center gap-2 rounded-full bg-brand-red text-[15px] font-semibold text-white"
            >
              <PlayCircle className="h-5 w-5" aria-hidden />
              Cari di YouTube
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
