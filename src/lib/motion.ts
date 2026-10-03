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
 * THE CURVES — SPLIT BY WHAT KIND OF MOTION IT IS
 * ===================================================================
 *
 * Both of these used to be `[0.4, 0, 0.6, 1]`, counted off apple.com. See the
 * long note in `globals.css`: the count was right and the reference was wrong.
 * apple.com is a brochure whose motion is scroll choreography over content
 * nobody can touch. This is an app.
 *
 * A symmetric curve has travelled 2% of its distance at 10% of its duration.
 * That flat spot is invisible on a parallax band and is the whole impression
 * on something arriving in front of a reader who is already looking at it.
 *
 * So: arrivals and departures are front-loaded, and the symmetric curve keeps
 * the one job it is genuinely right for — a thing moving from A to B while
 * staying on screen, which really does want to accelerate and decelerate.
 */

/** Something ARRIVES or LEAVES. Front-loaded — 22% of the way in the first 10%. */
export const EASE_OUT: Transition["ease"] = [0.23, 1, 0.32, 1];

/** Something MOVES on screen, A to B. Apple's symmetric curve, kept. */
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
 * ===================================================================
 * SPRINGS — FOR ANYTHING THE USER CAN INTERRUPT
 * ===================================================================
 *
 * These were beziers, on the argument that apple.com contains no springs. It
 * does not, and that is a fact about a marketing site. Every Apple interface
 * you can actually put a finger on is spring-driven, for one reason that has
 * nothing to do with taste: **a spring animates from wherever the value
 * currently is, at whatever velocity it currently has.** A fixed-duration
 * bezier has to restart from a known state, so interrupting one either snaps
 * or replays.
 *
 * That is the difference between a projection figure that ticks 62 → 66 when
 * you tick a box and one that drops to zero and counts back up. The first is
 * a number changing; the second is a widget resetting.
 *
 * Apple's two parameters, and Motion's `bounce`/`duration` spring maps onto
 * them directly:
 *
 *   damping ratio → `bounce`     1.0 critically damped = bounce 0, no overshoot
 *   response      → `duration`   how fast it reaches target, not how long it runs
 *
 * The rule for `bounce`: overshoot is only ever correct when the *gesture*
 * carried momentum. A flick may overshoot. A checkbox may not. Since nothing
 * in this product is thrown, the house spring is critically damped, and
 * `SPRING_MOMENTUM` exists for the one place a value is dragged.
 */

/** The default. Critically damped — arrives and stops, no overshoot. */
export const SPRING: Transition = { type: "spring", bounce: 0, duration: 0.4 };

/** Larger travel: sheets, panels, anything crossing real distance. */
export const SPRING_SOFT: Transition = { type: "spring", bounce: 0, duration: 0.55 };

/** Answers a press or a toggle. Same shape, less time to settle. */
export const SPRING_SNAP: Transition = { type: "spring", bounce: 0, duration: 0.3 };

/**
 * The one that overshoots, and only where a gesture carried momentum into it.
 * Apple's own drawer value: damping 0.8, response 0.3.
 */
export const SPRING_MOMENTUM: Transition = { type: "spring", bounce: 0.2, duration: 0.35 };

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
