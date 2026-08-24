"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { useInViewOnce } from "@/components/motion/use-in-view";
import { Building2, Briefcase, FileText } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Three inputs converging into one verdict.
 *
 * The claim being made — that a CV is meaningless without the listing and the
 * company around it — is a spatial idea, so it is made spatially. Three panels
 * start apart and travel inward; the connecting lines draw only once they have
 * arrived; the result resolves last.
 *
 * The whole thing runs once, on entry, and holds its final state. A loop would
 * turn an argument into wallpaper.
 */

const INPUTS = [
  {
    icon: FileText,
    label: "Your CV",
    lines: ["6.8 years", "Python · AWS · Postgres", "4 roles, 11 achievements"],
    from: { x: -70, y: 18 },
  },
  {
    icon: Briefcase,
    label: "The listing",
    lines: ["10 requirements", "6 required · 4 preferred", "5 responsibilities"],
    from: { x: 0, y: 56 },
  },
  {
    icon: Building2,
    label: "The company",
    lines: ["9 public sources", "Hiring signals", "Engineering values"],
    from: { x: 70, y: 18 },
  },
];

export function Convergence() {
  const reduced = useReducedMotion();
  // A low threshold with a negative bottom margin: the section is taller than
  // many viewports, so waiting for 40% of it to be visible can mean waiting
  // forever. Firing as soon as its top edge is comfortably on screen is both
  // more reliable and better timed.
  const [ref, inView] = useInViewOnce<HTMLDivElement>();
  const show = inView || reduced;

  return (
    <div ref={ref} className="relative">
      {/* Staggered vertically, not a row of equals. Three identical boxes on a
          line is a grid; offsetting the middle one makes it a composition, and
          gives the converging lines below something to actually converge from. */}
      <div className="grid gap-6 sm:grid-cols-3 sm:items-start">
        {INPUTS.map((input, index) => {
          const Icon = input.icon;
          return (
            <motion.div
              key={input.label}
              className={cn(
                "glass rounded-2xl p-5",
                index === 1 && "sm:mt-10",
                index === 2 && "sm:mt-4",
              )}
              initial={
                reduced
                  ? false
                  : { opacity: 0, x: input.from.x, y: input.from.y, scale: 0.9 }
              }
              animate={show ? { opacity: 1, x: 0, y: 0, scale: 1 } : {}}
              transition={{
                duration: 0.85,
                delay: reduced ? 0 : index * 0.08,
                ease: [0.16, 1, 0.3, 1],
              }}
            >
              <span className="flex size-9 items-center justify-center rounded-xl bg-ink/[0.06]">
                <Icon className="size-4 text-ink" />
              </span>
              <p className="mt-3.5 text-body font-semibold text-ink-strong">
                {input.label}
              </p>
              <ul className="mt-2 space-y-1">
                {input.lines.map((line, lineIndex) => (
                  <motion.li
                    key={line}
                    className="text-caption leading-relaxed text-ink-muted"
                    initial={reduced ? false : { opacity: 0 }}
                    animate={show ? { opacity: 1 } : {}}
                    transition={{
                      duration: 0.4,
                      delay: reduced ? 0 : 0.7 + index * 0.08 + lineIndex * 0.07,
                    }}
                  >
                    {line}
                  </motion.li>
                ))}
              </ul>
            </motion.div>
          );
        })}
      </div>

      {/* Connectors: drawn after the panels land, so the joining reads as
          consequence rather than decoration. */}
      <svg
        aria-hidden
        viewBox="0 0 600 90"
        preserveAspectRatio="none"
        className="mt-1 h-[70px] w-full"
      >
        {[100, 300, 500].map((x, index) => (
          <motion.path
            key={x}
            d={`M${x} 0 C ${x} 45, 300 40, 300 84`}
            fill="none"
            stroke="hsl(var(--accent) / 0.45)"
            strokeWidth="1.5"
            strokeLinecap="round"
            initial={reduced ? false : { pathLength: 0, opacity: 0 }}
            animate={show ? { pathLength: 1, opacity: 1 } : {}}
            transition={{
              duration: 0.7,
              delay: reduced ? 0 : 1 + index * 0.1,
              ease: [0.16, 1, 0.3, 1],
            }}
          />
        ))}
      </svg>

      <motion.div
        className="glass glass-deep mx-auto flex max-w-md flex-wrap items-center justify-between gap-4 rounded-2xl px-6 py-5"
        initial={reduced ? false : { opacity: 0, y: 16, scale: 0.94 }}
        animate={show ? { opacity: 1, y: 0, scale: 1 } : {}}
        transition={{
          duration: 0.7,
          delay: reduced ? 0 : 1.5,
          ease: [0.16, 1, 0.3, 1],
        }}
      >
        <div>
          <p className="eyebrow text-accent">Application intelligence</p>
          <p className="mt-1 text-body text-ink-muted">
            Scored against this listing
          </p>
        </div>
        <p className="flex items-baseline gap-1">
          <span className="tabular display-lg text-display text-ink-strong">78</span>
          <span className="tabular text-body text-ink-subtle">/100</span>
        </p>
      </motion.div>
    </div>
  );
}
