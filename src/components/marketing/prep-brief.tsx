"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { useInViewOnce } from "@/components/motion/use-in-view";
import { Clock } from "lucide-react";

/**
 * The five-minute brief.
 *
 * The scenario is deliberate: twenty minutes before an interview, nobody reads
 * a report. So this is shaped as a briefing card — three things to hold in
 * your head, four topics to expect, one question to ask. Dense, ordered, and
 * short enough to finish.
 *
 * The countdown chip is static text, not a live timer. A ticking clock on a
 * marketing page is manufactured urgency, and this product does not do that.
 */

const POINTS = [
  {
    n: "01",
    label: "Your strongest story",
    body: "Settlement reconciliation at Acme — 2.4M transactions a day, unmatched rate from 3% to 0.4%. It answers scale, ownership and outcome in one.",
  },
  {
    n: "02",
    label: "Your biggest weakness here",
    body: "No production Kubernetes. Say it plainly and pivot to the ECS migration you actually ran — pre-empting it costs less than being caught by it.",
  },
  {
    n: "03",
    label: "Why you fit",
    body: "Six of the ten requirements are evidenced in your roles, and you have direct payments domain experience most applicants won't.",
  },
];

const TOPICS = ["System design", "AWS architecture", "Technical tradeoffs", "Why this company"];

export function PrepBrief() {
    const reduced = useReducedMotion();
  const [ref, inView] = useInViewOnce<HTMLDivElement>();
  const show = inView || reduced;

  return (
    <div ref={ref} className="glass glass-deep overflow-hidden rounded-2xl">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-raised/50 px-6 py-4">
        <div>
          <p className="eyebrow text-accent">Your five-minute brief</p>
          <p className="mt-1 text-body text-ink-muted">
            Stripe · Senior Software Engineer, Payments Infrastructure
          </p>
        </div>
        <span className="flex items-center gap-2 rounded-full bg-ink/[0.05] px-3 py-1.5 text-caption text-ink-muted">
          <Clock className="size-3.5" />
          Interview in 20 minutes
        </span>
      </div>

      <div className="grid grid-cols-1 divide-y divide-line/60 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:divide-x lg:divide-y-0">
        <ol className="divide-y divide-line/60">
          {POINTS.map((point, index) => (
            <motion.li
              key={point.n}
              className="flex gap-4 px-6 py-5"
              initial={reduced ? false : { opacity: 0, y: 12 }}
              animate={show ? { opacity: 1, y: 0 } : {}}
              transition={{
                duration: 0.55,
                delay: reduced ? 0 : 0.1 + index * 0.1,
                ease: [0.16, 1, 0.3, 1],
              }}
            >
              <span className="tabular shrink-0 text-caption font-semibold text-accent">
                {point.n}
              </span>
              <div className="min-w-0">
                <p className="text-body font-semibold text-ink-strong">{point.label}</p>
                <p className="mt-1.5 text-body leading-relaxed text-ink-muted">
                  {point.body}
                </p>
              </div>
            </motion.li>
          ))}
        </ol>

        <div className="px-6 py-5">
          <p className="eyebrow mb-3">Expect questions on</p>
          <div className="flex flex-wrap gap-2">
            {TOPICS.map((topic, index) => (
              <motion.span
                key={topic}
                className="rounded-full border border-line bg-surface/60 px-3 py-1.5 text-caption text-ink"
                initial={reduced ? false : { opacity: 0, scale: 0.92 }}
                animate={show ? { opacity: 1, scale: 1 } : {}}
                transition={{
                  duration: 0.4,
                  delay: reduced ? 0 : 0.4 + index * 0.07,
                  ease: [0.16, 1, 0.3, 1],
                }}
              >
                {topic}
              </motion.span>
            ))}
          </div>

          <motion.div
            className="mt-7"
            initial={reduced ? false : { opacity: 0, y: 10 }}
            animate={show ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.55, delay: reduced ? 0 : 0.7 }}
          >
            <p className="eyebrow mb-3">One question to ask them</p>
            <blockquote className="quiet bg-accent/[0.05] text-body leading-relaxed text-ink">
              &ldquo;What changed in your infrastructure priorities over the last
              year?&rdquo;
            </blockquote>
            <p className="mt-2.5 text-caption leading-relaxed text-ink-subtle">
              Grounded in this listing rather than generic — it signals you read
              it properly.
            </p>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
