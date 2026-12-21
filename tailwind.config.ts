import type { Config } from "tailwindcss";

// Palette taken from the Apex Smart Home logo, then softened for long daily use:
//  navy   = the logo's deep background. Text, headings and the logo panel.
//  brand  = the logo's electric blue. Primary actions and selected states only.
//  accent = the logo's cyan. Tiny touches (focus ring), never large areas.
// Neutrals stay on Tailwind's cool slate so everything shares the same blue undertone.
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: { 950: "#061633", 900: "#0b2147", 700: "#17346b", 500: "#4a5f86" },
        brand: {
          50: "#eef5ff",
          100: "#dbe9ff",
          200: "#bcd7ff",
          500: "#2f7de1",
          600: "#1d68cf",
          700: "#1754ab",
        },
        accent: { 50: "#ecfaff", 500: "#22b8e6" },
      },
    },
  },
  plugins: [],
};

export default config;
