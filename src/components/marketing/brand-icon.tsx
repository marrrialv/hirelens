import * as React from "react";
import logoSet from "@iconify-json/logos/icons.json";
import { cn } from "@/lib/utils";

type IconifyIcon = { body: string; width?: number; height?: number; left?: number; top?: number };
const ICONS = logoSet.icons as unknown as Record<string, IconifyIcon>;
/*
 * Iconify's per-icon dimensions are optional and fall back to the *set's*
 * root values — 256 for this set. Defaulting to 24 here cropped every icon
 * that relied on the root (Spotify, Microsoft, LinkedIn…) to its top-left
 * tenth.
 */
const ROOT = logoSet as unknown as { width?: number; height?: number };
const ROOT_W = ROOT.width ?? 16;
const ROOT_H = ROOT.height ?? 16;

/**
 * A brand mark from SVG Logos, inline.
 *
 * The set is already a dependency (the employer marquee uses its lockups);
 * this renders its square icon variants — "spotify-icon", "anthropic-icon" —
 * at any size. Throws on a missing key rather than rendering an empty box,
 * for the same reason the marquee does: a tile with no mark would look like
 * a design decision.
 *
 * Ids inside a body are namespaced by the icon's name. Several bodies in
 * the set define gradients called `a` and `b`; inlined side by side, the
 * first definition on the page wins for all of them, which is how a
 * Microsoft tile ended up filled with Adobe's red. The same icon twice on a
 * page shares its (identical) definitions, which is harmless.
 */
export function BrandIcon({
  name,
  className,
  title,
}: {
  name: string;
  className?: string;
  /** Accessible name. Omit for a purely decorative use (aria-hidden is set). */
  title?: string;
}) {
  const icon = ICONS[name];
  if (!icon) throw new Error(`@iconify-json/logos has no icon "${name}".`);
  const w = icon.width ?? ROOT_W;
  const h = icon.height ?? ROOT_H;
  return (
    <svg
      viewBox={`${icon.left ?? 0} ${icon.top ?? 0} ${w} ${h}`}
      className={cn("block", className)}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      dangerouslySetInnerHTML={{ __html: (title ? `<title>${title}</title>` : "") + namespaceIds(icon.body, name) }}
    />
  );
}

function namespaceIds(body: string, suffix: string): string {
  const ids = [...body.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  let out = body;
  for (const id of ids) {
    const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out
      .replace(new RegExp(`\\bid="${escaped}"`, "g"), `id="${id}-${suffix}"`)
      .replace(new RegExp(`url\\(#${escaped}\\)`, "g"), `url(#${id}-${suffix})`)
      .replace(new RegExp(`href="#${escaped}"`, "g"), `href="#${id}-${suffix}"`);
  }
  return out;
}
