"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { useInViewOnce } from "@/components/motion/use-in-view";
import { SAMPLE_POSITIONING } from "@/lib/demo/sample";
import type { CohortPoint } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * Candidate positioning, as a plotted field.
 *
 * The cohort comes from the same `modelCohort` the product runs, so this is
 * the real distribution rather than decorative scatter — if the model changes,
 * this chart changes with it and cannot drift into a prettier lie.
 *
 * Points animate into position from the centre of mass on entry, which reads
 * as a distribution resolving rather than dots appearing. Hover is a real
 * affordance: each point carries its own profile, and the candidate's own
 * marker is the only one that keeps a ring.
 */

const PAD = 9;

function project(value: number) {
  return PAD + (value / 100) * (100 - PAD * 2);
}

interface Hovered {
  x: number;
  y: number;
  isYou: boolean;
  point: CohortPoint | null;
}

export function PositioningPlot() {
    const reduced = useReducedMotion();
  const [ref, inView] = useInViewOnce<HTMLDivElement>();
  const show = inView || reduced;
  const [hovered, setHovered] = React.useState<Hovered | null>(null);

  const { you, cohort, threshold, percentile } = SAMPLE_POSITIONING;

  return (
    <div ref={ref} className="relative">
      <div className="under-glow" aria-hidden />
      <div className="glass glass-deep rounded-2xl p-5 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4 pb-4">
        <div>
          <p className="eyebrow">Modelled candidate field</p>
          <p className="mt-1.5 text-body text-ink-muted">
            Senior Software Engineer, Payments Infrastructure
          </p>
        </div>
        <div className="flex items-center gap-4 text-caption text-ink-muted">
          <Legend className="bg-accent" label="You" ring />
          <Legend
            className="border border-[hsl(233_28%_60%/0.5)] bg-[hsl(233_30%_58%/0.28)]"
            label="Modelled profiles"
          />
        </div>
      </div>

      <div className="relative mt-6 aspect-[16/11] w-full">
        <svg viewBox="0 0 100 100" className="size-full overflow-visible">
          <defs>
            <radialGradient id="zone-glow" cx="50%" cy="50%">
              <stop offset="0%" stopColor="hsl(var(--positive))" stopOpacity="0.14" />
              <stop offset="100%" stopColor="hsl(var(--positive))" stopOpacity="0.02" />
            </radialGradient>
            <linearGradient id="sweep" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="hsl(var(--accent))" stopOpacity="0" />
              <stop offset="100%" stopColor="hsl(var(--accent))" stopOpacity="0.55" />
            </linearGradient>
          </defs>

          {/* Grid. Minor ticks are lighter than major, so the plot reads as an
              instrument rather than as graph paper. */}
          {[0, 12.5, 25, 37.5, 50, 62.5, 75, 87.5, 100].map((tick) => {
            const major = tick % 25 === 0;
            return (
              <g key={tick} stroke="hsl(var(--ink) / 0.06)" strokeWidth={major ? 0.3 : 0.18}>
                <line
                  x1={project(tick)}
                  y1={PAD}
                  x2={project(tick)}
                  y2={100 - PAD}
                  opacity={major ? 1 : 0.55}
                />
                <line
                  x1={PAD}
                  y1={project(tick)}
                  x2={100 - PAD}
                  y2={project(tick)}
                  opacity={major ? 1 : 0.55}
                />
              </g>
            );
          })}

          {/* A single sweep across the field on entry — a radar acquiring the
              distribution. Runs once, then never again. */}
          {!reduced ? (
            <motion.rect
              x={PAD}
              y={PAD}
              width={0}
              height={100 - PAD * 2}
              fill="url(#sweep)"
              initial={{ width: 0, opacity: 0.9 }}
              animate={show ? { width: 100 - PAD * 2, opacity: 0 } : {}}
              transition={{ duration: 1.5, delay: 0.2, ease: "linear" }}
            />
          ) : null}

          {/* The modelled interview zone */}
          <motion.rect
            x={project(threshold.x)}
            y={PAD}
            width={100 - PAD - project(threshold.x)}
            height={project(threshold.y) - PAD}
            fill="url(#zone-glow)"
            stroke="hsl(var(--positive) / 0.3)"
            strokeWidth="0.3"
            strokeDasharray="1.5 1.5"
            rx="1.5"
            initial={reduced ? false : { opacity: 0 }}
            animate={show ? { opacity: 1 } : {}}
            transition={{ duration: 0.7, delay: 0.15 }}
          />

          {/*
            Cohort.

            Cool blue-slate rather than ink, and hollow for the weaker tiers.
            Forty-six filled near-black discs read as a swarm of holes punched
            in the page; open rings recede, so the candidate's own point stays
            the only solid mark on the chart and the eye goes there first.
            Colour and fill carry the tier, which also means the distinction
            survives being printed or seen by someone who can't separate the
            hues.
          */}
          {cohort.map((point, index) => {
            const cx = project(point.x);
            const cy = project(100 - point.y);
            const stronger = point.tier === "stronger";
            const comparable = point.tier === "comparable";
            return (
              <motion.circle
                key={index}
                cx={cx}
                cy={cy}
                r={stronger ? 1.5 : 1.35}
                fill={
                  stronger
                    ? "hsl(233 30% 58% / 0.5)"
                    : comparable
                      ? "hsl(233 28% 62% / 0.22)"
                      : "transparent"
                }
                stroke={
                  stronger ? "none" : comparable ? "hsl(233 28% 60% / 0.4)" : "hsl(233 22% 66% / 0.42)"
                }
                strokeWidth={0.55}
                className="cursor-pointer transition-[r] duration-200"
                initial={
                  reduced ? false : { opacity: 0, cx: project(52), cy: project(48) }
                }
                animate={show ? { opacity: 1, cx, cy } : {}}
                transition={{
                  duration: 0.9,
                  delay: reduced ? 0 : 0.25 + (index % 12) * 0.03,
                  ease: [0.16, 1, 0.3, 1],
                }}
                onMouseEnter={() =>
                  setHovered({ x: point.x, y: point.y, isYou: false, point })
                }
                onMouseLeave={() => setHovered(null)}
              />
            );
          })}

          {/* Drop lines from the candidate to both axes — the detail that
              makes a scatter point readable as a pair of coordinates. */}
          <motion.g
            initial={reduced ? false : { opacity: 0 }}
            animate={show ? { opacity: 1 } : {}}
            transition={{ duration: 0.5, delay: reduced ? 0 : 1.35 }}
            stroke="hsl(var(--accent) / 0.35)"
            strokeWidth="0.3"
            strokeDasharray="1 1.2"
          >
            <line
              x1={project(you.x)}
              y1={project(100 - you.y)}
              x2={project(you.x)}
              y2={100 - PAD}
            />
            <line
              x1={PAD}
              y1={project(100 - you.y)}
              x2={project(you.x)}
              y2={project(100 - you.y)}
            />
          </motion.g>

          {/* You */}
          <motion.g
            initial={reduced ? false : { opacity: 0, scale: 0 }}
            animate={show ? { opacity: 1, scale: 1 } : {}}
            transition={{
              duration: 0.7,
              delay: reduced ? 0 : 1.05,
              ease: [0.16, 1, 0.3, 1],
            }}
            style={{ transformOrigin: `${project(you.x)}px ${project(100 - you.y)}px` }}
          >
            {/*
              Three layers, all violet, none of them a hard ring: a soft bloom,
              a single expanding pulse, and a solid core with a thin white
              separator so it stays legible where the cohort is dense.
            */}
            <circle
              cx={project(you.x)}
              cy={project(100 - you.y)}
              r={7}
              fill="hsl(var(--accent) / 0.1)"
            />
            {!reduced ? (
              <motion.circle
                cx={project(you.x)}
                cy={project(100 - you.y)}
                /*
                 * `initial` is what fixes this, not the plain attributes.
                 *
                 * Motion owns every prop named in `animate` and renders it from
                 * its own state, so a static `r={2.6}` is ignored. With no
                 * `initial` and keyframes that only resolve on the first
                 * animation frame, that state starts empty and the circle
                 * renders `r="undefined" opacity="undefined"` — invalid SVG and
                 * a console error on every page load. The attributes below are
                 * kept as the server-rendered fallback.
                 */
                r={2.6}
                opacity={0.55}
                fill="none"
                stroke="hsl(var(--accent) / 0.5)"
                strokeWidth={0.5}
                /*
                 * Twice, then still.
                 *
                 * This repeated forever. Its job is to answer "which of these
                 * dots is me", and it answers that in the first second — after
                 * which it is a beacon blinking on a chart the reader is trying
                 * to read. The point is already marked permanently by the filled
                 * halo behind it and by its colour; the ping only has to draw
                 * the eye there once.
                 */
                initial={{ r: 2.6, opacity: 0.55 }}
                animate={{ r: [2.6, 7.5], opacity: [0.55, 0] }}
                transition={{
                  duration: 3.2,
                  repeat: 1,
                  ease: [0.16, 1, 0.3, 1],
                }}
              />
            ) : null}
            <circle
              cx={project(you.x)}
              cy={project(100 - you.y)}
              r={2.6}
              className="cursor-pointer"
              fill="hsl(var(--accent))"
              stroke="hsl(var(--surface))"
              strokeWidth="0.9"
              onMouseEnter={() =>
                setHovered({ x: you.x, y: you.y, isYou: true, point: null })
              }
              onMouseLeave={() => setHovered(null)}
            />
          </motion.g>
        </svg>

        {/* "YOU" label, positioned in CSS space so it never inherits the SVG's
            non-uniform scale and skews. */}
        <motion.div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-full"
          style={{ left: `${project(you.x)}%`, top: `${project(100 - you.y) - 5}%` }}
          initial={reduced ? false : { opacity: 0, y: 6 }}
          animate={show ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.5, delay: reduced ? 0 : 1.3 }}
        >
          <span className="rounded-pill bg-accent-fill px-2.5 py-1 text-meta font-semibold uppercase tracking-[0.06em] text-on-accent">
            You · {percentile}th
          </span>
        </motion.div>

        {/* Zone label */}
        <motion.p
          className="pointer-events-none absolute right-[10%] top-[11%] text-meta font-semibold text-positive"
          initial={reduced ? false : { opacity: 0 }}
          animate={show ? { opacity: 1 } : {}}
          transition={{ duration: 0.5, delay: reduced ? 0 : 0.5 }}
        >
          Estimated interview zone
        </motion.p>

        {/* Tooltip */}
        {hovered ? (
          <div
            className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[125%]"
            style={{
              left: `${project(hovered.x)}%`,
              top: `${project(100 - hovered.y)}%`,
            }}
          >
            <div className="glass w-[190px] rounded-xl p-3">
              {hovered.isYou ? (
                <>
                  <p className="eyebrow mb-1.5 text-accent">You</p>
                  <p className="tabular text-h3 font-semibold text-ink-strong">
                    {you.x}
                    <span className="text-caption font-normal text-ink-subtle">/100</span>
                  </p>
                  <p className="mt-1 text-caption text-ink-muted">
                    {percentile}th percentile · Strong candidate
                  </p>
                </>
              ) : (
                <>
                  <p className="eyebrow mb-1.5">Modelled profile</p>
                  <p className="tabular text-h3 font-semibold text-ink-strong">
                    {hovered.x}
                    <span className="text-caption font-normal text-ink-subtle">/100</span>
                  </p>
                  <p className="mt-1 text-caption leading-relaxed text-ink-muted">
                    {hovered.y > you.y ? "Higher role fit" : "Lower role fit"} ·{" "}
                    {hovered.x > you.x ? "stronger evidence" : "weaker evidence"}
                  </p>
                </>
              )}
            </div>
          </div>
        ) : null}
      </div>

      {/* Axes */}
      <div className="mt-4 flex items-center justify-between text-caption text-ink-subtle">
        <span className="eyebrow">Application strength →</span>
        <span className="eyebrow">↑ Role fit</span>
      </div>

        <p className="mt-4 pt-4 text-caption leading-relaxed text-ink-subtle">
          Profiles are modelled from this listing&rsquo;s own requirements. They
          are not real applicants — no product has access to a company&rsquo;s
          applicant pool.
        </p>
      </div>
    </div>
  );
}

function Legend({
  className,
  label,
  ring,
}: {
  className: string;
  label: string;
  ring?: boolean;
}) {
  return (
    <span className="flex items-center gap-1.5">
      <span
        className={cn(
          "size-2.5 rounded-full",
          className,
          ring && "ring-4 ring-accent/16",
        )}
      />
      {label}
    </span>
  );
}
