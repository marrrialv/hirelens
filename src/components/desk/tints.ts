import type { MatchStrength } from "@/lib/types";

/**
 * The colours a job or a tool can wear.
 *
 * A plain module, not a client one: server pages read these tables too,
 * and a value imported from a `"use client"` file into a server component
 * arrives as a reference to the client bundle, not as the object.
 */

export type TintName = "sky" | "peach" | "lavender" | "mint" | "pink" | "lime";

export const TINT: Record<TintName, { tile: string; ink: string; chip: string; fill: string }> = {
  sky: {
    tile: "bg-tint-sky",
    ink: "text-tint-sky-ink",
    chip: "bg-tint-sky text-tint-sky-ink",
    fill: "bg-tint-sky-ink",
  },
  peach: {
    tile: "bg-tint-peach",
    ink: "text-tint-peach-ink",
    chip: "bg-tint-peach text-tint-peach-ink",
    fill: "bg-tint-peach-ink",
  },
  lavender: {
    tile: "bg-tint-lavender",
    ink: "text-tint-lavender-ink",
    chip: "bg-tint-lavender text-tint-lavender-ink",
    fill: "bg-tint-lavender-ink",
  },
  mint: {
    tile: "bg-tint-mint",
    ink: "text-tint-mint-ink",
    chip: "bg-tint-mint text-tint-mint-ink",
    fill: "bg-tint-mint-ink",
  },
  pink: {
    tile: "bg-tint-pink",
    ink: "text-tint-pink-ink",
    chip: "bg-tint-pink text-tint-pink-ink",
    fill: "bg-tint-pink-ink",
  },
  lime: {
    tile: "bg-tint-lime",
    ink: "text-tint-lime-ink",
    chip: "bg-tint-lime text-tint-lime-ink",
    fill: "bg-tint-lime-ink",
  },
};

export const TINT_ORDER: TintName[] = ["sky", "peach", "lavender", "mint", "pink", "lime"];

/** A job keeps one colour everywhere it appears, so it is recognisable before its name is read. */
export function tintFor(name: string): TintName {
  return TINT_ORDER[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % TINT_ORDER.length];
}

/** One mark per thing a job asks for, in the colour of its verdict on your CV. */
export const BAR: Record<MatchStrength, string> = {
  strong: "bg-[hsl(var(--hl-proven))]",
  partial: "bg-[hsl(var(--hl-once))]",
  weak: "bg-[hsl(var(--hl-similar))]",
  "needs-evidence": "bg-[hsl(var(--hl-listed))]",
  missing: "bg-[hsl(var(--hl-missing))]",
};
