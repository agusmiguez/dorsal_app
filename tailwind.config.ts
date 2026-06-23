/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        turf:    "#0F1D14",
        felt:    "#1B3325",
        "felt-mid": "#213C2C",
        brass:   "#C9A24B",
        "brass-light": "#D4B86A",
        "brass-dim":   "#8A6C2C",
        bone:    "#EFE9DA",
        "bone-dim":    "#A8A094",
        "bone-faint":  "#625D55",
        mint:    "#4FD87A",
        alert:   "#EF6B6B",
      },
      fontFamily: {
        sans: ["-apple-system", "BlinkMacSystemFont", "'Segoe UI'", "sans-serif"],
      },
      borderRadius: {
        xl:  "14px",
        "2xl": "18px",
        "3xl": "24px",
        phone: "36px",
      },
      keyframes: {
        sweep: {
          "0%,100%": { top: "14%" },
          "50%":     { top: "76%" },
        },
        blink: {
          "0%,100%": { opacity: "1" },
          "50%":     { opacity: "0.35" },
        },
        fadeUp: {
          from: { opacity: "0", transform: "translateY(10px)" },
          to:   { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        sweep:   "sweep 1.8s ease-in-out infinite",
        blink:   "blink 1.1s ease-in-out infinite",
        fadeUp:  "fadeUp 0.25s ease",
      },
    },
  },
  plugins: [],
};
