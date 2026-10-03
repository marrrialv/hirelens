import * as React from "react";
import { Check, ClipboardPaste, Minus, TrendingUp } from "lucide-react";
import { Reveal } from "@/components/motion/reveal";
import { getScenarioAnalyses } from "@/lib/demo/scenarios";
import { BAND_LABEL } from "@/lib/types";
import { scoreTextClass } from "@/lib/scoring/tone";
import { cn } from "@/lib/utils";

/**
 * "Paste the job ad. It turns the job ad into a checklist."
 *
 * The reference page shows plain language going in and a hard-coded
 * strategy document coming out, with a backtest beside it and a note on
 * what to tune. This is the same shape with this product's material: the
 * listing's own text in a bubble, the engine's reply, the requirements as
 * a document with must-haves and nice-to-haves, the score preview with its
 * ceiling, and "room to gain" — the edits, priced.
 *
 * All of it is one real analysis (the platform engineer against the
 * Orbital Systems listing) rendered on the server. Nothing is typed.
 */
export async function Rules() {
  const analyses = await getScenarioAnalyses();
  const sample = analyses.find((a) => a.scenario.id === "platform") ?? analyses[0];
  const { scenario, result, triage } = sample;

  /*
   * Counted from the scored rows, not the parsed list: a listing's years
   * requirement is parsed but scored on its own dimension, so the two lists
   * differ by one and the page must not show two totals for one listing.
   */
  const RANK: Record<string, number> = { strong: 0, partial: 1, weak: 2, "needs-evidence": 3, missing: 4 };
  const byMatch = (a: { match: string }, b: { match: string }) => (RANK[a.match] ?? 9) - (RANK[b.match] ?? 9);
  const required = result.skillRows.filter((r) => r.importance === "required").sort(byMatch);
  const preferred = result.skillRows.filter((r) => r.importance === "preferred").sort(byMatch);
  const lines = scenario.listingText.split("\n").map((l) => l.trim()).filter(Boolean);

  return (
    <section id="rules" className="relative scroll-mt-16 py-24 lg:py-32">
      <div className="container">
        <Reveal>
          <div className="max-w-2xl">
            <h2 className="display-lg text-balance text-section text-ink-strong">
              Paste the listing.{" "}
              <span className="text-ink-subtle">It turns the job ad into a checklist.</span>
            </h2>
            <p className="mt-5 max-w-xl text-body leading-relaxed text-ink-muted">
              No form, no tags to pick. The listing&apos;s own words go in; a
              document comes out with every requirement it actually made, which
              ones are must-haves, and what each one is worth to you.
            </p>
          </div>
        </Reveal>

        <div className="mt-12 grid gap-4 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,0.9fr)] lg:items-start">
          {/* In: the listing, as pasted; the reply. */}
          <Reveal className="grid gap-3 lg:pt-10">
            <div className="rounded-2xl rounded-br-md bg-surface p-4 shadow-card ring-1 ring-ink/[0.05]">
              <p className="microlabel flex items-center gap-1.5 text-ink-subtle">
                <ClipboardPaste className="size-3.5" aria-hidden /> Pasted
              </p>
              <p className="mt-2 text-caption font-semibold leading-snug text-ink-strong">{lines[0]}</p>
              <p className="mt-1 line-clamp-2 text-caption leading-relaxed text-ink">{lines.slice(1, 4).join(" ")}</p>
              <p className="mt-2 text-caption text-ink-subtle">…{lines.length} lines</p>
            </div>
            <div className="ml-6 rounded-2xl rounded-bl-md bg-dark p-4 text-ink-inverted shadow-card">
              <p className="text-caption leading-relaxed">
                Parsed. {result.skillRows.length} requirements — {required.length} must-have,{" "}
                {preferred.length} nice-to-have{result.job.minYears ? `, ${result.job.minYears}+ years` : ""}.
                Scoring now.
              </p>
            </div>
          </Reveal>

          {/* The document. */}
          <Reveal delay={0.08}>
            <article className="rounded-3xl bg-surface p-5 shadow-float ring-1 ring-ink/[0.05] sm:p-6">
              <header className="flex items-baseline justify-between gap-3">
                <p className="microlabel text-ink-subtle">Working document</p>
                <p className="microlabel text-accent">From the listing</p>
              </header>
              <h3 className="mt-3 text-h3 text-ink-strong">{result.job.title}</h3>
              <p className="mt-0.5 text-caption text-ink-muted">
                {result.job.company}
                {result.job.workMode ? ` · ${result.job.workMode}` : ""}
                {result.job.minYears ? ` · ${result.job.minYears}+ years` : ""}
              </p>

              <p className="microlabel mt-5 text-ink-subtle">Must-have</p>
              <ul className="mt-2 divide-y divide-line/70">
                {required.slice(0, 5).map((row) => (
                  <li key={row.canonical} className="flex items-baseline justify-between gap-3 py-2">
                    <span className="text-caption font-medium leading-snug text-ink-strong">{row.skill}</span>
                    <Match match={row.match} />
                  </li>
                ))}
                {required.length > 5 ? (
                  <li className="py-2 text-caption text-ink-subtle">and {required.length - 5} more</li>
                ) : null}
              </ul>

              {preferred.length ? (
                <>
                  <p className="microlabel mt-5 text-ink-subtle">Nice-to-have</p>
                  <ul className="mt-2 divide-y divide-line/70">
                    {preferred.slice(0, 3).map((row) => (
                      <li key={row.canonical} className="flex items-baseline justify-between gap-3 py-2">
                        <span className="text-caption leading-snug text-ink">{row.skill}</span>
                        <Match match={row.match} />
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
            </article>
          </Reveal>

          {/* The preview, and room to gain. */}
          <Reveal delay={0.14} className="grid gap-4">
            <article className="rounded-3xl bg-surface p-5 shadow-card ring-1 ring-ink/[0.05] sm:p-6">
              <header className="flex items-baseline justify-between gap-3">
                <p className="microlabel text-ink-subtle">Score preview</p>
                <p className="microlabel text-positive">Completed</p>
              </header>
              <p className="mt-3 flex items-baseline gap-2">
                <span className={cn("tabular display text-figure leading-none", scoreTextClass(result.score))}>{result.score}</span>
                <span className="text-body text-ink-subtle">/100 · {BAND_LABEL[result.band]}</span>
              </p>
              <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3">
                <Stat label="Best score after edits" value={String(triage.ceiling)} />
                <Stat label="Recoverable" value={`+${triage.recoverable}`} tone="positive" />
                <Stat label="Needs real experience" value={`−${triage.lockedIn}`} tone="negative" />
                <Stat label="Editing time" value={`${triage.minutes} min`} />
              </dl>
            </article>

            <article className="rounded-3xl bg-tint-lime p-5 sm:p-6">
              <p className="microlabel flex items-center gap-1.5 text-tint-lime-ink">
                <TrendingUp className="size-3.5" aria-hidden /> Room to gain
              </p>
              <ul className="mt-3 grid gap-2">
                {triage.rewrites.slice(0, 2).map((fix) => (
                  <li key={fix.title} className="flex items-start gap-2 text-caption leading-snug text-tint-lime-ink">
                    <Check className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                    <span>
                      {fix.title} — <span className="tabular font-semibold">+{fix.points.toFixed(1)}</span> for about {fix.minutes} minutes.
                    </span>
                  </li>
                ))}
                {triage.gaps.slice(0, 1).map((gap) => (
                  <li key={gap.title} className="flex items-start gap-2 text-caption leading-snug text-tint-lime-ink opacity-80">
                    <Minus className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                    <span>
                      {gap.title} costs <span className="tabular font-semibold">{gap.cost.toFixed(1)}</span>. No wording changes that.
                    </span>
                  </li>
                ))}
              </ul>
            </article>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function Match({ match }: { match: string }) {
  const label =
    match === "strong" ? "proven" : match === "partial" ? "partly" : match === "weak" ? "vague" : match === "needs-evidence" ? "listed, not shown" : "no evidence";
  return (
    <span
      className={cn(
        "shrink-0 rounded-pill px-2 py-0.5 text-caption font-semibold",
        match === "strong" && "bg-positive-soft text-positive",
        (match === "partial" || match === "weak" || match === "needs-evidence") && "bg-caution-soft text-caution",
        match === "missing" && "bg-negative-soft text-negative",
      )}
    >
      {label}
    </span>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "positive" | "negative" }) {
  return (
    <div>
      <dt className="text-caption text-ink-subtle">{label}</dt>
      <dd className={cn("tabular mt-0.5 text-h3 leading-none", tone === "positive" ? "text-positive" : tone === "negative" ? "text-negative" : "text-ink-strong")}>
        {value}
      </dd>
    </div>
  );
}
