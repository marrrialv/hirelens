import fs from "node:fs";
import path from "node:path";
import {
  siGoldmansachs,
  siNike,
  siPalantir,
  siUber,
  type SimpleIcon,
} from "simple-icons";
import logoSet from "@iconify-json/logos/icons.json";
import { cn } from "@/lib/utils";

/**
 * The employers people are aiming at, running past.
 *
 * ## Four sources, in order, and never a fifth
 *
 *   1. **A file in `public/logos/`** — an official asset supplied by hand.
 *      Always wins, because artwork from a company's own brand page beats
 *      anything a library carries.
 *   2. **SVG Logos** (`@iconify-json/logos`) — the full-colour horizontal
 *      lockup: symbol *and* name. Preferred over a bare glyph wherever it
 *      exists, because a lockup cannot be misread.
 *   3. **Simple Icons** — the official single-colour mark, for the brands only
 *      that library carries.
 *   4. **The company name, set in type** — for anything none of the three has.
 *
 * ## The four that are in no library, and were searched for properly
 *
 * **JPMorgan, McKinsey & Company, Blackstone and Bloomberg** are wordmarks here
 * because no maintained library has them. That is not an assumption: all
 * twenty-one logo and brand collections on the Iconify registry — Simple Icons,
 * SVG Logos, theSVG, theSVG Color, CoreUI Brands, Font Awesome Brands, Boxicons,
 * Streamline, selfh.st, Custom Brand Icons and the rest, roughly 50,000 icons
 * between them — return **zero** results for McKinsey, Blackstone and JPMorgan,
 * and the only Bloomberg hit is a pixel-art redraw in a HackerNoon UI set, which
 * is an approximation rather than the mark.
 *
 * Two near-misses are deliberately *not* used, because each is a different
 * company wearing a similar name:
 *
 *   - `chase` is JPMorgan Chase's consumer bank — a separate brand for a
 *     separate business.
 *   - `morgan-stanley` is not JPMorgan at all.
 *
 * Substituting either would be a fabricated logo by a subtler route than drawing
 * one. So these four stay as type until someone drops official artwork into
 * `public/logos/`, at which point they promote automatically.
 *
 * ## Why the lockup outranks the glyph
 *
 * Not colour — legibility. Asked to name the marks in an earlier version of this
 * row, the person who commissioned it read Stripe's bold "S" as Salesforce and
 * could not place Palantir's circle. A monochrome symbol carries a brand only
 * for someone who already knows it; a lockup carries the name. Stripe, Spotify,
 * Airbnb, Microsoft, Adobe and Meta are all lockups now for that reason.
 *
 * ## What this row is not
 *
 * It is not a customer logo wall. A row of company marks reads as *these are our
 * customers* to everyone who has ever seen one, and none of these companies has
 * any relationship with this product — they are the destinations its users are
 * applying to. The caller states that above the row, before the reader can form
 * the assumption, and that sentence is what makes the section mean what it is
 * supposed to mean. It should not be removed or softened.
 */

/** `[x, y, width, height]` in the artwork's own coordinates. */
type InkBox = readonly [number, number, number, number];

interface Employer {
  name: string;
  /** `public/logos/<slug>.svg` overrides everything else. */
  slug: string;
  /** A full-colour horizontal lockup from the SVG Logos set. */
  lockup?: string;
  /** The official monochrome mark, where Simple Icons has one. */
  glyph?: SimpleIcon;
  /**
   * The glyph's **ink** box inside its 24×24 frame — see `opticalScale`.
   * Required alongside `glyph`, because a Simple Icons frame is mostly empty.
   */
  ink?: InkBox;
}

type IconifyIcon = { body: string; width?: number; height?: number };
const LOGO_ICONS = logoSet.icons as unknown as Record<string, IconifyIcon>;

/**
 * A lockup's box, which for this set is also its ink box.
 *
 * Every SVG Logos lockup used here was measured with `getBBox()` and fills
 * 99.2–99.8% of its own viewBox height, so the frame needs no correction.
 *
 * Throws rather than falling back. A missing icon is exactly the case where
 * silence would be worst — the row would quietly demote a brand to type and
 * look like a design decision instead of a broken import.
 */
function lockupBox(name: string): InkBox {
  const icon = LOGO_ICONS[name];
  if (!icon) {
    throw new Error(
      `@iconify-json/logos has no icon "${name}". Supply the artwork in ` +
        `public/logos/ or drop the brand from the marquee — never substitute a ` +
        `different company's mark.`,
    );
  }
  return [0, 0, icon.width ?? 24, icon.height ?? 24];
}

