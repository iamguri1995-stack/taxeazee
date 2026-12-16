import type { Config } from "tailwindcss";
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: { 50: "#eef3ff", 100: "#dbe5ff", 200: "#b9ccff", 300: "#8aa9ff", 400: "#5b80f5", 500: "#3a5be0", 600: "#2643c4", 700: "#1f369e", 800: "#1b2e7d", 900: "#152259", 950: "#0c1438" },
        accent: { 50: "#ecfdf8", 100: "#d1faee", 200: "#a6f2dd", 300: "#6de4c8", 400: "#34cdac", 500: "#12b393", 600: "#079078", 700: "#087363", 800: "#0b5b50", 900: "#0b4b43" },
      },
      fontFamily: { sans: ["var(--font-sans)", "system-ui", "sans-serif"], display: ["var(--font-display)", "system-ui", "sans-serif"] },
      boxShadow: { card: "0 1px 2px rgba(16,24,40,.04), 0 4px 16px rgba(16,24,40,.06)", lift: "0 8px 30px rgba(21,34,89,.12)" },
    },
  },
  plugins: [],
} satisfies Config;
