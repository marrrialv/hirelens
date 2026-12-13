"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { useReducedMotionSafe } from "@/components/motion/scene";
import {
  ArrowRight,
  FileText,
  ListChecks,
  MessageSquareText,
  PenLine,
  ScanSearch,
} from "lucide-react";
import { siNetflix, type SimpleIcon } from "simple-icons";
import { BrandIcon } from "./brand-icon";
import { cn } from "@/lib/utils";

/**
 * The hero, in the register of a playful product page.
 *
 * A mesh of colour behind everything; employer tiles hanging in the space
 * around the headline, each drifting on its own clock; a row of five small
 * tiles joined by a line that says what the product is in five nouns — CV,
 * listing, score, rewrite, interview — with the lens in the middle; a headline
 * that arrives word by word out of a blur; and one dark pill with a lit ring
 * around it. The tiles are the employers people target, and the small print
 * under the buttons says so.
 *
 * Every entrance is spring-timed and runs once. The only loops are the tiles'
 * drift and the mesh, both decorative and both off under reduced motion.
 */


/*
 * Ten tiles, five a side, in the gutters.
 *
 * Every position keeps the tile outside the headline's column: the column
 * is 896px centred, which at 1280 wide (the narrowest width the tiles show
 * at) leaves 15% either side, and no tile here reaches past 14%. Three
 * sizes only — 56, 64, 72 — and the mark fills half the tile, so no logo
 * is a speck. Netflix is Simple Icons' flat red N rather than SVG Logos'
 * version, which ships a black square and a drop-shadow filter and read as
 * a smudge at this size. Salesforce's wide cloud went for the same reason;
 * Slack takes its place.
 */
type TileSize = "sm" | "md" | "lg";
const TILE_SIZE: Record<TileSize, string> = { sm: "size-14", md: "size-16", lg: "size-[4.5rem]" };

const TILES: { icon: string | SimpleIcon; label: string; className: string; size: TileSize }[] = [
  { icon: "spotify-icon", label: "Spotify", className: "left-[3%] top-[15%]", size: "lg" },
  { icon: "apple", label: "Apple", className: "left-[10%] top-[27%]", size: "sm" },
  { icon: "microsoft-icon", label: "Microsoft", className: "left-[2%] top-[40%]", size: "md" },
  { icon: "airbnb-icon", label: "Airbnb", className: "left-[10%] top-[52%]", size: "sm" },
  { icon: "google-icon", label: "Google", className: "left-[3%] top-[66%]", size: "md" },
  { icon: "meta-icon", label: "Meta", className: "right-[3%] top-[13%]", size: "lg" },
  { icon: "slack-icon", label: "Slack", className: "right-[10%] top-[25%]", size: "sm" },
  { icon: "adobe-icon", label: "Adobe", className: "right-[2%] top-[38%]", size: "md" },
  { icon: siNetflix, label: "Netflix", className: "right-[10%] top-[51%]", size: "sm" },
  { icon: "shopify", label: "Shopify", className: "right-[4%] top-[65%]", size: "md" },
];

const STEPS = [
  { icon: FileText, label: "Your CV" },
  { icon: ListChecks, label: "The job" },
  { icon: ScanSearch, label: "The score", lens: true },
  { icon: PenLine, label: "The rewrite" },
  { icon: MessageSquareText, label: "The interview" },
];

const SPRING = { type: "spring", duration: 0.6, bounce: 0.2 } as const;

