"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, Check, Lightbulb } from "lucide-react";
import { AnimatedNumber } from "@/components/motion/animated-number";
import type { Journey, Milestone, Mission } from "@/lib/journey";
import { cn } from "@/lib/utils";

/**
 * Your progress, on the dashboard: what you have done, what it has unlocked,
 * and a few ideas for today.
 *
 * Everything shown is computed in src/lib/journey.ts from stored records —
 * see the rules there. The motion is the kind that says something: counters
 * count to the real figure, the track draws through the milestones actually
 * reached, and an idea's check draws only when the record shows it done.
 */

const EASE = [0.22, 1, 0.36, 1] as const;

export function JourneySection({ journey }: { journey: Journey }) {
  return (
    <section
      aria-labelledby="journey-heading"
      className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.42fr)_minmax(0,1fr)]"
    >
      <Progress journey={journey} />
      <Ideas missions={journey.missions} />
    </section>
  );
}

/* ----------------------------------------------------------- Progress --- */

function Progress({ journey }: { journey: Journey }) {
  const { counts, milestones } = journey;
  const figures = [
    { label: "Jobs checked", value: counts.analysed },
    { label: "CVs improved", value: counts.improved },
    { label: "Practice answers", value: counts.answers },
    { label: "Gaps closed", value: counts.gapsClosed },
  ];
  const reached = milestones.filter((m) => m.achieved).length;

  return (
    <div className="app-card p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="journey-heading" className="text-[1.1875rem] font-semibold tracking-[-0.015em] text-ink-strong">
          Your progress
        </h2>
        <p className="text-caption text-ink-subtle">
          {reached} of {milestones.length} milestones reached
        </p>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-4">
        {figures.map((f) => (
          <div key={f.label} className="min-w-0">
            <dt className="truncate text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-ink-subtle">
              {f.label}
            </dt>
            <dd className="mt-1 text-[1.75rem] font-semibold leading-none tracking-[-0.04em] text-ink-strong">
              <AnimatedNumber value={f.value} />
            </dd>
          </div>
        ))}
      </dl>

      <Track milestones={milestones} />

      {journey.insight ? <Insight text={journey.insight} /> : null}
    </div>
  );
}

/**
 * The milestones as stations on a line. Reached stations carry a check, the
 * next one its progress. The line fills only through an unbroken run of
 * reached milestones from the start: they are independent, and a line drawn
 * to a later one would claim the ones before it.
 */
