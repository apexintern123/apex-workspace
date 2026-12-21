import type { Config } from "tailwindcss";

// Palette taken from the Apex Smart Home logo, then softened for long daily use:
//  navy   = the logo's deep background. Text, headings and the logo panel.
//  brand  = the logo's electric blue. Primary actions and selected states only.
//  accent = the logo's cyan. Tiny touches (active tab marker), never large areas.
//  mist   = soft blue-grey text on navy.
// Neutrals stay on Tailwind's cool slate so everything shares the same blue undertone.
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: { 950: "#020c28", 900: "#0b2147", 700: "#17346b", 500: "#4a5f86" },
        brand: {
          50: "#e6f0ff",
          100: "#d3e4ff",
          200: "#b3d0ff",
          500: "#2f80ef",
          600: "#1760e0",
          700: "#1347b0",
        },
        accent: { 50: "#ecfaff", 500: "#3cc4f0" },
        mist: "#a9c1e8",
        // Cool, blue-tinted neutrals so borders, pills and muted text sit naturally on the blue surface.
        slate: {
          50: "#f1f6fd",
          100: "#e2ebf8",
          200: "#d3dff0",
          300: "#bccce3",
          400: "#6b7b94",
          500: "#55657d",
        },
      },
    },
  },
  plugins: [],
};

export default config;
