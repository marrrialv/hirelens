"use client";

import { MotionConfig } from "motion/react";

/**
 * Motion settings for every signed-in screen.
 *
 * `reducedMotion="user"`: for a reader who asked for less motion, motion
 * jumps every transform and layout animation to its end and keeps only the
 * fades — fewer and gentler, not none.
 */
export function AppMotion({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
