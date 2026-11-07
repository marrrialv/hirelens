import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";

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
      /*
       * 16px on a phone, 24px from `sm`. At 390 wide, 24px gutters plus a
       * card's padding plus a tile's padding left 262px for content, which
       * is why every label wrapped. iOS uses 16 at the screen edge; so does
       * this now.
       */
      padding: { DEFAULT: "1rem", sm: "1.5rem" },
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
       * Alpha steps the modifiers actually use.
       *
       * Tailwind generates `bg-x/N` only for N in its opacity scale — multiples
       * of five. Every off-scale value in this codebase (`bg-positive-fill/14`
       * on the check rings, `bg-ink/8`, `/12`, `/16`, the nav's `/66` and
       * `/76`, the toolbar's `/92`) was silently producing *no class at all*:
       * transparent rings, a bar with no ground. Measured in the browser by
       * reading computed backgrounds. Adding the steps is the fix that holds —
       * the values were chosen on purpose, and the utility should exist.
       */
      opacity: {
        6: "0.06",
        8: "0.08",
        12: "0.12",
        14: "0.14",
        16: "0.16",
        18: "0.18",
        22: "0.22",
        28: "0.28",
        66: "0.66",
        76: "0.76",
        92: "0.92",
      },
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
       * The type scale, on Inter's own dynamic-tracking curve.
       *
       * ## The one thing that matters most
       *
       * This scale used to carry tracking measured off apple.com, where
       * letter-spacing turns *positive* as type gets smaller (+0.011em at 17px,
       * +0.02em at 12px). That is right for SF Pro and wrong for Inter, which
       * is drawn with noticeably more built-in sidebearing at text sizes.
       * Applying SF's curve to Inter is what made body copy and small labels
       * read loose rather than crisp.
       *
       * Inter publishes its own correction, and these are its numbers rather
       * than my taste — the dynamic-tracking formula from rsms.me/inter:
       *
       *     tracking(px) = -0.0223 + 0.185 * e^(-0.1745 * px)
       *
       * evaluated at each step's rendered size (the midpoint of the clamp where
       * there is one):
       *
       *     80px  -0.022em      21px  -0.018em
       *     64px  -0.022em      19px  -0.016em
       *     48px  -0.022em      17px  -0.013em
       *     40px  -0.022em      14px  -0.006em
       *     28px  -0.020em      12px   0
       *
       * It runs negative everywhere and flattens to about -0.022em, so headings
       * tighten and small type relaxes back to neutral instead of being pushed
       * apart. Uppercase is the exception and always needs opening out — that
       * lives in `.microlabel`, not here.
       *
       * Because the values are in `em`, a clamped size stays correctly tracked
       * at every width it resolves to; the curve is flat enough across each
       * clamp's range that one value covers it (the widest spread, `section`
       * at 32-48px, varies by 0.0006em).
       *
       * ## The rest of it
       *
       * Body is 17px, which is Apple's, and larger than the 15-16 that app UI
       * conventionally uses. Line heights tighten as size grows — 1.05 at
       * display, 1.47 at body — because large type set at reading leading falls
       * apart into separate lines. They are deliberately unchanged by the move
       * to Inter: the vertical rhythm of every screen is built on them.
       *
       * Headings are weight 600 throughout. Exactly one heading weight; the
       * hierarchy is carried by size and colour, never by mixing 500/600/700
       * down the page.
       */
      fontSize: {
        display: ["clamp(3rem, 7vw, 5rem)", { lineHeight: "1.05", letterSpacing: "-0.022em" }],
        hero: ["clamp(2.75rem, 6vw, 4rem)", { lineHeight: "1.0625", letterSpacing: "-0.022em" }],
        section: ["clamp(2rem, 4vw, 3rem)", { lineHeight: "1.08", letterSpacing: "-0.022em" }],

        /*
         * The figures.
         *
         * `figure-lg` and `figure-xl` are the headline score. Both were
         * hand-typed as `text-[clamp(...)] leading-[0.82] tracking-[-0.03em]`
         * at three call sites — the same decision written out three times, and
         * the last arbitrary sizes left in the codebase.
         *
         * They keep -0.03em rather than the curve's -0.022em, deliberately. A
         * lone tabular numeral at 7rem is not running text: tabular figures
         * carry a fixed advance built for column alignment, which reads as a
         * gap when three digits sit alone at display size.
         */
        figure: ["3.5rem", { lineHeight: "1", letterSpacing: "-0.022em" }],
        "figure-sm": ["2.5rem", { lineHeight: "1", letterSpacing: "-0.022em" }],
        "figure-lg": ["clamp(4.5rem, 12vw, 7rem)", { lineHeight: "0.82", letterSpacing: "-0.03em" }],
        "figure-xl": ["clamp(5rem, 15vw, 8.5rem)", { lineHeight: "0.82", letterSpacing: "-0.03em" }],

        h1: ["clamp(2rem, 4vw, 2.5rem)", { lineHeight: "1.1", letterSpacing: "-0.022em" }],
        h2: ["clamp(1.5rem, 3vw, 1.75rem)", { lineHeight: "1.14", letterSpacing: "-0.02em" }],
        h3: ["1.3125rem", { lineHeight: "1.19", letterSpacing: "-0.018em" }],
        lead: ["1.1875rem", { lineHeight: "1.42", letterSpacing: "-0.016em" }],
        body: ["1.0625rem", { lineHeight: "1.47", letterSpacing: "-0.013em" }],
        caption: ["0.875rem", { lineHeight: "1.43", letterSpacing: "-0.006em" }],
        meta: ["0.75rem", { lineHeight: "1.33", letterSpacing: "0em" }],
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
          /* The rule above a total, and the card's own edge. */
          heavy: "hsl(var(--line-heavy) / <alpha-value>)",
        },
        /*
         * The card's printed ink — a different pen from `ink`, not a
         * lighter one. Column heads, row labels, par values, units.
         */
        print: {
          DEFAULT: "hsl(var(--print) / <alpha-value>)",
          faint: "hsl(var(--print-faint) / <alpha-value>)",
        },
        tint: {
          pink: "hsl(var(--tint-pink) / <alpha-value>)",
          "pink-ink": "hsl(var(--tint-pink-ink) / <alpha-value>)",
          mint: "hsl(var(--tint-mint) / <alpha-value>)",
          "mint-ink": "hsl(var(--tint-mint-ink) / <alpha-value>)",
          sky: "hsl(var(--tint-sky) / <alpha-value>)",
          "sky-ink": "hsl(var(--tint-sky-ink) / <alpha-value>)",
          lavender: "hsl(var(--tint-lavender) / <alpha-value>)",
          "lavender-ink": "hsl(var(--tint-lavender-ink) / <alpha-value>)",
          peach: "hsl(var(--tint-peach) / <alpha-value>)",
          "peach-ink": "hsl(var(--tint-peach-ink) / <alpha-value>)",
          lime: "hsl(var(--tint-lime) / <alpha-value>)",
          "lime-ink": "hsl(var(--tint-lime-ink) / <alpha-value>)",
        },
        /* The logo blue. Fixed in both themes: a brand mark that changes
           colour with the theme is no longer the brand mark. */
        brand: {
          DEFAULT: "hsl(var(--brand) / <alpha-value>)",
          mark: "hsl(var(--brand-mark) / <alpha-value>)",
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
        /*
         * `DEFAULT` is the text-safe shade and belongs in `text-*`. `fill` is
         * the Apple system hue and belongs in `bg-*` on bars, dots and rulers.
         * A bar painted with the DEFAULT is the forest-green / brick-red look
         * this split exists to remove. See the note in globals.css.
         */
        positive: {
          DEFAULT: "hsl(var(--positive) / <alpha-value>)",
          fill: "hsl(var(--positive-fill) / <alpha-value>)",
          soft: "hsl(var(--positive-soft) / <alpha-value>)",
        },
        caution: {
          DEFAULT: "hsl(var(--caution) / <alpha-value>)",
          fill: "hsl(var(--caution-fill) / <alpha-value>)",
          soft: "hsl(var(--caution-soft) / <alpha-value>)",
        },
        negative: {
          DEFAULT: "hsl(var(--negative) / <alpha-value>)",
          fill: "hsl(var(--negative-fill) / <alpha-value>)",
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
         * Inter first, and it is the face — not the fallback.
         *
         * The previous stack led with `-apple-system`, which meant Apple
         * devices rendered SF Pro and everything else rendered Inter. Two faces
         * with one set of metrics tuned for one of them; the scale above is
         * Inter's curve, so Inter has to be what receives it.
         *
         * `var(--font-sans)` already expands to Inter *plus* the metric-matched
         * fallback next/font generates (`adjustFontFallback`), so the swap from
         * fallback to real face costs no layout shift. The names after it are
         * the belt-and-braces path for the case where the woff2 never arrives —
         * the system grotesque, which is still the closest thing to Inter on
         * each platform.
         *
         * There is no second family. `display` (Instrument Serif) is gone:
         * headings are Inter at 600, and hierarchy comes from size, weight and
         * colour rather than from a change of voice.
         */
        sans: [
          "var(--font-sans)",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
        /* Code, keyboard keys and the delete-confirmation token. Nothing else. */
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
  plugins: [animate],
};

export default config;
