import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#1C2430",
        paper: "#F6F7F4",
        card: "#FFFFFF",
        line: "#E4E7E0",
        pine: "#2E6E4E",
        pinedeep: "#1F4D37",
        amber: "#B4690E",
        danger: "#B3402F",
        mute: "#6B7280"
      },
      boxShadow: { card: "0 1px 2px rgba(28,36,48,0.06), 0 4px 14px rgba(28,36,48,0.05)" },
      borderRadius: { xl2: "1.1rem" }
    }
  },
  plugins: []
};
export default config;
