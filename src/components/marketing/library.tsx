import * as React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Reveal } from "@/components/motion/reveal";
import { getScenarioAnalyses } from "@/lib/demo/scenarios";
import { BAND_LABEL } from "@/lib/types";
import { scoreTextClass } from "@/lib/scoring/tone";
import { cn } from "@/lib/utils";

/**
 * "No benchmark yet? Borrow one."
 *
 * A rail of worked analyses, each a card with the shape of a track record:
 * a name, one line on who they are, a bar for each of the seven dimensions,
 * three figures, and a footer that says which engine produced it and from
 * how many requirements. The reference page's library rail, with real
 * engine output in every slot — the CVs are ours, the people are not real,
 * and nothing on a card was typed by hand.
 *
 * A horizontal rail with scroll snapping rather than a pinned scene: the
 * cards are also the mobile layout, where a rail is what a phone does best.
 */
export async function Library() {
  const analyses = await getScenarioAnalyses();

  return (
    <section id="library" className="relative scroll-mt-16 overflow-hidden py-24 lg:py-32">
      <div className="container">
        <Reveal>
          <div className="max-w-2xl">
            <h2 className="display-lg text-balance text-section text-ink-strong">
              Not sure what you would get?{" "}
              <span className="text-ink-subtle">Read four real examples.</span>
            </h2>
            <p className="mt-5 max-w-xl text-body leading-relaxed text-ink-muted">
              Four made-up people, four real job ads, scored the same way
              yours would be. Pick the one closest to you and read what we
              told them: the score, the score after the changes, and what
              twenty minutes of editing is worth.
            </p>
          </div>
        </Reveal>
      </div>

      {/* The rail. Full-bleed, padded to the container's left edge. */}
      <div className="rail mt-12">
        <ul className="rail-track">
          {analyses.map(({ scenario, name, years, result, triage }, index) => {
            const proven = result.skillRows.filter((row) => row.match === "strong").length;
            const first = triage.rewrites[0] ?? null;
            return (
              <li key={scenario.id} className="rail-item">
                <Reveal delay={index * 0.06} className="h-full">
                  <article className="flex h-full flex-col rounded-3xl bg-surface p-6 shadow-card ring-1 ring-ink/[0.05]">
                    <header>
                      <p className="flex items-baseline justify-between gap-3 text-caption text-ink-subtle">
                        <span>{scenario.field}</span>
                        <span>{years} yrs</span>
                      </p>
                      <h3 className="mt-2 text-h3 text-ink-strong">{name}</h3>
                      <p className="mt-1 text-caption leading-snug text-ink-muted">
                        {result.job.title} · {result.job.company}
                      </p>
                    </header>

                    {/* Seven bars, one per dimension — the card's "track". */}
                    <ol className="mt-6 flex h-14 items-stretch gap-1.5" aria-label="Score by dimension">
                      {result.dimensions.map((dimension) => (
                        <li
                          key={dimension.key}
                          className="flex flex-1 flex-col justify-end"
                          title={`${dimension.label}: ${dimension.score}`}
                        >
                          <span
                            className="block w-full rounded-t-[3px] bg-accent-fill/80"
                            style={{ height: `${Math.max(8, dimension.score)}%` }}
                          />
                          <span className="sr-only">
                            {dimension.label} {dimension.score}
                          </span>
                        </li>
                      ))}
                    </ol>
                    <div className="mt-1 h-px bg-line" />

                    <dl className="mt-5 grid grid-cols-3 gap-3">
                      <div>
                        <dt className="microlabel text-ink-subtle">Score</dt>
                        <dd className={cn("tabular mt-1 text-h2 leading-none", scoreTextClass(result.score))}>
                          {result.score}
                        </dd>
                      </div>
                      <div>
                        <dt className="microlabel text-ink-subtle">Proven</dt>
                        <dd className="tabular mt-1 text-h2 leading-none text-ink-strong">
                          {proven}
                          <span className="text-caption text-ink-subtle">/{result.skillRows.length}</span>
                        </dd>
                      </div>
                      <div>
                        <dt className="microlabel whitespace-nowrap text-ink-subtle">After edits</dt>
                        <dd className="tabular mt-1 text-h2 leading-none text-ink-strong">{triage.ceiling}</dd>
                      </div>
                    </dl>

                    <p className="mt-5 text-caption leading-snug text-ink-muted">
                      {first
                        ? `${BAND_LABEL[result.band]}. First edit: ${first.title} — about ${first.minutes} minutes for +${first.points.toFixed(1)}.`
                        : `${BAND_LABEL[result.band]}. ${triage.verdict.headline}`}
                    </p>

                    <footer className="mt-auto flex items-baseline justify-between gap-3 border-t border-line/70 pt-4 text-caption text-ink-subtle">
                      <span className="microlabel">Sample analysis</span>
                      <span className="tabular whitespace-nowrap">{result.skillRows.length} requirements</span>
                    </footer>
                  </article>
                </Reveal>
              </li>
            );
          })}

          {/* The end card. */}
          <li className="rail-item">
            <Reveal delay={analyses.length * 0.06} className="h-full">
              <div className="flex h-full flex-col justify-center rounded-3xl p-6">
                <p className="display-lg text-balance text-h1 text-ink-strong">
                  Pick one.{" "}
                  <span className="text-ink-subtle">Read the answer.</span>
                </p>
                <p className="mt-3 max-w-xs text-body leading-relaxed text-ink-muted">
                  Or paste your own listing and read the complete answer.
                </p>
                <Link href="/example" className="group mt-5 inline-flex items-center gap-1.5 text-body text-accent">
                  Read a complete example analysis
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </Link>
              </div>
            </Reveal>
          </li>
        </ul>
      </div>

      <div className="container">
        <Reveal delay={0.2}>
          <p className="mt-6 text-caption text-ink-subtle">
            Not real people. Real scoring, real numbers — these four analyses are re-checked on every change.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
