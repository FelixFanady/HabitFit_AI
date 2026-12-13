export interface PreparedImage {
  /** Data URL (data:image/jpeg;base64,...). */
  dataUrl: string;
  mimeType: string;
}

const MAX_SIDE = 1280;
const MAX_RAW_BYTES = 4 * 1024 * 1024;

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Gagal membaca file gambar"));
    reader.readAsDataURL(blob);
  });
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Gambar tidak dapat dibaca"));
    img.src = url;
  });
}

/**
 * Perkecil foto kamera (sering 4-10 MB) sebelum dikirim agar lolos batas server dan hemat kuota.
 * Bila browser tidak bisa mendekode formatnya, file asli dipakai selama ukurannya masih wajar.
 */
export async function prepareImageForUpload(file: File): Promise<PreparedImage> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas tidak tersedia");
    ctx.drawImage(img, 0, 0, width, height);
    return { dataUrl: canvas.toDataURL("image/jpeg", 0.85), mimeType: "image/jpeg" };
  } catch {
    if (file.size > MAX_RAW_BYTES) throw new Error("Foto terlalu besar dan tidak dapat diperkecil");
    return { dataUrl: await readAsDataUrl(file), mimeType: file.type || "image/jpeg" };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
