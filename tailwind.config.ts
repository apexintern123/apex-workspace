import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: { 900: "#0f1a2e", 700: "#1f3050", 500: "#3d4f6f" },
      },
    },
  },
  plugins: [],
};

export default config;
