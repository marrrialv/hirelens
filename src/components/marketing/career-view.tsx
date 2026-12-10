"use client";

import * as React from "react";
import { motion } from "motion/react";
import { Building2, Dna, FlaskConical } from "lucide-react";
import type { CareerDemo } from "@/lib/demo/landing";
import { EASE, SectionHead, usePlayback } from "./showcase";
import { cn } from "@/lib/utils";

/**
 * What several jobs add up to: Career DNA, and the gap simulator.
 *
 * The sections above read one job. This one shows what stays after it: on the
 * left, what the sample person's roles prove, quoted from their CV; on the
 * right, their two sample jobs scored again as if one gap were closed. Pick a
 * gap and both scores answer. Every figure is the engine's own re-score
 * (src/lib/demo/landing.ts, `careerDemo`), not an estimate.
 *
 * One movement, and it is the point of the panel: the part of the bar a closed
 * gap adds grows on from the score the CV has today.
 */
export function CareerView({ demo }: { demo: CareerDemo }) {
  const [selected, setSelected] = React.useState(0);
  // One step: the scores as they are, then with the gap closed.
  const { ref, step, animating } = usePlayback(1, 0, 700);
  const closed = step >= 1;
  const gap = demo.gaps[selected];

  if (!gap) return null;

  return (
    <section id="career" className="relative scroll-mt-20 py-14 sm:py-24">
      <div className="container">
        <SectionHead
          eyebrow="Career DNA"
          title={
            <>
              Every job you check <span className="text-ink-subtle">teaches you something.</span>
            </>
          }
          sub="HireLens keeps what your career proves, and works out which gap is worth closing first."
        />

        <div className="mx-auto mt-8 grid max-w-5xl grid-cols-[minmax(0,1fr)] gap-4 sm:mt-12 lg:grid-cols-2">
          {/* What the roles prove. */}
          <div className="glass glass-deep rounded-2xl p-5 sm:p-7">
            <p className="flex items-center gap-1.5 text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-accent">
              <Dna className="size-3.5" aria-hidden />
              What your roles prove
            </p>
            <p className="mt-2 text-caption text-ink-muted">
              The sample CV: {demo.years} years, {demo.roles} roles,{" "}
              <span className="font-semibold text-ink-strong">{demo.provenCount} things proven</span>. Here are {demo.proven.length}.
            </p>
            <ul className="mt-3 divide-y divide-line">
              {demo.proven.map((item) => (
                <li key={item.label} className="py-3.5 last:pb-0">
                  <div className="flex items-center gap-2">
                    <p className="text-body font-semibold text-ink-strong">{item.label}</p>
                    {item.current ? (
                      <span className="rounded-md bg-positive-soft px-1.5 py-0.5 text-[0.6875rem] font-semibold text-positive">
                        Now
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-caption leading-relaxed text-ink-muted">“{item.quote}”</p>
                  <p className="mt-0.5 text-[0.75rem] text-ink-subtle">{item.where}</p>
                </li>
              ))}
            </ul>
          </div>

          {/* What closing a gap would change. */}
          <div ref={ref} className="glass glass-deep flex flex-col rounded-2xl p-5 sm:p-7">
            <p className="flex items-center gap-1.5 text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-accent">
              <FlaskConical className="size-3.5" aria-hidden />
              What closing a gap would change
            </p>
            <p className="mt-2 text-caption text-ink-muted">Pick a gap. Both jobs are scored again as if the CV showed it.</p>

            <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Gaps">
              {demo.gaps.map((item, i) => (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={i === selected}
                  onClick={() => setSelected(i)}
                  className={cn(
                    "focus-ring min-h-10 rounded-pill px-4 text-caption font-semibold transition-colors duration-150",
                    i === selected ? "bg-accent-fill text-on-accent" : "bg-surface text-ink ring-1 ring-ink/[0.1] hover:bg-raised",
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <ul className="mt-6 space-y-5">
              {demo.jobs.map((job) => {
                const after = gap.after[job.id];
                const asks = after !== undefined;
                const gain = asks ? after - job.score : 0;
                return (
                  <li key={job.id}>
                    <div className="flex items-baseline justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-body font-semibold text-ink-strong">{job.company}</p>
                        <p className="truncate text-[0.75rem] text-ink-subtle">{job.title}</p>
                      </div>
                      <p className="shrink-0 text-right tabular-nums">
                        {asks && closed ? (
                          <>
                            <span className="text-caption text-ink-subtle">{job.score}% → </span>
                            <span className="text-h3 font-semibold text-ink-strong">{after}%</span>
                          </>
                        ) : (
                          <span className="text-h3 font-semibold text-ink-strong">{job.score}%</span>
                        )}
                      </p>
                    </div>
                    <div aria-hidden className="relative mt-2 h-2.5 overflow-hidden rounded-full bg-ink/[0.06]">
                      <span className="absolute inset-y-0 left-0 bg-accent-fill" style={{ width: `${job.score}%` }} />
                      {asks ? (
                        <motion.span
                          key={gap.key}
                          className="absolute inset-y-0 origin-left bg-[hsl(152_62%_42%)]"
                          style={{ left: `${job.score}%`, width: `${gain}%` }}
                          initial={animating ? { transform: "scaleX(0)" } : false}
                          animate={{ transform: closed ? "scaleX(1)" : "scaleX(0)" }}
                          transition={animating ? { duration: 0.45, ease: EASE } : { duration: 0 }}
                        />
                      ) : null}
                    </div>
                    <p className="mt-1.5 text-[0.75rem] text-ink-muted">
                      {asks ? (
                        <>
                          <span className="font-semibold text-positive">+{gain} {gain === 1 ? "point" : "points"}</span> with this gap closed
                        </>
                      ) : (
                        "This job does not ask for it."
                      )}
                    </p>
                  </li>
                );
              })}
            </ul>

            {/* Two lines on a laptop, three on a phone, so switching never moves the page. */}
            <p className="mt-6 min-h-[calc(4.875em+1.5rem)] rounded-xl bg-accent-soft px-4 py-3 text-caption leading-relaxed text-ink sm:min-h-0">
              {gap.kind === "listed" ? (
                <>
                  <span className="font-semibold text-ink-strong">On the CV, not shown.</span> A line in the role where you did it turns it into proof.
                </>
              ) : (
                <>
                  <span className="font-semibold text-ink-strong">Not on the CV.</span> If you have done it, add the line. If not, this is a gap worth building toward.
                </>
              )}
            </p>

            {demo.together ? (
              <p className="mt-auto pt-5 text-caption leading-relaxed text-ink-muted">
                Close {listOf(demo.together.labels)} together, and the average of both jobs goes from{" "}
                <span className="font-semibold text-ink-strong">{demo.together.before}%</span> to{" "}
                <span className="font-semibold text-ink-strong">{demo.together.after}%</span>.
              </p>
            ) : null}
          </div>
        </div>

        {/* Job Matches: a job that waits already has its score. */}
        <div className="glass glass-deep mx-auto mt-4 flex max-w-5xl items-start gap-4 rounded-2xl p-5 sm:items-center sm:px-7">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
            <Building2 className="size-5" aria-hidden />
          </span>
          <p className="text-caption leading-relaxed text-ink-muted sm:text-body">
            <span className="font-semibold text-ink-strong">New jobs arrive with their score.</span> Watch a company whose job board we can read. Its new
            roles wait in Job Matches, scored against your CV, before you use an X-Ray on one.
          </p>
        </div>
      </div>
    </section>
  );
}

function listOf(items: string[]): string {
  const lower = items.map((item) => item.charAt(0).toLowerCase() + item.slice(1));
  if (lower.length < 2) return lower[0] ?? "";
  return `${lower.slice(0, -1).join(", ")} and ${lower[lower.length - 1]}`;
}
