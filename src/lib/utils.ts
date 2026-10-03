import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * `cn` has to be told about the custom type scale.
 *
 * tailwind-merge resolves conflicts by class *group*, and it infers the group
 * from the class name. It knows `text-lg` is a font size and `text-red-500` is
 * a colour. It has never heard of `text-figure`, so it guessed — and guessed
 * colour, which put it in the same group as `text-caution`.
 *
 * The result was silent and total: `cn("text-figure", "text-caution")` emitted
 * only `text-caution`, and the score on the analysis hero — the largest number
 * in the product — rendered at the inherited **15px instead of 56px**. Nothing
 * errored, the class was simply gone from the DOM. Every `cn()` call pairing a
 * scale token with a text colour had the same hole.
 *
 * Declaring the scale here closes it for all of them at once.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [
        {
          text: [
            "display",
            "figure",
            "figure-sm",
            "h1",
            "h2",
            "h3",
            "lead",
            "body",
            "caption",
            "meta",
            "hero",
            "section",
          ],
        },
      ],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(value: string | number | Date) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
}

export function relativeTime(value: string | number | Date) {
  const then = new Date(value).getTime();
  const diffDays = Math.round((then - Date.now()) / 86_400_000);
  const rtf = new Intl.RelativeTimeFormat("en-US", { numeric: "auto" });
  if (Math.abs(diffDays) < 1) return "today";
  if (Math.abs(diffDays) < 30) return rtf.format(diffDays, "day");
  if (Math.abs(diffDays) < 365) return rtf.format(Math.round(diffDays / 30), "month");
  return rtf.format(Math.round(diffDays / 365), "year");
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/**
 * How a percentile is phrased.
 *
 * "Top X%" only means something in the upper half — telling a candidate at the
 * 29th percentile they are "top 71%" is technically true and completely
 * misleading. Below the median the honest phrasing is the one that doesn't
 * flatter. Every surface that shows a position uses this so they can't drift
 * apart.
 */
/**
 * Where a score sits, as a band rather than a point.
 *
 * ## Why this is not a number any more
 *
 * The percentile is a logistic transform of the score and nothing else:
 * `100 / (1 + exp(-(score - 58) / 11))`. It measures no candidates, real or
 * otherwise — it is the score, re-expressed. Printed as "82nd percentile" it
 * reads as a population statistic, which is the strongest claim in the product
 * and the one with the least behind it.
 *
 * Its precision is also fabricated: 101 possible scores map onto 63 distinct
 * percentiles, so the unit digit encodes nothing the score can distinguish.
 *
 * A band says the true thing — roughly where this sits — without implying a
 * measurement. Every caller pairs it with the word *modelled*.
 */
export function positionLabel(percentile: number) {
  if (percentile >= 90) return "Top tenth";
  if (percentile >= 75) return "Top quarter";
  if (percentile >= 50) return "Upper half";
  if (percentile >= 25) return "Lower half";
  return "Bottom quarter";
}

export function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Deterministic 0..1 pseudo-random from a string seed (stable across renders). */
export function seededRandom(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function id(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

/**
 * English ordinal suffix.
 *
 * Hardcoding "th" is right 80% of the time and produces "the 71th" the rest,
 * which reads as a typo in the middle of a sentence about the reader's
 * competitiveness. The 11–13 exception is the whole reason this needs a
 * function rather than a lookup on the last digit.
 */
export function ordinal(n: number): string {
  const abs = Math.abs(Math.round(n));
  const lastTwo = abs % 100;
  if (lastTwo >= 11 && lastTwo <= 13) return `${abs}th`;
  switch (abs % 10) {
    case 1:
      return `${abs}st`;
    case 2:
      return `${abs}nd`;
    case 3:
      return `${abs}rd`;
    default:
      return `${abs}th`;
  }
}

/**
 * "1 line", "3 lines" — the count and its noun, agreeing.
 *
 * A product that quotes someone's CV back to them and says "1 lines rewritten"
 * has undermined itself at exactly the moment it is asking to be believed. The
 * defect is trivial and the impression is not, which is why this lives in one
 * place rather than being fixed at each call site.
 *
 * `plural` handles the irregulars by taking the plural form explicitly.
 */
export function plural(count: number, singular: string, pluralForm?: string): string {
  return count === 1 ? singular : (pluralForm ?? `${singular}s`);
}

/** The count and its noun together: `countOf(1, "line")` → "1 line". */
/**
 * Points on the score, for display.
 *
 * Costs and gains are modelled to a tenth of a point so that a low-weight
 * preferred requirement is never reported as costing *nothing* — that was
 * the single most common way a row's significance went unstated. Below one
 * point the honest label is "<1", not a rounded 0 and not a rounded-up 1.
 */
export function formatPoints(points: number): string {
  if (!(points > 0)) return "0";
  if (points < 1) return "<1";
  return String(Math.round(points));
}

export function countOf(count: number, singular: string, pluralForm?: string): string {
  return `${count} ${plural(count, singular, pluralForm)}`;
}
