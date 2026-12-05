import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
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
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
