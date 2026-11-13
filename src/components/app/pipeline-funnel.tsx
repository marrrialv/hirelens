"use client";

import * as React from "react";
import { motion } from "motion/react";
import { useReducedMotion } from "@/components/motion/use-reduced-motion";
import { useInViewOnce } from "@/components/motion/use-in-view";
import type { Application, Stage } from "@/lib/types";

/**
 * Where applications actually stop.
 *
 * Counted cumulatively — an application currently at "offer" also passed
 * through "applied" and "interview" — because the useful question is not how
 * many are sitting in each column today but how far they get. The
 * stage-to-stage conversion underneath is where the answer is: a candidate
 * converting 12% of applications into interviews has an application problem,
 * and one converting 60% into interviews but 5% into offers has an interview
 * problem. Those need completely different weeks.
 */

const FUNNEL: { stage: Stage; label: string; reachedBy: Stage[] }[] = [
  {
    stage: "applied",
    label: "Applied",
    reachedBy: ["applied", "assessment", "interview", "final", "offer", "rejected"],
  },
  {
    stage: "assessment",
    label: "Assessment",
    reachedBy: ["assessment", "interview", "final", "offer"],
  },
  { stage: "interview", label: "Interview", reachedBy: ["interview", "final", "offer"] },
  { stage: "final", label: "Final round", reachedBy: ["final", "offer"] },
  { stage: "offer", label: "Offer", reachedBy: ["offer"] },
];

export function PipelineFunnel({ applications }: { applications: Application[] }) {
    const reduced = useReducedMotion();
  const [ref, inView] = useInViewOnce<HTMLDivElement>();

  const steps = React.useMemo(
    () =>
      FUNNEL
        // A stage nobody has ever occupied is not a step they passed through.
        // Not every process has a take-home; showing "Assessment: 4" when no
        // application was ever at that stage invents a step that didn't happen.
        .filter(
          (step) =>
            step.stage === "applied" ||
            applications.some(
              (application) =>
                application.stage === step.stage ||
                application.timeline.some((entry) =>
                  entry.label.toLowerCase().includes(step.label.toLowerCase()),
                ),
            ),
        )
        .map((step) => ({
          ...step,
          count: applications.filter((application) =>
            step.reachedBy.includes(application.stage),
          ).length,
        }))
        .filter((step, index) => index === 0 || step.count > 0),
    [applications],
  );

  const top = steps[0]?.count ?? 0;
  if (!top) return null;

  return (
    <div ref={ref} className="space-y-3">
      {steps.map((step, index) => {
        const previous = index > 0 ? steps[index - 1].count : null;
        /*
         * A percentage only where one is meaningful.
         *
         * "50% of previous" from two applications is one application, and the
         * next one moves it to 33% or 67%. At these sample sizes the percentage
         * is noise wearing the costume of a rate, so below ten it shows the
         * fraction instead — which is the same information without the implied
         * stability.
         */
        const conversion =
          previous && previous >= 10 ? `${Math.round((step.count / previous) * 100)}% of previous` : null;
        const fraction =
          previous && previous > 0 && previous < 10 ? `${step.count} of ${previous}` : null;

        return (
          <div key={step.stage}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-body text-ink">{step.label}</span>
              <span className="flex items-baseline gap-2">
                {conversion ?? fraction ? (
                  <span className="tabular text-caption text-ink-subtle">
                    {conversion ?? fraction}
                  </span>
                ) : null}
                <span className="tabular text-body font-semibold text-ink-strong">
                  {step.count}
                </span>
              </span>
            </div>
            <div className="mt-1.5 h-7 overflow-hidden rounded bg-sunken">
              <motion.div
                className="h-full rounded bg-ink-strong/85"
                initial={reduced ? false : { width: 0 }}
                animate={inView ? { width: `${(step.count / top) * 100}%` } : {}}
                transition={{
                  duration: 0.55,
                  delay: reduced ? 0 : index * 0.08,
                  ease: [0.22, 1, 0.36, 1],
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