const ROW_A: Employer[] = [
  { name: "Stripe", slug: "stripe", lockup: "stripe" },
  {
    name: "Goldman Sachs",
    slug: "goldman-sachs",
    glyph: siGoldmansachs,
    ink: [0, 6.9, 24, 10.3],
  },
  { name: "Spotify", slug: "spotify", lockup: "spotify" },
  { name: "McKinsey & Company", slug: "mckinsey" },
  { name: "Microsoft", slug: "microsoft", lockup: "microsoft" },
  { name: "Blackstone", slug: "blackstone" },
  { name: "Airbnb", slug: "airbnb", lockup: "airbnb" },
];

const ROW_B: Employer[] = [
  { name: "JPMorgan", slug: "jpmorgan" },
  { name: "Meta", slug: "meta", lockup: "meta" },
  { name: "Bloomberg", slug: "bloomberg" },
  { name: "Uber", slug: "uber", glyph: siUber, ink: [0, 8, 24, 8.1] },
  { name: "Adobe", slug: "adobe", lockup: "adobe" },
  { name: "Nike", slug: "nike", glyph: siNike, ink: [0, 7.8, 24, 8.4] },
  {
    name: "Palantir",
    slug: "palantir",
    glyph: siPalantir,
    ink: [2.5, 0, 19, 24],
  },
];

/**
 * How tall to draw a mark, as a multiple of the row's `--mark` size.
 *
 * ## The bug this exists to fix
 *
 * Sizing by the artwork's *frame* was making half the row illegible, because the
 * two libraries crop differently. Measured with `getBBox()`, the share of each
 * frame the ink actually occupies:
 *
 *   SVG Logos lockups     99%      the frame is the mark
 *   Palantir             100%
 *   Goldman Sachs         43%
 *   Nike                  35%
 *   Uber                  34%      ← eight units of ink in a 24-unit box
 *
 * So a uniform 36px frame drew Palantir's circle 36px tall and the word "Uber"
 * **12px** tall on the same line — a 3× spread that reads as some logos being
 * broken. Giving every glyph a viewBox cropped to its measured ink removes the
 * dead space, which is why each `glyph` above carries an `ink` box.
 *
 * ## Then the optical correction
 *
 * Equal ink height is still not equal presence: a five-to-one lockup at the same
 * height as a square mark has five times the area and dominates the row. Equal
 * *area* overcorrects the other way, shrinking lockups until their lettering
 * cannot be read.
 *
 * `height ∝ aspect^-0.15` sits between the two — wide marks come down a little,
 * square marks go up a little:
 *
 *   Meta        4.92 : 1   →  0.79 × mark
 *   Adobe       3.82 : 1   →  0.82 ×
 *   Uber        2.96 : 1   →  0.85 ×
 *   Stripe      2.39 : 1   →  0.88 ×
 *   Palantir    0.79 : 1   →  1.04 ×
 *
 * A 1.3× spread across the row, down from 3×, and every mark larger than it was.
 *
 * Re-derive the `ink` boxes by rendering each path into a detached `<svg>` and
 * calling `getBBox()`; they only move if a library redraws a path.
 */
const OPTICAL_EXPONENT = 0.15;

function opticalScale(ink: InkBox): number {
  return Number(Math.pow(ink[2] / ink[3], -OPTICAL_EXPONENT).toFixed(3));
}

/**
 * Make every `id` in a piece of inline SVG unique to its copy.
 *
 * The marquee renders each list twice, so an icon carrying a
 * `<linearGradient id="…">` — Meta's lockup carries two — would put duplicate
 * ids in the document. Both copies are identical today, so both `url(#…)`
 * references resolve to the first one and it happens to look right; that is
 * luck, not correctness, and it stops being true the moment the copies differ.
 */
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

const EXTENSIONS = ["svg", "png", "webp"];

/**
 * Hand-supplied artwork, resolved once at build time.
 *
 * A missing folder is not an error — it is the state this ships in, and it
 * simply means every employer falls through to a library or to type.
 */
const SUPPLIED: Map<string, string> = (() => {
  const found = new Map<string, string>();
  let entries: string[] = [];
  try {
    entries = fs.readdirSync(path.join(process.cwd(), "public", "logos"));
  } catch {
    return found;
  }
  for (const employer of [...ROW_A, ...ROW_B]) {
    for (const ext of EXTENSIONS) {
      const file = `${employer.slug}.${ext}`;
      if (entries.includes(file)) {
        found.set(employer.slug, `/logos/${file}`);
        break;
      }
    }
  }
  return found;
})();