export function HeroPlayful({ ticker }: { ticker: React.ReactNode }) {
  const reduced = useReducedMotionSafe();
  /*
   * `initial: false` under reduced motion, not an empty prop set. The server
   * never knows the preference and always renders the hidden first frame
   * inline; a client that then passes no `animate` leaves that frame in
   * place and the hero arrives as a headline on an empty field. With
   * `initial: false` motion writes the resting values on mount, instantly.
   */
  const enter = (delay: number) => ({
    initial: reduced ? false : { opacity: 0, scale: 0.85, y: 12 },
    animate: { opacity: 1, scale: 1, y: 0 },
    transition: reduced ? { duration: 0 } : { ...SPRING, delay },
  });

  return (
    <section className="grain relative isolate flex min-h-svh flex-col overflow-hidden pt-24 sm:pt-28">

      {/* The tiles. Hidden below xl: narrower than that, the headline's
          column is the whole width and the tiles would sit on the words. */}
      <ul
        aria-label="Employers people analyse roles at"
        className="pointer-events-none absolute inset-0 hidden xl:block"
      >
        {TILES.map((tile, index) => (
          <motion.li
            key={tile.label}
            className={cn("pointer-events-auto absolute", tile.className)}
            {...enter(0.15 + index * 0.06)}
          >
            {/* Three elements, one transform each: the entrance on the item,
                the nudge under the cursor (its own spring, so it does not
                inherit the entrance delay), the drift on the tile itself. */}
            <Tile
              icon={tile.icon}
              label={tile.label}
              size={TILE_SIZE[tile.size]}
              reduced={reduced}
            />
          </motion.li>
        ))}
      </ul>

      <div className="container relative flex flex-1 flex-col items-center justify-center pb-16 text-center sm:pb-20">
        {/* Five nouns on a line. */}
        <motion.ol
          className="relative flex items-center gap-2 sm:gap-3"
          {...enter(0.05)}
          aria-label="What HireLens reads and produces"
        >
          <span
            aria-hidden
            className="absolute inset-x-6 top-1/2 -z-10 h-px bg-gradient-to-r from-transparent via-ink/20 to-transparent"
          />
          {STEPS.map((step) => (
            <li
              key={step.label}
              className={cn(
                "flex items-center justify-center rounded-xl bg-surface shadow-card ring-1 ring-ink/[0.06]",
                step.lens ? "size-12 sm:size-14" : "size-10 sm:size-11",
              )}
              title={step.label}
            >
              <step.icon
                className={cn(
                  step.lens ? "size-6 text-accent" : "size-4 text-ink-muted",
                )}
                aria-hidden
              />
              <span className="sr-only">{step.label}</span>
            </li>
          ))}
        </motion.ol>

        {/*
          38px on a phone rather than the 48px the display clamp floors at.
          At 48 the headline broke to four lines with "what" and "missing."
          each alone on one, which reads as a mistake; 38 fits it in the two
          the design is built around. Measured, not guessed.
        */}
        <h1 className="display-xl mt-8 max-w-4xl text-balance text-[2.375rem] leading-[1.05] tracking-[-0.022em] text-ink-strong sm:mt-10 sm:text-[clamp(2.5rem,4.6vw,3.5rem)]">
          {/*
            One sentence, split across the two weights so the grey half sets
            it up and the black half lands it. Broken here on purpose: at the
            display size this column fits about 24 characters, and letting it
            wrap by itself left "is" orphaned at the end of a line with
            "missing." alone underneath.
          */}
          <WordsIn
            text="Your CV might be why"
            className="font-normal text-ink-muted"
            delay={0.2}
          />
          <br />
          <WordsIn text="you're not getting interviews." delay={0.5} />
        </h1>

        <motion.p
          className="mx-auto mt-6 max-w-2xl text-balance text-lead leading-relaxed text-ink-muted sm:text-h3"
          {...enter(0.85)}
        >
          Discover what your CV actually proves against a job description,
          uncover hidden gaps, and get a clear plan to become a stronger
          applicant.
        </motion.p>

        <motion.div
          className="mt-9 flex flex-wrap items-center justify-center gap-4"
          {...enter(1)}
        >
          <span className="glow-ring">
            <Link
              href="/signup"
              className="focus-ring group inline-flex h-12 items-center gap-2 rounded-pill bg-dark px-6 text-body font-semibold text-ink-inverted"
            >
              Analyze my CV — free
              <ArrowRight
                className="size-4 transition-transform duration-300 group-hover:translate-x-0.5"
                aria-hidden
              />
            </Link>
          </span>
          <Link
            href="/example"
            className="focus-ring rounded-pill px-4 py-2.5 text-body text-accent underline-offset-4 hover:underline"
          >
            Explore an example
          </Link>
        </motion.div>

        {/*
          What the button leads to, in the order it happens (the sign-up
          form, then the two onboarding steps, then the report), so nobody
          clicks without knowing what they are agreeing to.
        */}
        <motion.div className="mt-6" {...enter(1.1)}>
          <ol className="mx-auto flex w-fit flex-col items-start gap-1.5 text-caption text-ink sm:flex-row sm:items-center sm:gap-2">
            {["Create a free account", "Add your CV", "Paste a job"].map((label, i) => (
              <li key={label} className="flex items-center gap-2">
                {i > 0 ? <ArrowRight className="hidden size-3 text-ink-subtle sm:block" aria-hidden /> : null}
                <span className="grid size-5 place-items-center rounded-full bg-accent-soft text-[0.6875rem] font-semibold text-accent">
                  {i + 1}
                </span>
                {label}
              </li>
            ))}
          </ol>
          <p className="mt-2 text-caption text-ink-muted">
            Your first X-Ray in about two minutes. One free every month, no card
            needed.
          </p>
        </motion.div>
      </div>

      {/*
        The ticker, on the hero's bottom edge, under one line that says what
        it is before the reader forms the assumption — a row of company marks
        reads as a customer list by default. None of these companies uses,
        endorses or is affiliated with this product; they are destinations,
        and so are the tiles above. The marquee itself is a server component
        (it reads the logo directory), so the page passes it in as a slot.
      */}
      {/* `min-w-0`: a flex item sizes to its content by default, and the
          marquee track is wider than any viewport. */}
      <motion.div
        className="relative w-full min-w-0 overflow-hidden pb-8 sm:pb-10"
        {...enter(1.2)}
      >
        <p className="mb-4 px-6 text-center text-caption text-ink-muted">
          Companies people apply to with HireLens. They are not our customers or partners.
        </p>
        {ticker}
      </motion.div>
    </section>
  );
}

