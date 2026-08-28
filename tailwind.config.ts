import type { Config } from "tailwindcss";

/**
 * HireLens design tokens.
 *
 * Rebuilt in Apple's idiom, measured from apple.com rather than recalled:
 * SF Pro's optical tracking curve, Apple's neutral greys, pill controls, and
 * separation by background step rather than by shadow.
 *
 * This adopts the *idiom* — proportions, type mechanics, control shapes, motion
 * character — and none of the brand: no Apple marks, no Apple imagery, no
 * Apple product names. Those are what make it Apple's; the rest is craft that
 * is documented publicly and meant to be learned from.
 */
const config: Config = {
  darkMode: ["class"],
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    container: {
      center: true,
      padding: "1.5rem",
      /*
       * 1440, not 1128.
       *
       * The cap was set when every page was a single reading column, where a
       * measure beyond about 75 characters hurts. The analysis is no longer a
       * column — it is panels laid out horizontally — and at 1128 on a wide
       * display it left several hundred pixels of empty page on either side
       * while the panels inside it were squeezed.
       *
       * Text still gets its own max-width where it needs one. This cap is for
       * the grid, and a grid wants the room.
       */
      screens: { "2xl": "1440px" },
    },
    extend: {
      /*
       * A bare `transition-colors` is an interaction response, so it gets the
       * interaction curve.
       *
       * Thirty-four elements in the app were written as plain `transition-colors`
       * with no duration or easing, which is not "no opinion" — it silently
       * resolves to Tailwind's defaults, `150ms cubic-bezier(0.4, 0, 0.2, 1)`.
       * That is a third curve, unmanaged, sitting on most of the hover states in
       * the product while `globals.css` carefully documented two others.
       *
       * Rewriting all thirty-four would fix today and drift again next week,
       * because the untokenised form is the one people naturally type. Moving
       * the default is the fix that holds: bare `transition-*` now *is* the
       * house interaction response, and anything that needs the slower page
       * curve still asks for it explicitly with `ease-[var(--ease-out)]`.
       *
       * 120ms because these are colour changes answering a cursor, matching the
       * 0.12s Apple uses on its own controls.
       */
      transitionTimingFunction: {
        DEFAULT: "var(--ease-snap)",
      },
      transitionDuration: {
        DEFAULT: "var(--dur-react)",
      },

      /*
       * The type scale, rebuilt on Apple's optical tracking curve.
       *
       * ## The one thing that matters most
       *
       * Measured across apple.com, letter-spacing does **not** move in one
       * direction. It is negative on display sizes and turns *positive* as type
       * gets smaller:
       *
       *     80px  -0.015em      32px  +0.004em
       *     64px  -0.009em      28px  +0.007em
       *     56px  -0.005em      24px  +0.009em
       *     48px  -0.003em      21px  +0.011em
       *     40px   0            17px  +0.011em
       *
       * This is optical sizing, and it is most of why Apple's text looks
       * "right" at every size while a single tracking value looks wrong at two
       * of them. Large glyphs have too much apparent space between them and
       * need closing up; small glyphs crowd and need opening out. Every scale
       * this file has carried until now tracked negative all the way down,
       * which is why small labels read as cramped.
       *
       * ## The rest of it
       *
       * Body is 17px, which is Apple's, and larger than the 15–16 that app UI
       * conventionally uses. Line heights tighten as size grows — 1.05 at
       * display, 1.47 at body — because large type set at reading leading falls
       * apart into separate lines.
       *
       * Headings are weight 600 throughout. Apple uses exactly one heading
       * weight; the hierarchy is carried by size and colour, never by mixing
       * 500/600/700 down the page.
       */
      fontSize: {
        display: ["clamp(3rem, 7vw, 5rem)", { lineHeight: "1.05", letterSpacing: "-0.015em" }],
        hero: ["clamp(2.75rem, 6vw, 4rem)", { lineHeight: "1.0625", letterSpacing: "-0.009em" }],
        section: ["clamp(2rem, 4vw, 3rem)", { lineHeight: "1.08", letterSpacing: "-0.003em" }],

        figure: ["3.5rem", { lineHeight: "1", letterSpacing: "-0.005em" }],
        "figure-sm": ["2.5rem", { lineHeight: "1", letterSpacing: "0em" }],

        h1: ["clamp(2rem, 4vw, 2.5rem)", { lineHeight: "1.1", letterSpacing: "0em" }],
        h2: ["clamp(1.5rem, 3vw, 1.75rem)", { lineHeight: "1.14", letterSpacing: "0.007em" }],
        h3: ["1.3125rem", { lineHeight: "1.19", letterSpacing: "0.011em" }],
        lead: ["1.1875rem", { lineHeight: "1.42", letterSpacing: "0.012em" }],
        body: ["1.0625rem", { lineHeight: "1.47", letterSpacing: "0.011em" }],
        caption: ["0.875rem", { lineHeight: "1.43", letterSpacing: "0.016em" }],
        meta: ["0.75rem", { lineHeight: "1.33", letterSpacing: "0.02em" }],
      },

      /*
       * Every token carries `<alpha-value>`.
       *
       * Without it Tailwind cannot inject an opacity modifier: `fill-ink/28`,
       * `bg-ink/10` and friends resolve to an invalid colour and fall back to
       * **pure black**. That is not a subtle degradation — it turned the
       * scatter plot's soft grey cohort into hard black dots and drew a black
       * ring around the candidate's own marker, while `text-ink/70` and other
       * in-scale modifiers happened to keep working, which is exactly the kind
       * of partial failure that is easy to mistake for a design choice.
       */
      colors: {
        canvas: "hsl(var(--canvas) / <alpha-value>)",
        surface: "hsl(var(--surface) / <alpha-value>)",
        raised: "hsl(var(--raised) / <alpha-value>)",
        sunken: "hsl(var(--sunken) / <alpha-value>)",
        dark: "hsl(var(--dark) / <alpha-value>)",
        ink: {
          DEFAULT: "hsl(var(--ink) / <alpha-value>)",
          strong: "hsl(var(--ink-strong) / <alpha-value>)",
          muted: "hsl(var(--ink-muted) / <alpha-value>)",
          subtle: "hsl(var(--ink-subtle) / <alpha-value>)",
          inverted: "hsl(var(--ink-inverted) / <alpha-value>)",
        },
        line: {
          DEFAULT: "hsl(var(--line) / <alpha-value>)",
          strong: "hsl(var(--line-strong) / <alpha-value>)",
        },
        accent: {
          /* Text and fill are separate values. One blue cannot clear AA both as
             link text on the page ground and as a fill under white text — see
             the note in globals.css. */
          DEFAULT: "hsl(var(--accent) / <alpha-value>)",
          fill: "hsl(var(--accent-fill) / <alpha-value>)",
          hover: "hsl(var(--accent-hover) / <alpha-value>)",
          soft: "hsl(var(--accent-soft) / <alpha-value>)",
        },
        "on-accent": "hsl(var(--on-accent) / <alpha-value>)",
        positive: {
          DEFAULT: "hsl(var(--positive) / <alpha-value>)",
          soft: "hsl(var(--positive-soft) / <alpha-value>)",
        },
        caution: {
          DEFAULT: "hsl(var(--caution) / <alpha-value>)",
          soft: "hsl(var(--caution-soft) / <alpha-value>)",
        },
        negative: {
          DEFAULT: "hsl(var(--negative) / <alpha-value>)",
          soft: "hsl(var(--negative-soft) / <alpha-value>)",
        },
        /*
         * Series colours for charts, deliberately separate from the semantic
         * four above. `positive` and `negative` mean "this outcome is good" or
         * "this outcome is bad"; spending them on "series 1 of 4" teaches the
         * reader that one line is good news, which is a claim the chart is not
         * making. A chart that needs to say good/bad still uses the semantic
         * tokens — but then it is encoding an outcome, not a category.
         */
        viz: {
          1: "hsl(var(--viz-1) / <alpha-value>)",
          2: "hsl(var(--viz-2) / <alpha-value>)",
          3: "hsl(var(--viz-3) / <alpha-value>)",
          4: "hsl(var(--viz-4) / <alpha-value>)",
          5: "hsl(var(--viz-5) / <alpha-value>)",
          grid: "hsl(var(--viz-grid) / <alpha-value>)",
        },
      },
      /*
       * Radii, on Apple's steps.
       *
       * Measured: 5px dominates incidental shapes (193 uses), 8px on controls,
       * 18–28px on large cards, and **980px on every button** — a true pill, not
       * a rounded rectangle. The pill is the single most recognisable shape in
       * the system and the one thing a rounded-rect button can never look like.
       */
      borderRadius: {
        sm: "4px",
        DEFAULT: "5px",
        md: "8px",
        lg: "12px",
        xl: "18px",
        "2xl": "28px",
        pill: "980px",
      },
      fontFamily: {
        /*
         * San Francisco first, and it is not a webfont.
         *
         * `-apple-system` and `BlinkMacSystemFont` resolve to SF Pro on every
         * Apple device, with the Text/Display optical switch the OS applies
         * automatically above ~20px. That switch — tighter apertures and
         * narrower spacing on large sizes — is most of why Apple's headlines
         * look the way they do, and no downloaded copy of SF reproduces it.
         *
         * Inter is the fallback for Windows and Android: the closest common
         * grotesque to SF, and the reason the tracking curve in `fontSize`
         * carries the character even where the real face is absent.
         */
        sans: [
          "-apple-system",
          "BlinkMacSystemFont",
          "SF Pro Text",
          "SF Pro Display",
          "var(--font-fallback)",
          "Helvetica Neue",
          "Helvetica",
          "Arial",
          "sans-serif",
        ],
        mono: [
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "Consolas",
          "monospace",
        ],
      },
      boxShadow: {
        /* The two card levels are tokens now, so a panel drawn in CSS and a card
           drawn with a utility class cannot drift apart. */
        card: "var(--shadow-card)",
        "card-hover": "var(--shadow-card-hover)",
        raised: "var(--shadow-card-hover)",
        pop: "0 12px 40px -16px hsl(0 0% 0% / 0.16)",
        float: "var(--shadow-float)",
        lift: "var(--shadow-lift)",
      },
      keyframes: {
        "fade-up": {
          from: { opacity: "0", transform: "translateY(6px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "fade-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
        shimmer: {
          "100%": { transform: "translateX(100%)" },
        },
        "draw-in": {
          from: { strokeDashoffset: "var(--dash)" },
          to: { strokeDashoffset: "0" },
        },
        /*
         * `drift`, `float` and `marquee` are gone.
         *
         * They were the perpetual-motion utilities in the system: a 24s ambient
         * wash drift, a 6s bob on the hero pills, and a 46s horizontal ticker.
         * None carried state, progress, causality or feedback — they existed to
         * make the page look animated. The keyframes are deleted rather than
         * left available, so nothing can reintroduce a forever-loop by reaching
         * for a class that still exists.
         *
         * `marquee`'s only consumer, `marketing/marquee.tsx`, had no call sites
         * and was deleted with it.
         */
        "pulse-ring": {
          "0%": { transform: "scale(1)", opacity: "0.5" },
          "70%": { transform: "scale(2.4)", opacity: "0" },
          "100%": { transform: "scale(2.4)", opacity: "0" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.4s cubic-bezier(0.16, 1, 0.3, 1) both",
        "fade-in": "fade-in 0.3s ease-out both",
        // Loading feedback: the loop *is* the message ("still working").
        shimmer: "shimmer 1.6s infinite",
        // Survives at exactly one call site — the recording indicator on a live
        // interview. A blinking dot that means "recording" is a convention with
        // real content; the same dot on a static badge was decoration.
        "pulse-ring": "pulse-ring 2.8s cubic-bezier(0.16, 1, 0.3, 1) infinite",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
