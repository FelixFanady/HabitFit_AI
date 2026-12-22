/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#F4F5F7",
        surface: "#FFFFFF",
        border: "#E6E9ED",
        ink: "#16202E",
        muted: "#6B7684",
        brand: {
          orange: "#F2683C",
          orangeDark: "#D9542A",
          orangeTint: "#FDEEE8",
          blue: "#2457A6",
          blueTint: "#EAF0F8",
          green: "#2E7D5B",
          greenTint: "#EAF5EE",
          red: "#C0392B",
          redTint: "#FBEBEB",
        },
      },
      boxShadow: {
        card: "0 1px 2px rgba(22,32,46,0.04), 0 8px 24px -12px rgba(22,32,46,0.10)",
        // Elemen yang melayang di atas konten: tombol Tanya AI, bottom nav, knob slider, ikon orbit.
        float: "0 2px 6px rgba(22,32,46,0.08), 0 12px 28px -8px rgba(22,32,46,0.28)",
      },
      // Bayangan maskot Shiba (gambar PNG/WebP transparan), sama di semua layar.
      dropShadow: {
        mascot: "0 6px 10px rgba(22,32,46,0.22)",
      },
      // `scale` ikut dianimasikan supaya efek tekan tombol (index.css) tetap halus pada tombol transition-colors.
      transitionProperty: {
        colors: "color, background-color, border-color, text-decoration-color, fill, stroke, scale",
      },
      // Ukuran teks bernama disamakan dengan skala iOS (11, 12, 13, 15, 16, 17, 20, 22, 28, 34).
      fontSize: {
        sm: ["15px", "20px"],
        lg: ["17px", "24px"],
        "4xl": ["34px", "40px"],
      },
      fontFamily: {
        // Perangkat Apple memakai SF Pro bawaan sistem; perangkat lain memakai Inter (mirip SF Pro).
        sans: [
          "-apple-system",
          "BlinkMacSystemFont",
          '"SF Pro Text"',
          '"SF Pro Display"',
          '"Inter Variable"',
          "Inter",
          "system-ui",
          "sans-serif",
        ],
      },
    },
  },
  plugins: [],
};
