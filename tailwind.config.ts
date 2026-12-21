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
          50: "#e0ebfd",
          100: "#cddffb",
          200: "#a9c7f7",
          500: "#2563d9",
          600: "#0f4fc2",
          700: "#0c3f9e",
        },
        accent: { 50: "#ecfaff", 500: "#3cc4f0" },
        mist: "#a9c1e8",
        // Cool, blue-tinted neutrals so borders, pills and muted text sit naturally on the blue surface.
        slate: {
          50: "#f1f6fd",
          100: "#e2ebf8",
          200: "#d3dff0",
          300: "#bccce3",
          400: "#5f6f88",
          500: "#4a5a72",
        },
      },
    },
  },
  plugins: [],
};

export default config;