function Track({ milestones }: { milestones: Milestone[] }) {
  const firstUnreached = milestones.findIndex((m) => !m.achieved);
  const run = firstUnreached === -1 ? milestones.length - 1 : firstUnreached - 1;
  const nextIndex = firstUnreached;
  const span = milestones.length - 1;
  const fill = run <= 0 ? 0 : run / span;

  return (
    <div className="mt-7">
      {/* Wide: a line of stations. */}
      <ol className="relative hidden grid-cols-6 sm:grid" aria-label="Milestones">
        <span aria-hidden className="absolute left-[8.33%] right-[8.33%] top-[15px] h-[2px] rounded-full bg-sunken" />
        <span
          aria-hidden
          className="journey-line absolute left-[8.33%] top-[15px] h-[2px] rounded-full bg-accent-fill"
          style={{ width: `calc(${fill} * 83.34%)` }}
        />
        {milestones.map((m, i) => (
          <li key={m.key} className="relative flex flex-col items-center text-center">
            <Station milestone={m} next={i === nextIndex} index={i} />
            <p
              className={cn(
                "mt-2.5 px-1 text-[0.75rem] font-semibold leading-tight",
                m.achieved ? "text-ink-strong" : "text-ink-muted",
              )}
            >
              {m.title}
            </p>
            <p className="mt-1 px-1 text-[0.6875rem] leading-snug text-ink-subtle">
              {m.achieved ? `Reached ${formatDay(m.achievedAt)}` : `${m.progress.done} of ${m.progress.of}`}
            </p>
          </li>
        ))}
      </ol>

      {/* Phone: the same stations as a list. */}
      <ol className="grid gap-3 sm:hidden" aria-label="Milestones">
        {milestones.map((m, i) => (
          <li key={m.key} className="flex items-center gap-3">
            <Station milestone={m} next={i === nextIndex} index={i} />
            <div className="min-w-0">
              <p className={cn("text-caption font-semibold", m.achieved ? "text-ink-strong" : "text-ink-muted")}>
                {m.title}
              </p>
              <p className="text-[0.75rem] text-ink-subtle">
                {m.achieved ? `Reached ${formatDay(m.achievedAt)}` : `${m.description} ${m.progress.done} of ${m.progress.of}.`}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Station({ milestone, next, index }: { milestone: Milestone; next: boolean; index: number }) {
  const { achieved, progress } = milestone;
  const share = progress.of ? progress.done / progress.of : 0;
  return (
    <span
      className="journey-station relative z-[1] grid size-8 shrink-0 place-items-center"
      style={{ "--d": `${200 + index * 60}ms` } as React.CSSProperties}
      title={milestone.description}
    >
      {achieved ? (
        <span className="grid size-8 place-items-center rounded-full bg-accent-fill text-on-accent shadow-[0_4px_10px_-4px_hsl(219_97%_40%/0.55)]">
          <Check className="size-4" strokeWidth={3} aria-hidden />
        </span>
      ) : (
        <span className="relative grid size-8 place-items-center rounded-full bg-surface ring-1 ring-line">
          {next && share > 0 ? (
            <svg viewBox="0 0 32 32" className="absolute inset-0 size-8 -rotate-90" aria-hidden>
              <circle
                cx="16"
                cy="16"
                r="14.5"
                fill="none"
                stroke="hsl(var(--accent))"
                strokeWidth="2"
                strokeLinecap="round"
                pathLength={100}
                strokeDasharray={`${Math.round(share * 100)} 100`}
                className="journey-ring"
              />
            </svg>
          ) : null}
          <span className={cn("size-1.5 rounded-full", next ? "bg-accent-fill" : "bg-line")} />
        </span>
      )}
      <span className="sr-only">
        {milestone.title}: {achieved ? "reached" : `${progress.done} of ${progress.of}`}
      </span>
    </span>
  );
}

function formatDay(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}

/* -------------------------------------------------------------- Ideas --- */

function Ideas({ missions }: { missions: Mission[] }) {
  const done = missions.filter((m) => m.doneToday).length;
  return (
    <div className="app-card p-5 sm:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[1.1875rem] font-semibold tracking-[-0.015em] text-ink-strong">Ideas for today</h2>
        {missions.length ? (
          <p className="shrink-0 text-caption text-ink-subtle">
            {done} of {missions.length} done
          </p>
        ) : null}
      </div>
      <p className="mt-1 text-caption text-ink-muted">Optional. Nothing is lost if you skip a day.</p>
      <ul className="mt-4 space-y-2">
        {missions.map((m, i) => (
          <motion.li
            key={m.key}
            initial={{ opacity: 0, transform: "translateY(6px)" }}
            whileInView={{ opacity: 1, transform: "translateY(0px)" }}
            viewport={{ once: true }}
            transition={{ duration: 0.32, ease: EASE, delay: 0.05 + i * 0.05 }}
          >
            <Link
              href={m.href}
              className="focus-ring group flex items-start gap-3 rounded-xl p-2.5 transition-colors duration-150 [@media(hover:hover)]:hover:bg-ink/[0.035]"
            >
              <span
                className={cn(
                  "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full",
                  m.doneToday ? "bg-[hsl(152_60%_40%)] text-white" : "ring-[1.5px] ring-inset ring-line",
                )}
              >
                {m.doneToday ? (
                  <svg viewBox="0 0 16 16" className="size-3" aria-hidden>
                    <path
                      d="M3.5 8.5l3 3 6-7"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      pathLength={1}
                      className="mission-check"
                    />
                  </svg>
                ) : null}
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className={cn(
                    "block text-body font-semibold leading-snug",
                    m.doneToday ? "text-ink-muted" : "text-ink-strong",
                  )}
                >
                  {m.title}
                  {m.doneToday ? <span className="sr-only"> (done today)</span> : null}
                </span>
                <span className="mt-0.5 block text-caption leading-relaxed text-ink-muted">{m.detail}</span>
              </span>
              <ArrowRight className="mt-1 size-4 shrink-0 text-ink-subtle" aria-hidden />
            </Link>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------ Insight --- */

function Insight({ text }: { text: string }) {
  return (
    <div className="mt-6 flex gap-3 border-t border-line pt-5">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
        <Lightbulb className="size-[18px]" aria-hidden />
      </span>
      <div className="min-w-0">
        <h3 className="text-body font-semibold text-ink-strong">What your checks show</h3>
        <p className="mt-1 text-caption leading-relaxed text-ink-muted">{text}</p>
      </div>
    </div>
  );
}
