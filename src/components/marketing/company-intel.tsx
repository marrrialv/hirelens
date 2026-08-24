"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { useInViewOnce } from "@/components/motion/use-in-view";
import { Check, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The company intelligence surface.
 *
 * Built to read as a research terminal rather than a marketing card: a header
 * bar, a dense left column of observed counts, and a comparison table on the
 * right. Everything carries a denominator, because a claim like "engineers
 * here value ownership" is worthless next to "17 of 29 sampled engineering
 * descriptions mention ownership" — the second one can be checked.
 *
 * Figures are illustrative sample data for this page; the product derives its
 * own from public sources and labels each claim observed or inferred.
 */

const BACKGROUNDS = [
  { label: "Large technology companies", count: 18, of: 43 },
  { label: "Payments or fintech", count: 12, of: 43 },
  { label: "Early-stage startups", count: 9, of: 43 },
];

const SKILLS = [
  { label: "Distributed systems", count: 24 },
  { label: "Python", count: 21 },
  { label: "AWS", count: 19 },
  { label: "Kubernetes", count: 14 },
];

const COMPARISON = [
  { label: "Years of experience", you: "6.8 years", them: "5.1 years", verdict: "ahead" },
  { label: "Payments domain", you: "Evidenced", them: "Common", verdict: "match" },
  { label: "AWS", you: "Claimed only", them: "Evidenced", verdict: "behind" },
  { label: "Kubernetes", you: "Not found", them: "Evidenced", verdict: "behind" },
] as const;

export function CompanyIntel() {
    const reduced = useReducedMotion();
  const [ref, inView] = useInViewOnce<HTMLDivElement>();
  const show = inView || reduced;

  return (
    <div ref={ref} className="glass glass-deep overflow-hidden rounded-2xl">
      {/*
        No fake query line.

        This header used to carry a monospace `› sample public_profiles where
        role ~ "backend engineer" …` row with an `n=43` on the right. It read
        as a query that had executed against a corpus. Nothing of the sort
        exists — the figures below are fixed sample data for this page — so the
        line was borrowing the authority of a system that isn't there, which is
        precisely the claim this product refuses to make everywhere else.
        Monospace earns its place on code, data, and measurements; not as a
        costume for "technical".

        What's left is what's true: whose listing this is, and how many public
        sources the real research step draws on.
      */}
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 bg-raised/50 px-6 py-4">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-lead font-semibold text-ink-strong">
            Stripe
          </span>
          <span className="text-body text-ink-muted">
            Senior Software Engineer, Payments Infrastructure
          </span>
        </div>
        <span className="text-caption text-ink-muted">
          43 public profiles · 9 sources
        </span>
      </div>

      <div className="grid grid-cols-1 divide-y divide-line/60 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:divide-x lg:divide-y-0">
        {/* Observed */}
        <div className="p-6">
          {/* The sample size moved to the header; repeating it here was the
              same number twice on one panel. */}
          <p className="eyebrow mb-4">Observed</p>

          <p className="mb-3 text-caption font-semibold text-ink">Common backgrounds</p>
          <ul className="space-y-3">
            {BACKGROUNDS.map((item, index) => (
              <li key={item.label}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-body text-ink-muted">{item.label}</span>
                  <span className="tabular shrink-0 text-caption text-ink-subtle">
                    {item.count}/{item.of}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink/[0.08]">
                  <motion.div
                    className="h-full rounded-full bg-ink/40"
                    initial={reduced ? false : { width: 0 }}
                    animate={show ? { width: `${(item.count / item.of) * 100}%` } : {}}
                    transition={{
                      duration: 0.7,
                      delay: reduced ? 0 : 0.15 + index * 0.08,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>

          <p className="mb-3 mt-6 text-caption font-semibold text-ink">
            Skills named across current openings
          </p>
          <div className="flex flex-wrap gap-2">
            {SKILLS.map((skill, index) => (
              <motion.span
                key={skill.label}
                className="flex items-center gap-1.5 rounded-full border border-line bg-surface/60 px-3 py-1.5 text-caption text-ink"
                initial={reduced ? false : { opacity: 0, scale: 0.9 }}
                animate={show ? { opacity: 1, scale: 1 } : {}}
                transition={{
                  duration: 0.4,
                  delay: reduced ? 0 : 0.45 + index * 0.06,
                  ease: [0.16, 1, 0.3, 1],
                }}
              >
                {skill.label}
                <span className="tabular text-meta text-ink-subtle">{skill.count}</span>
              </motion.span>
            ))}
          </div>
        </div>

        {/* Comparison */}
        <div className="p-6">
          <p className="eyebrow mb-1">Your profile vs comparable hires</p>
          <p className="mb-5 text-caption text-ink-subtle">
            Job-relevant attributes only
          </p>

          <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-4 pb-2 text-caption text-ink-subtle">
            <span />
            <span className="w-24 text-right">You</span>
            <span className="w-24 text-right">Comparable</span>
          </div>

          <ul className="divide-y divide-line/60">
            {COMPARISON.map((row, index) => (
              <motion.li
                key={row.label}
                className="group -mx-2 grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-4 rounded px-2 py-3.5 transition-colors duration-200 hover:bg-ink/[0.04]"
                initial={reduced ? false : { opacity: 0, y: 8 }}
                animate={show ? { opacity: 1, y: 0 } : {}}
                transition={{
                  duration: 0.45,
                  delay: reduced ? 0 : 0.3 + index * 0.08,
                  ease: [0.16, 1, 0.3, 1],
                }}
              >
                <span className="truncate text-body text-ink">{row.label}</span>
                <span
                  className={cn(
                    "flex w-24 items-center justify-end gap-1.5 text-body font-semibold",
                    row.verdict === "behind" ? "text-caution" : "text-positive",
                  )}
                >
                  {row.verdict === "behind" ? (
                    <Minus className="size-3.5" strokeWidth={3} />
                  ) : (
                    <Check className="size-3.5" strokeWidth={3} />
                  )}
                  {row.you}
                </span>
                <span className="w-24 text-right text-body text-ink-muted">
                  {row.them}
                </span>
              </motion.li>
            ))}
          </ul>

          <p className="mt-5 pt-4 text-caption leading-relaxed text-ink-subtle">
            Counts are drawn from public listings and profiles. Anything the
            evidence only suggests is labelled inferred, never presented as fact
            — and no protected characteristic is inferred or scored.
          </p>
        </div>
      </div>
    </div>
  );
}
