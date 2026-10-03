import * as React from "react";
import {
  ArrowRight,
  CalendarClock,
  Inbox,
  LayoutGrid,
  MessageSquareText,
  Building2,
  Sparkles,
} from "lucide-react";
import { Reveal } from "@/components/motion/reveal";
import { getSampleSearch, type SampleSearchRow } from "@/lib/demo/scenarios";
import { scoreTextClass } from "@/lib/scoring/tone";
import { cn } from "@/lib/utils";

/**
 * "The whole search, one screen."
 *
 * The reference page shows its trading floor as a bento of live panels.
 * This is that bento with this product's panels, each one drawn for the
 * page rather than screenshotted from the app — a screenshot of a whole
 * desktop window shrunk into a tile reads as a smudge, and the point of a
 * floor is that every tile is legible at a glance.
 *
 * The data is one candidate's search: the platform engineer scored against
 * three listings by the engine, with a tracker stage on each. Every score,
 * gap, fix and question is engine output; the stages, the calendar entry
 * and the scored answer are the sample's, and the caption says so.
 */

const STAGES = [
  "saved",
  "preparing",
  "applied",
  "assessment",
  "interview",
] as const;
const STAGE_LABEL: Record<(typeof STAGES)[number], string> = {
  saved: "Saved",
  preparing: "Preparing",
  applied: "Applied",
  assessment: "Assessment",
  interview: "Interview",
};

function nextAction(row: SampleSearchRow): string {
  const fix = row.triage.rewrites[0];
  const gap = row.triage.gaps[0];
  if (row.stage === "interview")
    return `Prepare — ${row.result.interview.questions.length} questions ready.`;
  if (row.stage === "applied" && fix)
    return `+${row.triage.recoverable} still recoverable — ${fix.title}, about ${fix.minutes} min.`;
  if (gap)
    return `Decide — ${gap.title} costs ${gap.cost.toFixed(1)} and no wording changes it.`;
  return "Score ready.";
}

