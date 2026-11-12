import "server-only";
import * as icons from "simple-icons";

/**
 * A company's logo, looked up by name in Simple Icons (CC0, bundled).
 *
 * Server-only on purpose. The full set is ~3,400 marks; importing it into
 * a client component would ship all of them to the browser. Pages look a
 * logo up here and hand the one path they need to the client.
 *
 * Bundled rather than fetched from a logo service: a request per company
 * would tell a third party which jobs this person is applying to.
 *
 * No match means no logo, and the caller shows the company's initial. A
 * near miss is worse than none, so only an exact name match counts.
 */

export interface CompanyLogo {
  /** One SVG path on a 24×24 canvas. */
  path: string;
  /** The brand colour, as #RRGGBB. */
  hex: string;
  /** True when that colour is too pale to read on white. */
  light: boolean;
}

type Icon = { title: string; slug: string; hex: string; path: string };

const norm = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\b(inc|ltd|llc|plc|gmbh|corp|corporation|limited|co|ag|sa|bv|the)\b/g, " ")
    .replace(/\s+/g, "");

const all = Object.values(icons as unknown as Record<string, Icon>).filter(
  (icon): icon is Icon => Boolean(icon && typeof icon === "object" && icon.slug && icon.path),
);
const bySlug = new Map(all.map((icon) => [icon.slug, icon]));
const byTitle = new Map(all.map((icon) => [norm(icon.title), icon]));

function luminance(hex: string) {
  const channel = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
}

const cache = new Map<string, CompanyLogo | null>();

export function logoFor(company: string | null | undefined): CompanyLogo | null {
  if (!company) return null;
  const key = norm(company);
  if (!key) return null;
  if (cache.has(key)) return cache.get(key) ?? null;
  const icon = bySlug.get(key) ?? byTitle.get(key);
  const logo = icon
    ? {
        path: icon.path,
        hex: `#${icon.hex}`,
        /* White on a pale brand colour fails; those marks sit on ink instead. */
        light: luminance(icon.hex) > 0.55,
      }
    : null;
  cache.set(key, logo);
  return logo;
}
