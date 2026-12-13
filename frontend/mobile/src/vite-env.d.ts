/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  /** Kosong = same-origin (dipakai bersama proxy dev/preview Vite). Isi URL penuh untuk produksi. */
  readonly VITE_BACKEND_URL?: string;
  /** Target proxy /api saat `npm run dev` / `npm run preview`. */
  readonly VITE_DEV_PROXY_TARGET?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
