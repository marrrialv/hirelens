"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { HeroAnalysis } from "./hero-analysis";

/**
 * The hero's stage.
 *
 * Wraps the analysis panel in a perspective tilt that settles to flat on
 * arrival, so the panel reads as an object with a position in space rather than
 * a picture pinned to the page — the difference between a screenshot and a
 * product sitting on a desk.
 *
 * The rotation is 6 degrees and resolves in under a second. Anything more and
 * the interface stops being legible, which would trade the one thing the hero
 * is actually there to do.
 */
export function HeroStage() {
  const ref = React.useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  /*
   * No parallax.
   *
   * The stage used to translate 70px against the scroll. Parallax communicates
   * nothing here — the hero is not deeper than the page, and pretending it is
   * costs a scroll-linked transform on the first thing anyone sees. It also
   * fights the one piece of motion in this component that does mean something:
   * the settle below, which says the interface has arrived and finished.
   *
   * That entrance is kept. It happens once, it resolves, and then the hero is
   * still — which is the difference between a product and a screensaver.
   */
  if (reduced) {
    return (
      <div ref={ref} className="relative lg:pl-4">
        <HeroAnalysis />
      </div>
    );
  }

  return (
    <div ref={ref} className="relative lg:pl-4" style={{ perspective: 1400 }}>
      <motion.div
        initial={{ rotateX: 7, rotateY: -6, scale: 0.97 }}
        animate={{ rotateX: 0, rotateY: 0, scale: 1 }}
        transition={{ duration: 1.1, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
        style={{ transformStyle: "preserve-3d" }}
      >
        <HeroAnalysis />
      </motion.div>
    </div>
  );
}