export function EmployerMarquee() {
  return (
    <div
      /*
        `--mark` is the row's single size control: every mark's height and every
        wordmark's type size is a multiple of it, so the whole row scales
        together and no one logo can drift out of the set.

        The fade is a mask, not two gradient overlays. Overlays would have to be
        painted in the section's background colour, which pins this component to
        whatever surface it sits on and breaks the moment it moves or the theme
        changes. A mask dissolves the actual pixels, so it works on any ground in
        either theme.
      */
      className={cn(
        "relative select-none [--mark:26px] sm:[--mark:34px]",
        "[mask-image:linear-gradient(90deg,transparent,black_10%,black_90%,transparent)]",
      )}
    >
      <MarqueeRow items={ROW_A} duration={64} />
      <MarqueeRow items={ROW_B} duration={82} reverse className="mt-8 sm:mt-11" />
    </div>
  );
}

function MarqueeRow({
  items,
  duration,
  reverse = false,
  className,
}: {
  items: Employer[];
  /** Seconds for one full pass. Slower than it looks like it should be. */
  duration: number;
  reverse?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("group/row flex overflow-hidden", className)}>
      {[0, 1].map((copy) => (
        <ul
          key={copy}
          aria-hidden={copy === 1}
          className={cn(
            "marquee-track flex shrink-0 items-center",
            reverse && "marquee-track--reverse",
          )}
          style={{ animationDuration: `${duration}s` }}
        >
          {items.map((employer) => (
            <li key={employer.slug} className="flex items-center px-8 sm:px-12">
              <EmployerMark employer={employer} copy={copy} />
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}

/**
 * `.employer-mark` carries the whole resting and hover treatment — flat ink at
 * rest, real colour on approach, the row receding around it. It lives in
 * `globals.css` because the cascade between "the row is hovered" and "this mark
 * is hovered" needs real selectors to get the specificity right.
 */
function EmployerMark({
  employer,
  copy,
}: {
  employer: Employer;
  copy: number;
}) {
  const supplied = SUPPLIED.get(employer.slug);

  /* 1. Hand-supplied artwork wins. */
  if (supplied) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={supplied}
        alt={employer.name}
        loading="lazy"
        decoding="async"
        /*
          No optical correction: the ink box of a file dropped in by hand cannot
          be measured at build time, so it is drawn at the row's base size and
          trusted to be cropped sensibly — which official artwork is.
        */
        className="employer-mark h-[var(--mark)] w-auto shrink-0 object-contain"
      />
    );
  }

  /* 2. A full-colour lockup: the symbol and the name together. */
  if (employer.lockup) {
    const icon = LOGO_ICONS[employer.lockup];
    const box = lockupBox(employer.lockup);
    return (
      <svg
        role="img"
        aria-label={employer.name}
        viewBox={box.join(" ")}
        className="employer-mark w-auto shrink-0"
        style={{ height: `calc(var(--mark) * ${opticalScale(box)})` }}
        dangerouslySetInnerHTML={{
          __html: namespaceIds(icon.body, `${employer.slug}-${copy}`),
        }}
      />
    );
  }

  /* 3. The official monochrome mark, cropped to its ink. */
  if (employer.glyph && employer.ink) {
    return (
      <svg
        role="img"
        aria-label={employer.name}
        /*
          The measured ink box, not the 24×24 frame. Simple Icons centres a mark
          in a square whatever its shape, so the frame is up to 66% empty, and
          sizing by it is what made these wordmarks illegible.
        */
        viewBox={employer.ink.join(" ")}
        className="employer-mark w-auto shrink-0"
        style={{
          height: `calc(var(--mark) * ${opticalScale(employer.ink)})`,
          /* The brand's own colour, revealed when the filter lifts on hover. */
          fill: `#${employer.glyph.hex}`,
        }}
      >
        <path d={employer.glyph.path} />
      </svg>
    );
  }

  /*
   * 4. The name, set in type — JPMorgan, McKinsey, Blackstone, Bloomberg.
   *
   * Sized at 0.64 × the row size rather than at it, because a lockup's height
   * covers its symbol *and* its lettering, while a wordmark is lettering only.
   * Set at the full row size these four come out visibly bigger than the words
   * inside the logos beside them.
   *
   * 0.64 rather than a rounder number because it was chosen against the
   * artwork: rendered side by side at 0.72, 0.66 and 0.60, "Blackstone"
   * overpowered "Microsoft" and "Adobe" at the top of that range and went
   * slightly small at the bottom. It has to be a range rather than a figure
   * because the lockups disagree with each other — Meta is almost entirely
   * lettering, Microsoft is a tall symbol beside small type.
   */
  return (
    <span
      className="employer-mark whitespace-nowrap font-semibold leading-none tracking-[-0.01em] text-ink-strong"
      style={{ fontSize: "calc(var(--mark) * 0.64)" }}
    >
      {employer.name}
    </span>
  );
}