/** One tile: the drift on the inner element, the nudge on the outer one. */
function Tile({
  icon,
  label,
  size,
  reduced,
}: {
  icon: string | SimpleIcon;
  label: string;
  size: string;
  reduced: boolean;
}) {
  return (
    <motion.div
      whileHover={reduced ? undefined : { scale: 1.12, rotate: -4 }}
      whileTap={reduced ? undefined : { scale: 0.9 }}
      transition={{ type: "spring", duration: 0.35, bounce: 0.3 }}
    >
      <div
        className={cn(
          "float flex items-center justify-center rounded-2xl bg-surface shadow-float ring-1 ring-ink/[0.06]",
          size,
        )}
        title={label}
      >
        {typeof icon === "string" ? (
          <BrandIcon name={icon} title={label} className="size-1/2" />
        ) : (
          <svg viewBox="0 0 24 24" role="img" aria-label={label} className="size-1/2" fill={`#${icon.hex}`}>
            <path d={icon.path} />
          </svg>
        )}
      </div>
    </motion.div>
  );
}

/**
 * A line of words that arrive one at a time out of a blur.
 *
 * The single most recognisable gesture on the reference pages. Blur is a
 * filter, which the motion rules here normally reserve for nothing — it is
 * allowed once, on the headline, because it runs a single time on a page's
 * first paint, on a handful of words, and is the entrance the page is known
 * by. Reduced motion renders the words in place.
 */
export function WordsIn({
  text,
  delay = 0,
  className,
}: {
  text: string;
  delay?: number;
  className?: string;
}) {
  const reduced = useReducedMotionSafe();
  const words = text.split(" ");
  return (
    <span className={cn("inline", className)}>
      {words.map((word, index) => (
        <React.Fragment key={`${word}-${index}`}>
          <motion.span
            className="inline-block"
            initial={
              reduced ? false : { opacity: 0, filter: "blur(12px)", y: 10 }
            }
            animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
            transition={{
              type: "spring",
              duration: 0.7,
              bounce: 0.1,
              delay: delay + index * 0.09,
            }}
          >
            {word}
          </motion.span>
          {index < words.length - 1 ? " " : null}
        </React.Fragment>
      ))}
    </span>
  );
}
