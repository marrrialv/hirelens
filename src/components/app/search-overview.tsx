import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { Figure, Sparkline } from "@/components/viz/primitives";
import type { SearchStats } from "@/lib/db/store";
import { cn } from "@/lib/utils";

/**
 * The state of the search, in one band.
 *
 * ## What this replaced
 *
 * Four bare figures on the page with a hairline between them. Honest, legible,
 * and it answered none of the questions someone opens a dashboard holding —
 * *is this going well? is it getting better? where does the effort go?* Three
 * counts and a mean cannot answer any of those, because none of them has a
 * direction.
 *
 * The trend does. It is the same average, drawn over the sequence it came from,
 * and it turns "68/100" into "68, and climbing from 61" — which is the sentence
 * a person actually wants at the top of the page. On a product whose whole
 * purpose is to make an anxious process feel tractable, evidence of movement is
 * the single most valuable thing on the screen.
 *
 * ## The honesty rules
 *
 * The chart needs three scored applications and the delta needs five. Below
 * those, the band renders the counts alone rather than drawing a line through
 * two points — two points always make a trend, and it is never a real one.
 *
 * The delta compares the mean of the earlier half against the later half. That
 * is stated in the caption rather than implied, because "+7" with no definition
 * invites the reader to assume it means something more precise than it does.
 *
 * Nothing here is benchmarked against other users. The product has no data on
 * other people's outcomes and will not imply that it does.
 */
export function SearchOverview({ stats }: { stats: SearchStats }) {
  const hasTrend = stats.trend.length >= 3;

  return (
    <section className="panel overflow-hidden">
      <div className="grid grid-cols-1 gap-px bg-line/70 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        {/*
          Counts left, trend right.

          The 1fr/1.15fr split gives the chart the larger share on purpose: the
          counts are four short strings and the chart is the thing worth
          looking at. `gap-px` over a line-coloured ground draws the divider —
          one hairline where a border on each cell would have drawn two.
        */}
        {/*
          Centred, not top-aligned.

          Both cells are grid items and stretch to the taller one, so four short
          stat blocks beside a chart left roughly 180px of empty white below
          them. Centring the content in the height the chart sets costs nothing
          and removes the void.
        */}
        <div className="grid content-center grid-cols-2 gap-y-8 bg-surface p-6 sm:grid-cols-4 sm:gap-y-0 lg:grid-cols-2 lg:gap-y-9 xl:grid-cols-4 xl:gap-y-0">
          <Stat label="Applications" value={stats.applications} index={0} />
          <Stat label="Interviews" value={stats.interviews} index={1} />
          <Stat label="Offers" value={stats.offers} index={2} />
          <Stat
            label="Avg. strength"
            value={stats.averageScore ?? "—"}
            suffix={stats.averageScore !== null ? "/100" : undefined}
            index={3}
          />
        </div>

        <div className="bg-surface p-6">
          {hasTrend ? (
            <Figure
              label={
                <span className="flex items-center justify-between gap-4">
                  <span>Application strength over time</span>
                  {stats.trendDelta !== null ? <Delta value={stats.trendDelta} /> : null}
                </span>
              }
              summary={`Application strength across ${stats.trend.length} scored applications, from ${stats.trend[0].value} to ${stats.trend[stats.trend.length - 1].value} out of 100.`}
              caption={
                stats.trendDelta !== null
                  ? "Each point is one scored application, in the order you applied. The change compares the average of your earlier half against your later half."
                  : "Each point is one scored application, in the order you applied."
              }
            >
              <Sparkline points={stats.trend} height={72} series={1} />
            </Figure>
          ) : (
            <div className="flex h-full min-h-[128px] flex-col justify-center">
              <p className="microlabel">Application strength over time</p>
              <p className="mt-3 max-w-sm text-caption leading-relaxed text-ink-muted">
                {/*
                  `stats.scored`, not `stats.trend.length`.

                  `searchStats` returns an empty trend below the threshold, so
                  this read 0 whether the user had none, one or two — sitting
                  directly beneath an average strength computed from those very
                  applications. And the em dash was glued to the number,
                  because JSX collapses the newline before it.
                */}
                A trend needs three scored applications. You have{" "}
                <span className="tabular font-semibold text-ink-strong">
                  {stats.scored}
                </span>{" "}
                — two points would draw a line, but not a real one.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/**
 * Direction, stated once.
 *
 * Semantic colour is correct here and only here in this component: this figure
 * *is* an outcome — the search getting better or worse — rather than a
 * category. Zero gets neither colour and neither arrow, because "no change" is
 * a real third state and rendering it in green would be flattery.
 */
function Delta({ value }: { value: number }) {
  const Icon = value > 0 ? TrendingUp : value < 0 ? TrendingDown : Minus;
  return (
    <span
      className={cn(
        "flex items-center gap-1.5 text-caption font-semibold tracking-normal normal-case",
        value > 0 ? "text-positive" : value < 0 ? "text-negative" : "text-ink-subtle",
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      <span className="tabular">
        {value > 0 ? "+" : ""}
        {value}
      </span>
    </span>
  );
}

function Stat({
  label,
  value,
  suffix,
  index = 0,
}: {
  label: string;
  value: number | string;
  suffix?: string;
  index?: number;
}) {
  // `AnimatedNumber` renders the true value on the server and only takes over
  // after hydration, so the honest figure is in the DOM from the first byte.
  // The stagger reads left to right, as you read.
  return (
    <div className="min-w-0">
      <p className="flex items-baseline gap-1">
        {typeof value === "number" ? (
          <AnimatedNumber
            value={value}
            delay={index * 0.07}
            className="tabular display text-figure-sm text-ink-strong"
          />
        ) : (
          <span className="tabular display text-figure-sm text-ink-strong">{value}</span>
        )}
        {suffix ? (
          <span className="tabular text-caption text-ink-subtle">{suffix}</span>
        ) : null}
      </p>
      <p className="mt-2 truncate text-caption text-ink-muted">{label}</p>
    </div>
  );
}
