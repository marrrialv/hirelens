"use client";

import * as React from "react";
import type { Positioning } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * "Where you stand" — the product's visual signature.
 *
 * A distribution plot of modelled candidate profiles with the candidate's own
 * position marked. Deliberately restrained: thin rules, muted points, one
 * accent mark. It should read as a chart in an analytics product, not a
 * leaderboard.
 *
 * Honesty note enforced in the UI: these are *modelled* profiles derived from
 * the listing's requirements, not real applicants. We have no access to any
 * company's applicant pool and the caption says so plainly.
 */

const PADDING = { top: 20, right: 20, bottom: 44, left: 52 };
const WIDTH = 640;
const HEIGHT = 420;
const PLOT_W = WIDTH - PADDING.left - PADDING.right;
const PLOT_H = HEIGHT - PADDING.top - PADDING.bottom;

const TIER_STYLE = {
  stronger: { fill: "hsl(var(--positive))", opacity: 0.5, r: 3.5 },
  comparable: { fill: "hsl(var(--ink-subtle))", opacity: 0.42, r: 3.5 },
  weaker: { fill: "hsl(var(--negative))", opacity: 0.32, r: 3.5 },
} as const;

export function PositioningChart({
  positioning,
  className,
}: {
  positioning: Positioning;
  className?: string;
}) {
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);

  const x = (value: number) => PADDING.left + (value / 100) * PLOT_W;
  // SVG y grows downward; the axis reads bottom-up.
  const y = (value: number) => PADDING.top + PLOT_H - (value / 100) * PLOT_H;

  const ticks = [0, 25, 50, 75, 100];

  return (
    <figure className={cn("m-0", className)}>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="h-auto w-full"
        role="img"
        aria-label={`Scatter plot of estimated candidate profiles. Your application strength is ${positioning.you.x} out of 100 and your role fit is ${positioning.you.y} out of 100, placing you above approximately ${positioning.percentile} percent of modelled profiles.`}
      >
        <defs>
          <clipPath id="plot-area">
            <rect x={PADDING.left} y={PADDING.top} width={PLOT_W} height={PLOT_H} />
          </clipPath>
        </defs>

        {/* Grid */}
        {ticks.map((tick) => (
          <g key={`grid-${tick}`}>
            <line
              x1={PADDING.left}
              x2={PADDING.left + PLOT_W}
              y1={y(tick)}
              y2={y(tick)}
              stroke="hsl(var(--line))"
              strokeWidth={1}
            />
            <line
              x1={x(tick)}
              x2={x(tick)}
              y1={PADDING.top}
              y2={PADDING.top + PLOT_H}
              stroke="hsl(var(--line))"
              strokeWidth={1}
            />
          </g>
        ))}

        {/* Estimated interview zone — a region, never a promise. */}
        <g clipPath="url(#plot-area)">
          <rect
            x={x(positioning.threshold.x)}
            y={PADDING.top}
            width={PLOT_W - (x(positioning.threshold.x) - PADDING.left)}
            height={y(positioning.threshold.y) - PADDING.top}
            fill="hsl(var(--accent))"
            opacity={0.045}
          />
          <line
            x1={x(positioning.threshold.x)}
            x2={x(positioning.threshold.x)}
            y1={PADDING.top}
            y2={PADDING.top + PLOT_H}
            stroke="hsl(var(--accent))"
            strokeWidth={1}
            strokeDasharray="3 4"
            opacity={0.4}
          />
          <line
            x1={PADDING.left}
            x2={PADDING.left + PLOT_W}
            y1={y(positioning.threshold.y)}
            y2={y(positioning.threshold.y)}
            stroke="hsl(var(--accent))"
            strokeWidth={1}
            strokeDasharray="3 4"
            opacity={0.4}
          />
          <text
            x={x(positioning.threshold.x) + 8}
            y={PADDING.top + 14}
            fill="hsl(var(--accent))"
            fontSize={10.5}
            fontWeight={600}
            opacity={0.85}
          >
            Estimated interview zone
          </text>
        </g>

        {/* Modelled cohort */}
        <g clipPath="url(#plot-area)">
          {positioning.cohort.map((point, index) => {
            const style = TIER_STYLE[point.tier];
            return (
              <circle
                key={index}
                cx={x(point.x)}
                cy={y(point.y)}
                r={style.r}
                fill={style.fill}
                opacity={mounted ? style.opacity : 0}
                /*
                  The house curve, not the browser's `ease-out`.

                  The built-in keyword is a weak curve that this chart was the
                  last place still using — every other reveal in the product
                  runs on the token, so this one arrived on a slightly
                  different footing from the panels around it.
                */
                style={{
                  transition:
                    "opacity var(--dur-deliberate) var(--ease-out)",
                  transitionDelay: `${Math.min(index * 9, 320)}ms`,
                }}
              />
            );
          })}
        </g>

        {/* You */}
        <g
          clipPath="url(#plot-area)"
          style={{
            opacity: mounted ? 1 : 0,
            transform: mounted ? "scale(1)" : "scale(0.6)",
            transformOrigin: `${x(positioning.you.x)}px ${y(positioning.you.y)}px`,
            transition: "opacity 400ms ease-out 420ms, transform 400ms var(--ease-out) 420ms",
          }}
        >
          <circle
            cx={x(positioning.you.x)}
            cy={y(positioning.you.y)}
            r={11}
            fill="hsl(var(--accent))"
            opacity={0.14}
          />
          <circle
            cx={x(positioning.you.x)}
            cy={y(positioning.you.y)}
            r={5}
            fill="hsl(var(--accent))"
            stroke="hsl(var(--surface))"
            strokeWidth={2}
          />
          <text
            x={x(positioning.you.x) + 15}
            y={y(positioning.you.y) + 4}
            fill="hsl(var(--accent))"
            fontSize={11.5}
            fontWeight={600}
            letterSpacing="0.1em"
          >
            YOU
          </text>
        </g>

        {/* Axes */}
        <line
          x1={PADDING.left}
          x2={PADDING.left + PLOT_W}
          y1={PADDING.top + PLOT_H}
          y2={PADDING.top + PLOT_H}
          stroke="hsl(var(--line-strong))"
          strokeWidth={1}
        />
        <line
          x1={PADDING.left}
          x2={PADDING.left}
          y1={PADDING.top}
          y2={PADDING.top + PLOT_H}
          stroke="hsl(var(--line-strong))"
          strokeWidth={1}
        />

        {ticks.map((tick) => (
          <React.Fragment key={`tick-${tick}`}>
            <text
              x={x(tick)}
              y={PADDING.top + PLOT_H + 16}
              textAnchor="middle"
              fontSize={10.5}
              className="tabular"
              fill="hsl(var(--ink-subtle))"
            >
              {tick}
            </text>
            <text
              x={PADDING.left - 10}
              y={y(tick) + 3.5}
              textAnchor="end"
              fontSize={10.5}
              className="tabular"
              fill="hsl(var(--ink-subtle))"
            >
              {tick}
            </text>
          </React.Fragment>
        ))}

        <text
          x={PADDING.left + PLOT_W / 2}
          y={HEIGHT - 6}
          textAnchor="middle"
          fontSize={10.5}
          fontWeight={600}
          letterSpacing="0.1em"
          fill="hsl(var(--ink-muted))"
        >
          APPLICATION STRENGTH
        </text>
        <text
          transform={`translate(14, ${PADDING.top + PLOT_H / 2}) rotate(-90)`}
          textAnchor="middle"
          fontSize={10.5}
          fontWeight={600}
          letterSpacing="0.1em"
          fill="hsl(var(--ink-muted))"
        >
          ROLE FIT
        </text>
      </svg>

      <figcaption className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 pt-3">
        <LegendDot className="bg-accent" label="You" />
        <LegendDot className="bg-positive-fill/50" label="Estimated stronger" />
        <LegendDot className="bg-ink-subtle/40" label="Comparable" />
        <LegendDot className="bg-negative-fill/30" label="Estimated weaker" />
      </figcaption>
    </figure>
  );
}

function LegendDot({ className, label }: { className: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-body text-ink-muted">
      <span className={cn("size-2 rounded-full", className)} />
      {label}
    </span>
  );
}
