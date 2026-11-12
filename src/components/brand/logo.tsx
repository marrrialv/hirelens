import * as React from "react";
import { cn } from "@/lib/utils";
import { BRAND } from "@/lib/brand";

/**
 * The HireLens mark.
 *
 * Three slabs and an arrow rising through them — an "h" whose crossbar has
 * become the growth line. Traced from the supplied artwork into three paths
 * rather than shipped as the .webp: at 20px in the nav a raster turns to
 * mud, and vector lets one file serve the favicon, the nav and a 1200px
 * share card.
 *
 * It paints in `currentColor`, so a caller sets the colour by setting text
 * colour — brand blue on paper, white inside a filled tile. Nothing here
 * hard-codes a hex, which is what keeps the mark correct in dark mode.
 */

const PATHS = [
  /* The arrow, whose tail runs into the upper slab. */
  "M51.6 12.15L51.69 12.23L50.76 13.24L42.47 21.95L37.7 25.88L28.73 32.84L27.48 34.18L26.97 35.18L26.64 36.61L26.64 52.44L26.22 53.28L13.24 62.99L12.9 63.16L12.57 63.08L12.31 62.74L12.31 42.55L12.48 41.72L12.82 40.96L13.57 40.13L26.72 30.32L41.72 18.85L42.97 17.51L42.97 16.5L42.14 15.92L38.79 15.33L51.1 12.23L51.52 12.23Z",
  /* Upper left slab. */
  "M26.05 0L26.47 0L26.64 0.17L26.64 26.39L26.39 26.97L13.24 36.94L12.73 37.11L12.31 36.69L12.31 11.9L12.57 10.89L13.4 9.63L25.97 0.08Z",
  /* Lower right slab. */
  "M43.48 26.05L44.06 26.14L44.48 26.72L44.48 53.45L44.15 54.28L31.92 63.92L31.33 64L31.08 63.58L31.08 37.36L31.25 36.44L31.58 35.69L32.08 35.1L43.39 26.14Z",
];

export function LogoMark({
  className,
  title,
  gradient,
}: {
  className?: string;
  /** Give it a name when it stands alone; omit beside the wordmark. */
  title?: string;
  /**
   * Paint the mark in the app's blue-to-violet instead of one colour. The
   * signed-in app's palette runs from blue into violet; the mark keeps its
   * shape and its blue end, and takes the palette's sweep.
   */
  gradient?: boolean;
}) {
  /*
   * Each copy gets its own gradient id. They were all "hl-mark-sweep", and a
   * url(#id) resolves to the first element with that id in the document —
   * which was inside the sidebar, hidden on a phone, so the phone's mark
   * painted with a gradient that never renders and vanished.
   */
  const id = `hl-mark-${React.useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg
      viewBox="0 0 64 64"
      className={cn("block size-5", className)}
      fill={gradient ? `url(#${id})` : "currentColor"}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
    >
      {title ? <title>{title}</title> : null}
      {gradient ? (
        <defs>
          <linearGradient id={id} x1="0" y1="64" x2="64" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#3D5AFE" />
            <stop offset="1" stopColor="#7C4DFF" />
          </linearGradient>
        </defs>
      ) : null}
      {PATHS.map((d) => (
        <path key={d.slice(0, 12)} d={d} />
      ))}
    </svg>
  );
}

/**
 * The mark inside its blue tile — the Instagram/avatar lockup.
 *
 * Wherever the mark needs to hold its own against a photograph or an
 * unknown ground (an avatar, a share card, a tab icon), it goes in the
 * tile. On the product's own paper it does not: a badge around a mark that
 * is already surrounded by white is one border too many.
 */
export function LogoTile({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-[22.5%] bg-brand text-white",
        "size-9",
        className,
      )}
      aria-hidden="true"
    >
      <LogoMark className="size-[62%]" />
    </span>
  );
}

/** The mark's own blue, for the places CSS cannot reach (og images, manifests). */
export const BRAND_BLUE = "#0356EB";

export const LOGO_PATHS = PATHS;

/**
 * The mark as a data URI, for `next/og`.
 *
 * Satori renders a subset of SVG and choked on the paths as JSX children
 * ("unsupported image format", which is resvg being handed nothing usable).
 * An `<img>` with the whole mark inlined is the documented way round it,
 * and it keeps the favicon, the Apple icon and the share card drawing the
 * same three paths as the nav.
 */
export function logoDataUri(fill: string): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="${fill}">` +
    PATHS.map((d) => `<path d="${d}"/>`).join("") +
    `</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}
export const LOGO_ALT = `${BRAND.name} logo`;
