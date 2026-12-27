/**
 * Tokens mirror docs/DESIGN_SYSTEM.md. Tailwind's default palette, radii and
 * shadows are replaced (not extended) so off-system values fail to compile.
 * @type {import('tailwindcss').Config}
 */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    colors: {
      transparent: "transparent",
      current: "currentColor",
      white: "#FFFFFF",
      navy: { DEFAULT: "#1F4680", deep: "#183865" },
      blue: { DEFAULT: "#265BAC", wash: "#E9EFF8" },
      paper: "#FFFFFF",
      ground: "#F4F6F9",
      rule: { DEFAULT: "#DCE1E8", strong: "#B8C1CD" },
      ink: { DEFAULT: "#16202E", 2: "#51586A", 3: "#636B7A" },
      within: { DEFAULT: "#2E7D4F", wash: "#E8F3EC" },
      borderline: { DEFAULT: "#B7791F", text: "#8A5A10", wash: "#FBF2E2" },
      out: { DEFAULT: "#B42318", wash: "#FBEAE8" }
    },
    fontFamily: {
      sans: ["DM Sans Variable", "ui-sans-serif", "system-ui", "sans-serif"]
    },
    fontSize: {
      meta: ["12px", { lineHeight: "16px" }],
      label: ["12px", { lineHeight: "16px", fontWeight: "500" }],
      body: ["14px", { lineHeight: "20px" }],
      section: ["15px", { lineHeight: "20px", fontWeight: "600" }],
      title: ["22px", { lineHeight: "28px", fontWeight: "600" }],
      icon: ["20px", { lineHeight: "20px" }],
      "icon-sm": ["16px", { lineHeight: "16px" }]
    },
    borderRadius: {
      none: "0",
      tag: "2px",
      ctl: "3px",
      float: "6px",
      full: "9999px"
    },
    boxShadow: {
      none: "none",
      float: "0 8px 24px rgba(22, 32, 46, 0.14), 0 1px 2px rgba(22, 32, 46, 0.08)"
    },
    transitionDuration: { fast: "120ms", base: "180ms" },
    extend: {
      maxWidth: { prose: "68ch" },
      zIndex: { modal: "10000" }
    }
  },
  plugins: []
};
