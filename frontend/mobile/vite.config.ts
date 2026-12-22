/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  // Proxy /api ke backend FastAPI agar HP di jaringan yang sama tidak terkena masalah CORS/localhost.
  const proxy = {
    "/api": {
      target: env.VITE_DEV_PROXY_TARGET || "http://127.0.0.1:8000",
      changeOrigin: true,
    },
  };

  return {
    plugins: [
      react(),
      VitePWA({
        registerType: "autoUpdate",
        injectRegister: false,
        includeAssets: ["icons/icon.svg", "icons/icon-192.png", "icons/icon-512.png"],
        manifest: {
          id: "/",
          name: "HabitFit AI - Multi-Agent Health Companion",
          short_name: "HabitFit",
          description:
            "Platform Multi-Agent System untuk personalisasi pola hidup sehat (Nutrition, Medical, Fitness, Behavioral, Progress AI).",
          lang: "id",
          start_url: "/",
          scope: "/",
          display: "standalone",
          orientation: "portrait",
          background_color: "#F4F5F7",
          theme_color: "#F2683C",
          categories: ["health", "fitness", "lifestyle"],
          icons: [
            { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
            { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
            {
              src: "/icons/icon-maskable-192.png",
              sizes: "192x192",
              type: "image/png",
              purpose: "maskable",
            },
            {
              src: "/icons/icon-maskable-512.png",
              sizes: "512x512",
              type: "image/png",
              purpose: "maskable",
            },
            { src: "/icons/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
          ],
        },
        workbox: {
          // Precache seluruh shell hasil build. Panggilan API tidak pernah di-cache.
          globPatterns: ["**/*.{js,css,html,svg,png,webp,webmanifest}"],
          navigateFallback: "/index.html",
          navigateFallbackDenylist: [/^\/api\//],
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          // Penangan notifikasi push (public/push-sw.js) dimuat ke service worker hasil build.
          importScripts: ["/push-sw.js"],
        },
        devOptions: { enabled: false },
      }),
    ],
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            react: ["react", "react-dom"],
          },
        },
      },
    },
    server: { port: 5173, host: true, proxy },
    preview: { port: 4173, host: true, proxy },
    test: {
      environment: "jsdom",
      globals: true,
      include: ["src/**/*.test.{ts,tsx}"],
      // Node 25+ punya localStorage bawaan yang menimpa milik jsdom dan bernilai kosong tanpa
      // --localstorage-file, sehingga tes yang memakai localStorage gagal. Matikan agar jsdom yang dipakai.
      // Flag ini juga dikenali Node 22 (dipakai CI), jadi aman di kedua versi.
      poolOptions: {
        forks: { execArgv: ["--no-experimental-webstorage"] },
        threads: { execArgv: ["--no-experimental-webstorage"] },
      },
    },
  };
});
