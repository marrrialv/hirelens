"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { EASE_OUT } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * Two candidates, one listing, thirty-two points apart — and the same skills.
 *
 * ## The whole point is that the keyword lists are identical
 *
 * A comparison where the stronger candidate simply knows more things proves
 * nothing: of course they score higher, and any keyword matcher would agree.
 * The interesting comparison — the one that explains what this product is for —
 * is two people whose skills sections are word-for-word the same, separated
 * entirely by **where those words appear**.
 *
 * One has Kubernetes inside a dated role with a number attached. The other has
 * Kubernetes in a comma-separated list. A keyword matcher scores those the same.
 * A screener does not, and neither does this.
 *
 * That is why the shared skills row sits above the comparison rather than
 * inside it. The reader has to accept that the inputs are equal before the
 * output means anything.
 *
 * ## The rows are linked across both columns
 *
 * Hovering or focusing a requirement lights it on both sides at once, so the
 * comparison is made for the reader instead of by them. Reading two lists in
 * parallel is work; a single highlighted line across both is a fact.
 *
 * Worked example, labelled as one. Neither candidate is a real person.
 */

export interface Side {
  quote: string | null;
  where: string;
  state: "evidenced" | "claimed" | "missing";
}

export interface Row {
  requirement: string;
  a: Side;
  b: Side;
}

export const SHARED_SKILLS = ["PostgreSQL", "Kubernetes", "Python", "Distributed systems"];

export const ROWS: Row[] = [
  {
    requirement: "Production Kubernetes at scale",
    a: {
      quote: "Migrated 40 services to EKS, cutting deploy time from 22 to 4 minutes",
      where: "Senior Backend Engineer · bullet 2",
      state: "evidenced",
    },
    b: { quote: null, where: "Skills section only", state: "claimed" },
  },
  {
    requirement: "Distributed systems design",
    a: {
      quote: "Designed the duplicate-payment guard for a ledger handling 2.4M events a day",
      where: "Senior Backend Engineer · bullet 1",
      state: "evidenced",
    },
    b: {
      quote: "Worked on backend services in a microservices environment",
      where: "Backend Engineer · bullet 3",
      state: "claimed",
    },
  },
  {
    requirement: "Correctness-critical domain",
    a: {
      quote: "Payments reconciliation — unmatched rate from 3% to 0.4%",
      where: "Senior Backend Engineer · bullet 4",
      state: "evidenced",
    },
    b: { quote: null, where: "Nothing in the CV addresses this", state: "missing" },
  },
];

export const STATE = {
  evidenced: { label: "Proven in a job", dot: "bg-positive-fill", text: "text-positive" },
  claimed: { label: "Claimed, not shown", dot: "bg-caution-fill", text: "text-caution" },
  missing: { label: "Not found", dot: "bg-negative-fill", text: "text-negative" },
} as const;

export function TwoCandidates() {
  const reduced = useReducedMotion();
  const [active, setActive] = React.useState<string | null>(null);

  return (
    <div>
      {/* The premise: the inputs are equal. */}
      <div className="rounded-2xl bg-raised px-5 py-4 sm:px-7 sm:py-5">
        <p className="text-caption text-ink-subtle">
          Both CVs list exactly the same skills
        </p>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {SHARED_SKILLS.map((skill) => (
            <span
              key={skill}
              className="rounded-pill bg-surface px-2.5 py-1 text-caption text-ink"
            >
              {skill}
            </span>
          ))}
        </div>
      </div>

      {/* The two verdicts. */}
      <div className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-line/60">
        <Headline name="Candidate A" score={83} band="Strong" reduced={!!reduced} />
        <Headline name="Candidate B" score={51} band="Below the line" reduced={!!reduced} />
      </div>

      {/* Requirement by requirement, linked across the pair. */}
      <ul className="mt-4 overflow-hidden rounded-2xl bg-surface">
        {ROWS.map((row, index) => {
          const lit = active === row.requirement;
          return (
            <li
              key={row.requirement}
              onMouseEnter={() => setActive(row.requirement)}
              onMouseLeave={() => setActive(null)}
              className={cn(
                index > 0 && "border-t border-line/60",
                "transition-colors duration-[var(--dur-react)] ease-[var(--ease-snap)]",
                lit && "bg-raised/70",
              )}
            >
              <motion.div
                initial={reduced ? false : { y: 8 }}
                whileInView={{ y: 0 }}
                viewport={{ once: true, amount: 0.4 }}
                transition={{
                  duration: reduced ? 0 : 0.3,
                  delay: reduced ? 0 : index * 0.06,
                  ease: EASE_OUT,
                }}
              >
                <p className="px-5 pt-4 text-caption text-ink-subtle sm:px-7">
                  {row.requirement}
                </p>
                <div className="grid grid-cols-1 gap-px sm:grid-cols-2">
                  <Cell side={row.a} />
                  <Cell side={row.b} />
                </div>
              </motion.div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Headline({
  name,
  score,
  band,
  reduced,
}: {
  name: string;
  score: number;
  band: string;
  reduced: boolean;
}) {
  return (
    <div className="bg-surface px-5 py-5 sm:px-7 sm:py-6">
      <p className="text-caption text-ink-subtle">{name}</p>
      <p className="mt-2 flex items-baseline">
        <AnimatedNumber
          value={score}
          duration={reduced ? 0 : 0.9}
          className="tabular display text-h1 leading-none text-ink-strong"
        />
        <span className="tabular ml-1 text-body text-ink-subtle">/100</span>
      </p>
      <p className="mt-1.5 text-caption text-ink-muted">{band}</p>
    </div>
  );
}

function Cell({ side }: { side: Side }) {
  const style = STATE[side.state];
  return (
    <div className="px-5 py-3 sm:px-7 sm:py-3.5">
      {side.quote ? (
        <p className="text-body leading-relaxed text-ink-strong">
          &ldquo;{side.quote}&rdquo;
        </p>
      ) : (
        <p className="text-body leading-relaxed text-ink-muted">{side.where}</p>
      )}
      <p className="mt-1.5 flex items-center gap-2">
        <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", style.dot)} />
        <span className={cn("text-caption", style.text)}>{style.label}</span>
        {side.quote ? (
          <span className="truncate text-caption text-ink-subtle">· {side.where}</span>
        ) : null}
      </p>
    </div>
  );
}
