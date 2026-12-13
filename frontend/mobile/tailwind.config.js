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
        nav: "0 -8px 30px -12px rgba(22,32,46,0.18)",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
      },
    },
  },
  plugins: [],
};
