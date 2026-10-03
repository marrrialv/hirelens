import Link from "next/link";
import { ArrowRight, TrendingDown, TrendingUp } from "lucide-react";
import { ScoreRise } from "@/components/app/score-rise";
import type { ImprovementSignal } from "@/lib/progress";
import { cn } from "@/lib/utils";

/**
 * Where you are, and what has actually improved.
 *
 * ## What this replaced
 *
 * Four numerals in a row: Applications, Interviews, Offers, Avg. strength. The
 * default shape of every SaaS dashboard, and not one of them changes what the
 * reader does next. "Offers 0" is a fact about the past that also happens to be
 * discouraging, and an average score across a backend role, a nursing post and
 * a marketing job averages three things that were never the same quantity.
 *
 * The counts are still here — they are true — but inside a sentence that says
 * what they mean together. A dashboard's first job is orientation, and
 * orientation is a sentence, not four numerals the reader has to assemble.
 *
 * ## Why improvement is a separate block
 *
 * Because most of the time there is none to report, and the honest version of
 * that is silence rather than a flat line drawn reassuringly. The signals here
 * only exist where the same listing was measured twice — see `lib/progress.ts`.
 */
export function ProgressBand({
  where,
  trend,
  improvements,
}: {
  where: string;
  trend: { text: string; delta: number } | null;
  improvements: ImprovementSignal[];
}) {
  return (
    <div className="grid gap-2 lg:grid-cols-2">
      <div className="tile px-5 py-5 sm:px-6">
        <p className="microlabel">Where you are</p>
        <p className="mt-1.5 text-lead leading-relaxed text-ink-strong">{where}</p>

        {trend ? (
          <div className="mt-3 flex items-start gap-2.5">
            {/*
              The arrow is the only decoration on this surface, and it earns its
              place by carrying the sign of a number the sentence then explains.
            */}
            <span
              className={cn(
                "mt-1 flex size-5 shrink-0 items-center justify-center rounded-full",
                trend.delta > 0
                  ? "bg-positive-soft text-positive"
                  : trend.delta < 0
                    ? "bg-caution-soft text-caution"
                    : "bg-raised text-ink-subtle",
              )}
            >
              {trend.delta >= 0 ? (
                <TrendingUp className="size-3" strokeWidth={2.5} />
              ) : (
                <TrendingDown className="size-3" strokeWidth={2.5} />
              )}
            </span>
            <p className="text-body leading-relaxed text-ink-muted">{trend.text}</p>
          </div>
        ) : null}
      </div>

      {improvements.length ? (
        <div className="tile px-5 py-5 sm:px-6">
          <p className="microlabel">What you have improved</p>
          <ul className="mt-2.5 space-y-3">
            {improvements.map((signal) => (
              <li key={signal.headline}>
                {/*
                  Where the signal is a re-analysis, the two scores are shown
                  moving rather than described. The headline still carries the
                  full sentence — it is what a screen reader gets, and what
                  everyone gets before hydration — but the figures are lifted
                  out of it so the one thing the user actually caused is the
                  thing on screen.
                */}
                {signal.rise ? (
                  <>
                    {/* The sentence, for anyone not seeing the figures move. */}
                    <span className="sr-only">{signal.headline}</span>
                    <ScoreRise from={signal.rise.from} to={signal.rise.to} />
                    <p
                      aria-hidden
                      className="mt-2 text-body font-semibold text-ink-strong"
                    >
                      {signal.subject ?? signal.headline}
                    </p>
                  </>
                ) : (
                  <p className="text-body font-semibold text-ink-strong">
                    {signal.headline}
                  </p>
                )}
                <p className="mt-0.5 text-body leading-relaxed text-ink-muted">
                  {signal.detail}
                </p>
                {signal.href ? (
                  <Link
                    href={signal.href}
                    className="focus-ring mt-1 inline-flex min-h-11 items-center gap-1 rounded text-body text-accent underline-offset-4 hover:underline sm:min-h-0"
                  >
                    See it
                    <ArrowRight className="size-3.5" />
                  </Link>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
