// Token sesi admin bertanda tangan HMAC-SHA256. Memakai Web Crypto agar jalan di
// middleware (Edge runtime) maupun route handler (Node). Kunci penanda = ADMIN_SECRET,
// jadi mengganti secret otomatis mencabut semua sesi yang ada.

export const SESSION_COOKIE = "habitfit_admin_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 8;

const encoder = new TextEncoder();

async function sign(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return Array.from(new Uint8Array(signature))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function createSessionToken(
  secret: string,
  ttlSeconds: number = SESSION_TTL_SECONDS
): Promise<string> {
  const expires = Math.floor(Date.now() / 1000) + ttlSeconds;
  return `${expires}.${await sign(secret, `habitfit-admin:${expires}`)}`;
}

export async function verifySessionToken(
  token: string | undefined,
  secret: string
): Promise<boolean> {
  if (!token) return false;
  const [expiresRaw, signature] = token.split(".");
  const expires = Number(expiresRaw);
  if (!signature || !Number.isInteger(expires) || expires <= Math.floor(Date.now() / 1000)) {
    return false;
  }
  return safeEqual(signature, await sign(secret, `habitfit-admin:${expires}`));
}
