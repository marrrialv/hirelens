import type { Transition, Variants } from "motion/react";

/**
 * The motion system.
 *
 * Every animation in the product exists to communicate one of five things:
 * arrival, state change, progress, causality, or focus. Nothing moves for
 * decoration — in a product whose job is to be believed, motion that draws
 * attention to itself costs credibility.
 *
 * Two rules hold everywhere:
 *   - Duration scales with distance travelled, never with importance.
 *   - Anything that moves must be legible the instant it stops.
 *
 * `prefers-reduced-motion` is honoured globally in `globals.css`, and the
 * `useReducedMotion` hook lets components drop to opacity-only where a
 * transform would be disorienting.
 */

/*
 * ===================================================================
 * THE CURVE, MEASURED FROM APPLE
 * ===================================================================
 *
 * Counted across apple.com, one curve carries almost everything:
 * `cubic-bezier(0.4, 0, 0.6, 1)`, 229 uses, against 171 on plain `ease`.
 *
 * It is **symmetric**. It eases in as much as it eases out. That is the
 * opposite of what this file had — `[0.16, 1, 0.3, 1]` is an expo curve that
 * dumps ninety per cent of its distance in the first third and then creeps to
 * a stop. Expo reads as eager, almost anxious. Apple's takes a moment to
 * leave and arrives flat, which is what makes their interfaces feel like they
 * were built by someone who was not in a hurry.
 */
export const EASE_OUT: Transition["ease"] = [0.4, 0, 0.6, 1];

/** The same curve. Apple does not distinguish; neither should this. */
export const EASE_IN_OUT: Transition["ease"] = [0.4, 0, 0.6, 1];

/*
 * The exception: motion that answers an input.
 *
 * The curve above is symmetric, which is right for the page moving on its own
 * and wrong for the page replying to you. A symmetric curve has covered 2% of
 * its distance at 10% of its duration; this one has covered 22%. Nobody notices
 * that on a scroll reveal. On the response to a click it is the whole
 * impression — an interface that appears to consider the request before acting
 * on it.
 *
 * Apple splits the same way. The 229 symmetric uses are page motion; their
 * controls answer on plain `ease`, which is front-loaded and near-identical to
 * this. So: `EASE_OUT` for what the product does, `EASE_SNAP` for what the user
 * did. Mirrors `--ease-snap` in globals.css.
 */
export const EASE_SNAP: Transition["ease"] = [0.25, 0.1, 0.25, 1];

/*
 * No springs.
 *
 * There is not a single spring or bounce anywhere on apple.com — every
 * animation is a bezier over a fixed duration. A spring on a score counter is
 * the tell of a product that wants to seem lively rather than one that is
 * confident about its numbers.
 *
 * These are kept as bezier transitions rather than deleted, so the handful of
 * call sites that import them keep compiling and quietly get the house curve
 * instead of an overshoot.
 */
export const SPRING: Transition = { duration: 0.32, ease: [0.4, 0, 0.6, 1] };
export const SPRING_SOFT: Transition = { duration: 0.4, ease: [0.4, 0, 0.6, 1] };

/*
 * Durations, and the longest is half a second.
 *
 * Apple's measured set is 0.1 / 0.12 / 0.24 / 0.32 / 0.344. Nothing on a
 * content page runs longer than about a third of a second.
 *
 * This file had `slow: 0.6` and `deliberate: 0.9` — roughly three times their
 * longest — and those were the values on every scroll reveal in the product.
 * A page with a dozen staggered 600ms entrances is still assembling itself
 * after the reader has started reading, and that lag is most of why the app
 * felt heavy even though nothing was actually slow.
 */
export const DURATION = {
  instant: 0.1,
  fast: 0.24,
  base: 0.32,
  slow: 0.34,
  deliberate: 0.5,
} as const;

/* ------------------------------------------------------------- Variants --- */

/** Content arriving on scroll. Short travel — long slides read as a carousel. */
export const revealUp: Variants = {
  hidden: { opacity: 0, y: 8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: DURATION.slow, ease: EASE_OUT },
  },
};

export const revealFade: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: DURATION.base, ease: EASE_OUT } },
};

export const revealScale: Variants = {
  hidden: { opacity: 0, scale: 0.985, y: 6 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { duration: DURATION.slow, ease: EASE_OUT },
  },
};

/**
 * Parent for staggered lists. Children inherit `hidden`/`visible` without
 * declaring their own transition, so a list reads as one gesture rather than
 * as N independent animations.
 */
export function staggerParent(stagger = 0.06, delayChildren = 0): Variants {
  return {
    hidden: {},
    visible: {
      transition: { staggerChildren: stagger, delayChildren },
    },
  };
}

/** Viewport config shared by every scroll reveal: fire once, slightly early. */
export const VIEWPORT = { once: true, amount: 0.25, margin: "0px 0px -80px 0px" } as const;