export async function Floor() {
  const { name, rows } = await getSampleSearch();
  const lead = rows.find((row) => row.stage === "interview") ?? rows[0];
  const question = lead.result.interview.questions[0]?.question ?? "";
  const byScore = [...rows].sort((a, b) => b.result.score - a.result.score);

  return (
    <section id="product" className="relative scroll-mt-16 py-24 lg:py-32">
      <div className="container">
        <Reveal>
          <div className="max-w-2xl">
            <h2 className="display-lg text-balance text-section text-ink-strong">
              Every job you apply for,{" "}
              <span className="text-ink-subtle">in one place.</span>
            </h2>
            <p className="mt-5 max-w-xl text-body leading-relaxed text-ink-muted">
              What to do today, where each application has got to, your next
              interview from your calendar, practice questions, new jobs found
              for you, and what we know about each company. Below is one
              person&apos;s job search, scored by HireLens.
            </p>
          </div>
        </Reveal>

        <div className="mt-12 grid gap-4 lg:grid-cols-6">
          {/* Today */}
          <Panel
            icon={LayoutGrid}
            title="What to do today"
            note={`${name} · ${rows.length} applications`}
            className="lg:col-span-4"
            delay={0}
          >
            <ul className="mt-4 divide-y divide-line/70">
              {byScore.map((row) => (
                <li
                  key={row.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-3 sm:grid-cols-[minmax(0,1.2fr)_6rem_minmax(0,1.3fr)_3rem]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-body font-semibold text-ink-strong">
                      {row.result.job.title}
                    </p>
                    <p className="truncate text-caption text-ink-muted">
                      {row.result.job.company}
                    </p>
                  </div>
                  <span className="hidden justify-self-start rounded-pill bg-raised px-2.5 py-0.5 text-caption font-medium text-ink sm:inline-block">
                    {STAGE_LABEL[row.stage]}
                  </span>
                  <p className="col-span-2 text-caption leading-snug text-ink-muted sm:col-span-1">
                    {nextAction(row)}
                  </p>
                  <p
                    className={cn(
                      "tabular col-start-2 row-start-1 text-h3 leading-none sm:col-start-auto sm:row-start-auto sm:text-right",
                      scoreTextClass(row.result.score),
                    )}
                  >
                    {row.result.score}
                  </p>
                </li>
              ))}
            </ul>
          </Panel>

          {/* Calendar */}
          <Panel
            icon={CalendarClock}
            title="Next interview"
            note="Google Calendar · read-only"
            className="lg:col-span-2"
            delay={0.05}
          >
            <div className="mt-4 rounded-2xl bg-tint-sky p-4">
              <p className="microlabel text-tint-sky-ink/90">
                Thursday · 14:00–15:00
              </p>
              <p className="mt-1 text-body font-semibold text-tint-sky-ink">
                Interview — {lead.result.job.company}
              </p>
              <p className="mt-0.5 text-caption text-tint-sky-ink/90">
                {lead.result.job.title} · video
              </p>
            </div>
            <p className="mt-4 text-caption leading-snug text-ink-muted">
              {lead.result.interview.questions.length} likely questions are
              ready; the first is about the listing&apos;s biggest gap.
            </p>
            <span className="mt-4 inline-flex items-center gap-1.5 rounded-pill bg-accent-fill px-3.5 py-2 text-caption font-semibold text-on-accent">
              Start a mock interview{" "}
              <ArrowRight className="size-3.5" aria-hidden />
            </span>
          </Panel>

          {/* Pipeline */}
          <Panel
            icon={LayoutGrid}
            title="Where each one is"
            note="Drag a card to move it"
            className="lg:col-span-3"
            delay={0.1}
          >
            {/* Five columns need ~28rem; on a phone the board scrolls sideways
                like the real one does. */}
            <div className="-mx-1 mt-4 overflow-x-auto px-1 pb-1">
              <ol className="grid min-w-[28rem] grid-cols-5 gap-2">
                {STAGES.map((stage) => {
                  const here = rows.filter((row) => row.stage === stage);
                  return (
                    <li
                      key={stage}
                      className="min-h-[9rem] min-w-0 rounded-xl bg-raised p-2"
                    >
                      <p className="flex items-baseline justify-between gap-1 px-1">
                        <span className="truncate text-caption font-medium text-ink">
                          {STAGE_LABEL[stage]}
                        </span>
                        <span className="tabular text-caption text-ink-subtle">
                          {here.length}
                        </span>
                      </p>
                      <div className="mt-2 grid gap-1.5">
                        {here.map((row) => (
                          <div
                            key={row.id}
                            className="rounded-lg bg-surface p-2 shadow-card"
                          >
                            <p className="truncate text-[12px] font-semibold leading-snug text-ink-strong">
                              {row.result.job.company}
                            </p>
                            <p
                              className={cn(
                                "tabular text-[12px] leading-snug",
                                scoreTextClass(row.result.score),
                              )}
                            >
                              {row.result.score}
                            </p>
                          </div>
                        ))}
                        {here.length === 0 ? (
                          <div
                            className="h-10 rounded-lg border border-dashed border-line"
                            aria-hidden
                          />
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          </Panel>

          {/* Interview coach */}
          <Panel
            icon={MessageSquareText}
            title="Practice questions"
            note="Sample answer, scored"
            className="lg:col-span-3"
            delay={0.15}
          >
            <p className="mt-4 rounded-2xl rounded-bl-md bg-raised p-3.5 text-caption leading-relaxed text-ink">
              {question}
            </p>
            <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2.5">
              {[
                ["Structure", 3],
                ["Evidence", 2],
                ["Specificity", 4],
                ["Impact", 1],
              ].map(([label, score]) => (
                <div key={String(label)} className="flex items-center gap-3">
                  <dt className="w-28 shrink-0 text-caption text-ink-muted">
                    {label}
                  </dt>
                  <dd
                    className="flex flex-1 gap-1"
                    aria-label={`${score} of 4`}
                  >
                    {[1, 2, 3, 4].map((step) => (
                      <span
                        key={step}
                        className={cn(
                          "h-1.5 flex-1 rounded-full",
                          step <= Number(score)
                            ? "bg-accent-fill"
                            : "bg-ink/10",
                        )}
                      />
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 flex items-start gap-1.5 text-caption leading-snug text-ink-muted">
              <Sparkles
                className="mt-0.5 size-3.5 shrink-0 text-accent"
                aria-hidden
              />
              Say the number: “two major cluster upgrades with zero customer
              downtime” is already in your CV.
            </p>
          </Panel>

          {/* Inbox */}
          <Panel
            icon={Inbox}
            title="Jobs found for you"
            note="Watched companies · browser extension"
            className="lg:col-span-3"
            delay={0.2}
          >
            <ul className="mt-4 divide-y divide-line/70">
              {rows
                .filter((row) => row.stage !== "interview")
                .map((row, index) => (
                  <li key={row.id} className="flex items-center gap-3 py-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-raised">
                      <Building2
                        className="size-4 text-ink-muted"
                        aria-hidden
                      />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-caption font-semibold text-ink-strong">
                        {row.result.job.title} · {row.result.job.company}
                      </p>
                      <p className="truncate text-caption text-ink-muted">
                        {index === 0
                          ? "New on a company you watch"
                          : "Sent from your browser"}{" "}
                        · first score
                      </p>
                    </div>
                    <p
                      className={cn(
                        "tabular text-h3 leading-none",
                        scoreTextClass(row.result.score),
                      )}
                    >
                      {row.result.score}
                    </p>
                  </li>
                ))}
            </ul>
          </Panel>

          {/* Company */}
          <Panel
            icon={Building2}
            title={`About ${lead.result.job.company}`}
            note="From the listing"
            className="lg:col-span-3"
            delay={0.25}
          >
            <ul className="mt-4 grid gap-2">
              {[
                "320 people across Edinburgh, Munich and Toulouse; founded 2014.",
                "Ground-station software ingesting telemetry from more than 400 spacecraft, relied on around the clock.",
                "Weekly ships, a formal RFC process, blameless post-mortems.",
                "Paid on-call one week in six; hybrid, two days a week in Edinburgh.",
              ].map((fact) => (
                <li
                  key={fact}
                  className="flex items-start gap-2 text-caption leading-snug text-ink"
                >
                  <span
                    className="mt-[7px] size-1.5 shrink-0 rounded-full bg-accent-fill"
                    aria-hidden
                  />
                  {fact}
                </li>
              ))}
            </ul>
          </Panel>
        </div>

        <Reveal delay={0.3}>
          <p className="mt-6 text-caption text-ink-subtle">
            One invented candidate, three listings from our test corpus. Scores,
            gaps, fixes and questions are engine output; the stages, the
            calendar entry and the scored answer are the sample&apos;s.
          </p>
        </Reveal>
      </div>
    </section>
  );
}

function Panel({
  icon: Icon,
  title,
  note,
  className,
  delay,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  note?: string;
  className?: string;
  delay: number;
  children: React.ReactNode;
}) {
  return (
    <Reveal delay={delay} className={cn("min-w-0", className)}>
      <article className="flex h-full flex-col rounded-3xl bg-surface p-5 shadow-card ring-1 ring-ink/[0.05] sm:p-6">
        <header className="flex items-center gap-2.5">
          <span className="flex size-7 items-center justify-center rounded-lg bg-raised">
            <Icon className="size-4 text-ink" aria-hidden />
          </span>
          <h3 className="text-body font-semibold text-ink-strong">{title}</h3>
          {note ? (
            <p className="ml-auto hidden truncate text-caption text-ink-subtle sm:block">
              {note}
            </p>
          ) : null}
        </header>
        {children}
      </article>
    </Reveal>
  );
}
