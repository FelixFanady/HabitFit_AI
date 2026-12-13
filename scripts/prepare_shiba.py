"""Siapkan aset maskot Shiba untuk PWA.

Sumber: Shiba/*.png (1024x1024, latar putih pekat, sekitar 800 KB per file).
Hasil : frontend/mobile/src/assets/shiba/*.webp (latar transparan, garis tepi stiker putih, 400 px).

Jalankan ulang bila gambar sumber diganti:
    py -3 scripts/prepare_shiba.py
"""

from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "Shiba"
DST = ROOT / "frontend" / "mobile" / "src" / "assets" / "shiba"
WORK_SIZE = 512
OUT_SIZE = 400
FLOOD_TOLERANCE = 60  # jarak warna dari putih yang masih dianggap latar
OUTLINE_PX = 10  # tebal garis tepi stiker pada ukuran kerja (harus genap)
OPEN_PX = 15  # bagian lebih kecil dari ini (confetti, kilauan) tidak diberi garis tepi
MARKER = (255, 0, 255)


def remove_background(image: Image.Image) -> Image.Image:
    """Kembalikan RGBA: latar putih yang tersambung ke tepi dibuat transparan."""
    work = image.copy()
    last = WORK_SIZE - 1
    for seed in ((0, 0), (last, 0), (0, last), (last, last)):
        ImageDraw.floodfill(work, seed, MARKER, thresh=FLOOD_TOLERANCE)
    r, g, b = work.split()
    is_marker = ImageChops.multiply(
        ImageChops.multiply(r.point(lambda v: 255 if v == 255 else 0), g.point(lambda v: 255 if v == 0 else 0)),
        b.point(lambda v: 255 if v == 255 else 0),
    )
    subject = ImageChops.invert(is_marker)
    # Buang bintik kecil di latar, lalu haluskan tepi.
    subject = subject.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))
    subject_soft = subject.filter(ImageFilter.GaussianBlur(0.9))

    # Garis tepi hanya untuk bagian besar (badan). Confetti dan kilauan kecil tetap tampil tanpa
    # gumpalan putih: "opening" membuang bagian yang lebih kecil dari kernel sebelum diperlebar.
    core = subject.filter(ImageFilter.MinFilter(OPEN_PX)).filter(ImageFilter.MaxFilter(OPEN_PX))
    outline = core.filter(ImageFilter.MaxFilter(OUTLINE_PX + 1)).filter(ImageFilter.GaussianBlur(1.0))
    canvas = Image.new("RGBA", image.size, (255, 255, 255, 0))
    canvas.paste(Image.new("RGBA", image.size, (255, 255, 255, 255)), (0, 0), outline)
    canvas.paste(image.convert("RGBA"), (0, 0), subject_soft)
    return canvas


def crop_to_content(image: Image.Image, margin: int = 6) -> Image.Image:
    box = image.getchannel("A").getbbox()
    if not box:
        return image
    left, top, right, bottom = box
    side = max(right - left, bottom - top) + margin * 2
    cx, cy = (left + right) // 2, (top + bottom) // 2
    square = Image.new("RGBA", (side, side), (255, 255, 255, 0))
    square.paste(image, (side // 2 - cx, side // 2 - cy))
    return square


def main() -> None:
    DST.mkdir(parents=True, exist_ok=True)
    total_before = total_after = 0
    for path in sorted(SRC.glob("*.png")):
        source = Image.open(path).convert("RGB").resize((WORK_SIZE, WORK_SIZE), Image.LANCZOS)
        sticker = crop_to_content(remove_background(source)).resize((OUT_SIZE, OUT_SIZE), Image.LANCZOS)
        target = DST / f"{path.stem}.webp"
        sticker.save(target, "WEBP", quality=86, method=6)
        total_before += path.stat().st_size
        total_after += target.stat().st_size
        print(f"{path.name:30s} {path.stat().st_size // 1024:5d} KB -> {target.stat().st_size // 1024:3d} KB")
    print(f"Total {total_before // 1024} KB -> {total_after // 1024} KB")


if __name__ == "__main__":
    main()
