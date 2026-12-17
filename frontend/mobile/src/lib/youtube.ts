import { BACKEND_URL } from "./api";
import { loadSession } from "./auth";
import { youtubeSearchUrl } from "./coach";

export interface YouTubeVideo {
  id: string;
  title: string;
  channel: string;
  thumbnail: string;
}

// Hasil per kata kunci disimpan selama aplikasi terbuka agar kuota YouTube tidak terbuang.
const cache = new Map<string, YouTubeVideo[]>();

/**
 * Cari video tutorial lewat backend (API key YouTube hanya ada di server). Mengembalikan null bila
 * fitur belum diaktifkan atau gagal, sehingga tampilan memakai tautan pencarian YouTube biasa.
 */
export async function searchYouTube(query: string): Promise<YouTubeVideo[] | null> {
  const key = query.trim().toLowerCase();
  const hit = cache.get(key);
  if (hit) return hit;
  const session = loadSession();
  if (!session) return null;
  try {
    const res = await fetch(`${BACKEND_URL}/api/v1/youtube/search?q=${encodeURIComponent(query.trim())}`, {
      headers: { Authorization: `Bearer ${session.token}` },
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { videos?: YouTubeVideo[] };
    const videos = (body.videos ?? []).filter((v) => typeof v.id === "string" && /^[\w-]{6,20}$/.test(v.id));
    cache.set(key, videos);
    return videos;
  } catch {
    return null;
  }
}

/** Pemutar tanpa cookie pelacak sampai video diputar. */
export function embedUrl(videoId: string): string {
  return `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&playsinline=1&rel=0&modestbranding=1`;
}

export function watchUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${videoId}`;
}

export { youtubeSearchUrl };
