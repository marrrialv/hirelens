"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { useInViewOnce } from "@/components/motion/use-in-view";
import { CornerDownRight, Quote } from "lucide-react";

/**
 * A likely interview question, arriving the way it would in the room.
 *
 * The question types in character by character on entry — the one place on
 * this page where a literal effect earns its keep, because the thing being
 * demonstrated is a live interview. Everything supporting it (relevance, the
 * reason, the follow-ups) resolves after the question has finished, so the
 * sequence mirrors the experience: the question lands first, and the thinking
 * happens afterwards.
 */

const QUESTION =
  "Your CV says you reduced API latency by 38%. Walk me through exactly what changed.";

const FOLLOW_UPS = [
  "How did you measure the 38%?",
  "What alternatives did you consider and reject?",
  "What was the biggest tradeoff you accepted?",
  "What happened to it after deployment?",
];

export function InterviewIntel() {
    const reduced = useReducedMotion();
  const [ref, inView] = useInViewOnce<HTMLDivElement>();
  const [typed, setTyped] = React.useState(reduced ? QUESTION.length : 0);

  React.useEffect(() => {
    if (!inView || reduced) return;
    let index = 0;
    const timer = setInterval(() => {
      index += 2;
      setTyped(index);
      if (index >= QUESTION.length) clearInterval(timer);
    }, 22);
    return () => clearInterval(timer);
  }, [inView, reduced]);

  const done = typed >= QUESTION.length;
  const show = inView || reduced;

  return (
    <div ref={ref} className="glass glass-deep overflow-hidden rounded-2xl">
      {/* Session chrome: this is a room you are in, not a card you are reading. */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-raised/50 px-6 py-3.5">
        <span className="flex items-center gap-2.5 text-caption text-ink-muted">
          <span className="relative flex size-1.5">
            {!reduced ? (
              <span className="absolute inline-flex size-full animate-pulse-ring rounded-full bg-negative" />
            ) : null}
            <span className="relative inline-flex size-1.5 rounded-full bg-negative" />
          </span>
          Simulated screen · question 1 of 8
        </span>
        <motion.span
          className="tabular rounded-full bg-accent/12 px-3 py-1 text-caption font-semibold text-accent"
          initial={reduced ? false : { opacity: 0, scale: 0.9 }}
          animate={done ? { opacity: 1, scale: 1 } : {}}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        >
          91% relevance
        </motion.span>
      </div>

      <div className="p-6 sm:p-8">
        {/* The question, attributed. An avatar and a role turn a pull-quote
            into a person asking you something. */}
        <div className="flex gap-4">
          <span className="mt-1 flex size-9 shrink-0 items-center justify-center rounded-full bg-ink/[0.07] text-meta font-semibold text-ink-muted">
            <Quote className="size-3.5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="eyebrow mb-2">Interviewer</p>
            <p className="min-h-[3.2em] text-h3 text-ink-strong sm:text-h2">
              &ldquo;{QUESTION.slice(0, typed)}
              {!done ? (
                <span className="ml-0.5 inline-block h-[1em] w-[2px] translate-y-[0.12em] animate-pulse bg-accent" />
              ) : (
                "”"
              )}
            </p>
          </div>
        </div>

      <motion.div
        className="mt-7 grid gap-6 pt-6 sm:grid-cols-2"
        initial={reduced ? false : { opacity: 0, y: 10 }}
        animate={done ? { opacity: 1, y: 0 } : {}}
        transition={{ duration: 0.55, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
      >
        <div>
          <p className="eyebrow mb-2">Why you&rsquo;ll be asked this</p>
          <p className="text-body leading-relaxed text-ink-muted">
            The listing names backend performance twice, and your CV carries a
            quantified latency claim. A specific number on a CV is an invitation
            — expect it to be tested.
          </p>

          <p className="eyebrow mb-2 mt-5">Prepare with</p>
          <p className="text-body leading-relaxed text-ink">
            Senior Backend Engineer at Acme — the settlement reconciliation
            rewrite.
          </p>
        </div>

        <div>
          <p className="eyebrow mb-2.5">Likely follow-ups</p>
          <ul className="space-y-2.5">
            {FOLLOW_UPS.map((followUp, index) => (
              <motion.li
                key={followUp}
                className="flex gap-2.5 text-body leading-relaxed text-ink-muted"
                initial={reduced ? false : { opacity: 0, x: -6 }}
                animate={done && show ? { opacity: 1, x: 0 } : {}}
                transition={{
                  duration: 0.4,
                  delay: reduced ? 0 : 0.35 + index * 0.09,
                  ease: [0.16, 1, 0.3, 1],
                }}
              >
                <CornerDownRight className="mt-1 size-3.5 shrink-0 text-ink-subtle" />
                {followUp}
              </motion.li>
            ))}
          </ul>
        </div>
      </motion.div>

      <motion.div
        // Same left-rule aside the product itself now renders for this exact
        // content (`question-browser`). A mockup that styles the interface
        // differently from the interface is an advertisement for a screen that
        // does not exist.
        className="quiet mt-6 bg-caution/[0.07]"
        initial={reduced ? false : { opacity: 0, y: 8 }}
        animate={done ? { opacity: 1, y: 0 } : {}}
        transition={{ duration: 0.5, delay: 0.6, ease: [0.16, 1, 0.3, 1] }}
      >
        <p className="eyebrow mb-1.5 text-caution">Weakness to watch</p>
        <p className="text-body leading-relaxed text-ink">
          Your CV states the improvement but never the traffic it was serving. If
          the number sounds impressive without a denominator, the follow-up will
          go there first.
        </p>
        </motion.div>
      </div>
    </div>
  );
}
