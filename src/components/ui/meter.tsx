"use client";

import * as React from "react";
import { motion } from "motion/react";
import { useReducedMotion } from "@/components/motion/use-reduced-motion";
import { useInViewOnce } from "@/components/motion/use-in-view";
import { cn } from "@/lib/utils";

/**
 * The one bar.
 *
 * Nine components had rolled their own: three different heights (`h-1.5`,
 * `h-2`, `h-2.5`) and two different track colours (`bg-line`, `bg-sunken`),
 * chosen per-file rather than per-meaning. Side by side on the same screen they
 * read as different instruments measuring different things, which is exactly
 * what a reader infers from an inconsistent encoding.
 *
 * `segments` is what makes this one component instead of two: an evidence bar
 * that shows "proven so far" plus "reachable by rewriting" is the same object
 * as a score bar with one segment, and splitting them produced the divergence
 * in the first place.
 *
 * Accessibility is built in rather than optional — every instance is a real
 * `progressbar` with a value and a text alternative, because these bars carry
 * numbers that appear nowhere else on screen.
 */

export interface MeterSegment {
  /** 0–100, as a share of the whole track. */
  value: number;
  className: string;
  label?: string;
}

export function Meter({
  segments,
  size = "md",
  className,
  label,
  valueText,
  animate = true,
  delay = 0,
}: {
  segments: MeterSegment[];
  size?: "sm" | "md" | "lg";
  className?: string;
  /** Accessible name. Required unless the bar is purely decorative. */
  label?: string;
  /** Human reading of the value, e.g. "74 out of 100". */
  valueText?: string;
  animate?: boolean;
  delay?: number;
}) {
  const reduced = useReducedMotion();
  const [ref, inView] = useInViewOnce<HTMLDivElement>();
  const still = Boolean(reduced) || !animate;

  const total = segments.reduce((sum, segment) => sum + segment.value, 0);

  return (
    <div
      ref={ref}
      className={cn(
        "flex overflow-hidden rounded-full bg-sunken",
        size === "sm" && "h-1.5",
        size === "md" && "h-2",
        size === "lg" && "h-2.5",
        className,
      )}
      role={label ? "progressbar" : undefined}
      aria-label={label}
      aria-valuenow={label ? Math.round(total) : undefined}
      aria-valuemin={label ? 0 : undefined}
      aria-valuemax={label ? 100 : undefined}
      aria-valuetext={valueText}
    >
      {segments.map((segment, index) => (
        <motion.span
          key={index}
          className={cn("h-full first:rounded-l-full last:rounded-r-full", segment.className)}
          initial={still ? false : { width: 0 }}
          animate={inView || still ? { width: `${segment.value}%` } : {}}
          transition={{
            duration: still ? 0 : 0.6,
            delay: still ? 0 : delay + index * 0.12,
            ease: [0.16, 1, 0.3, 1],
          }}
          style={still ? { width: `${segment.value}%` } : undefined}
        />
      ))}
    </div>
  );
}
