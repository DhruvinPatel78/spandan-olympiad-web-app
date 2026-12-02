/** @type {import('tailwindcss').Config} */
/**
 * Theme tokens — change colors / fonts here to restyle the whole app.
 * Primary brand color: #6b1a78
 */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#6b1a78",
          hover: "#551460",
          soft: "#f4eaf6",
          muted: "#d4a8db",
          foreground: "#ffffff",
        },
        accent: {
          DEFAULT: "#8b2a9a",
          soft: "#f8f0fa",
        },
        surface: {
          DEFAULT: "#ffffff",
          muted: "#f7f4f8",
          elevated: "#ffffff",
        },
        line: {
          DEFAULT: "#e8dde9",
          strong: "#d4c4d6",
        },
        ink: {
          DEFAULT: "#1f1224",
          muted: "#6b5a70",
          subtle: "#9a8aa0",
        },
        success: "#15803d",
        warning: "#b45309",
        error: "#dc2626",
      },
      fontFamily: {
        sans: ["Outfit", "system-ui", "sans-serif"],
        display: ["Outfit", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(107, 26, 120, 0.05), 0 8px 24px rgba(107, 26, 120, 0.06)",
        raised: "0 12px 36px rgba(107, 26, 120, 0.12)",
        soft: "0 4px 16px rgba(31, 18, 36, 0.06)",
      },
      borderRadius: {
        card: "14px",
        control: "10px",
        shell: "20px",
      },
      backgroundImage: {
        "auth-glow":
          "radial-gradient(ellipse 90% 55% at 50% -18%, rgba(107, 26, 120, 0.16), transparent 58%)",
        "hero-brand":
          "linear-gradient(135deg, #4a1154 0%, #6b1a78 48%, #8b2a9a 100%)",
      },
    },
  },
  plugins: [],
};
