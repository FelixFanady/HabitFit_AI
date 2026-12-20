import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import "@fontsource-variable/inter";
import App from "./App";
import "./index.css";

// Service worker dibuat vite-plugin-pwa (precache shell hasil build, update otomatis).
// Hanya aktif pada build produksi/preview, bukan saat `npm run dev`.
registerSW({ immediate: true })

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
