import { SHIBA, type ShibaPose } from "../lib/shiba";

/**
 * Maskot Shiba. Gambar bersifat dekoratif secara default (tidak dibacakan pembaca layar),
 * karena teks di dekatnya sudah menyampaikan isinya.
 */
export function ShibaMascot({
  pose,
  size = 120,
  alt,
  className = "",
  priority = false,
}: {
  pose: ShibaPose;
  size?: number;
  /** Isi hanya bila gambar membawa informasi sendiri. */
  alt?: string;
  className?: string;
  /** Gambar di bagian atas layar dimuat segera, selebihnya malas. */
  priority?: boolean;
}) {
  return (
    <img
      src={SHIBA[pose]}
      alt={alt ?? ""}
      aria-hidden={alt ? undefined : true}
      width={size}
      height={size}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      draggable={false}
      data-pose={pose}
      className={`select-none object-contain ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
