"use client";

import { motion } from "motion/react";
import { useReducedMotion } from "@/components/motion/use-reduced-motion";
import { cn } from "@/lib/utils";
import { AnimatedNumber } from "@/components/motion/animated-number";

/** A score as a ring that draws itself to its value, with the number inside. */
export function MatchRing({
  score,
  size = 56,
  stroke = 6,
  className,
  label,
}: {
  score: number;
  size?: number;
  stroke?: number;
  className?: string;
  label?: string;
}) {
  const reduced = useReducedMotion();
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const tone =
    clamped >= 70 ? "hsl(160 72% 38%)" : clamped >= 50 ? "hsl(36 95% 48%)" : "hsl(4 78% 54%)";
  const r = 50 - stroke;
  return (
    <span
      role="img"
      aria-label={label ?? `${clamped} out of 100`}
      className={cn("relative grid shrink-0 place-items-center", className)}
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="50" cy="50" r={r} fill="none" stroke="hsl(var(--sunken))" strokeWidth={stroke * 1.6} />
        <motion.circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke={tone}
          strokeWidth={stroke * 1.6}
          strokeLinecap="round"
          initial={reduced ? false : { pathLength: 0 }}
          whileInView={{ pathLength: clamped / 100 }}
          viewport={{ once: true }}
          transition={{ duration: 1, ease: [0.23, 1, 0.32, 1] }}
        />
      </svg>
      {/* The number counts up as the ring draws, so the two arrive together. */}
      <span
        className="tabular font-bold tracking-[-0.02em] text-ink-strong"
        style={{ fontSize: Math.round(size * 0.27) }}
      >
        <AnimatedNumber value={clamped} duration={1} />%
      </span>
    </span>
  );
}
