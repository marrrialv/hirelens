import * as React from "react";
import { Bot, Layers, ListTree, Quote, Scale, ScanSearch, Sigma, Sparkles, Target } from "lucide-react";
import { Reveal } from "@/components/motion/reveal";
import { getScenarioAnalyses } from "@/lib/demo/scenarios";
import { BAND_LABEL } from "@/lib/types";
import { scoreFillClass, scoreTextClass } from "@/lib/scoring/tone";
import { cn } from "@/lib/utils";

/**
 * "Ask a chatbot and HireLens the same question."
 *
 * Two columns. On the left, what a general-purpose model says when you
 * paste a listing and a CV and ask whether you are a fit — a paragraph of
 * hedged encouragement, which is what it has. On the right, what this
 * product says about the same pair: the requirements it found, the line it
 * cited, the score with its arithmetic, the verdict with its price.
 *
 * The right column is one real analysis rendered on the server. The left
 * column is written by us and labelled as a typical reply, because a page
 * that quoted a specific model's actual output would be making a claim
 * about that model it cannot keep current.
 *
 * Under it: the engine, as a list of what runs — every entry a thing in
 * `src/lib` with a file behind it.
 */

const ENGINE: { icon: React.ComponentType<{ className?: string }>; title: string; text: string }[] = [
  { icon: ListTree, title: "Reads the job ad properly", text: "Headings, must-haves, nice-to-haves and years of experience. The details of each requirement stay with that requirement." },
  { icon: Quote, title: "Quotes your CV, word for word", text: "A requirement only counts when a real line of your CV proves it, quoted exactly as you wrote it. We never join pieces together to make a quote." },
  { icon: Sigma, title: "Scores seven things", text: "Skills, experience, the work itself, your level, your industry, your education, and how your CV is written. You can see every number." },
  { icon: Layers, title: "Knows 27 industries", text: "It reads them from both the job ad and your CV, so a nurse is scored as a nurse." },
  { icon: Scale, title: "No vague advice", text: "If a suggestion does not point at a real line, a real place or a real number, we delete it before you see it." },
  { icon: Target, title: "Puts the quick wins first", text: "Changes are sorted by how many points you gain for the time it takes. Gaps that no rewrite can fix are listed separately." },
  { icon: ScanSearch, title: "Questions from your gaps", text: "The interview questions come from what the job asks for and your CV does not yet prove." },
  { icon: Sparkles, title: "AI only writes words", text: "AI writes the sentences and the suggested rewrites. It never writes a number. Turn it off and the score stays the same." },
];

export async function SameQuestion() {
  const analyses = await getScenarioAnalyses();
  const { result, triage } = analyses.find((a) => a.scenario.id === "platform") ?? analyses[0];
  const proven = result.skillRows.filter((row) => row.match === "strong");
  const cited = proven.find((row) => row.candidateEvidence?.[0]?.quote) ?? proven[0];
  const quote = cited?.candidateEvidence?.[0]?.quote ?? cited?.evidence ?? "";
  const first = triage.rewrites[0] ?? null;

  return (
    <section id="same-question" className="relative scroll-mt-16 py-24 lg:py-32">
      <div className="container">
        <Reveal>
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-lead text-ink-muted">Ask a chatbot and HireLens the same question.</p>
            <h2 className="display-lg mt-2 text-balance text-section text-ink-strong">
              Only one is running a scoring engine.
            </h2>
          </div>
        </Reveal>

        <Reveal delay={0.06}>
          <p className="mx-auto mt-8 w-fit rounded-2xl rounded-br-md bg-dark px-4 py-2.5 text-body text-ink-inverted shadow-card">
            “Am I a fit for this {result.job.title} role? Here&apos;s the listing and my CV.”
          </p>
        </Reveal>

        <div className="mt-8 grid gap-6 lg:grid-cols-2 lg:gap-8">
          {/* The chatbot. */}
          <Reveal delay={0.1}>
            <div className="flex h-full flex-col">
              <p className="flex items-center gap-2 text-caption text-ink-subtle">
                <span className="flex size-7 items-center justify-center rounded-lg bg-raised">
                  <Bot className="size-4" aria-hidden />
                </span>
                General-purpose AI · a typical reply
              </p>
              <div className="mt-3 rounded-2xl bg-surface/70 p-5 text-body leading-relaxed text-ink-muted ring-1 ring-ink/[0.05]">
                Based on what you&apos;ve shared, your background looks quite relevant to this role. You have strong
                platform experience, so I&apos;d recommend highlighting your leadership and any Go projects. Consider
                tailoring your CV to mirror the listing&apos;s keywords. Overall you seem like a reasonable fit — good luck!
              </div>
              <p className="mt-3 text-caption text-ink-subtle">
                Guessed from the text. No requirement read, no line quoted, no number that means anything.
              </p>
              <p className="mt-auto pt-8 text-caption italic text-ink-subtle">And that&apos;s all it&apos;s got.</p>
            </div>
          </Reveal>

          {/* HireLens. */}
          <Reveal delay={0.16}>
            <div>
              <p className="flex items-center gap-2 text-caption text-ink-subtle">
                <span className="flex size-7 items-center justify-center rounded-lg bg-dark text-ink-inverted">
                  <ScanSearch className="size-4" aria-hidden />
                </span>
                HireLens · scoring engine
              </p>
              <div className="mt-3 divide-y divide-line/70 overflow-hidden rounded-3xl bg-surface shadow-float ring-1 ring-ink/[0.05]">
                <Block label="Requirements found">
                  <p className="text-body font-semibold text-ink-strong">
                    {result.skillRows.length} found — {result.skillRows.filter((r) => r.importance === "required").length} must-have.
                  </p>
                  <p className="mt-1 text-caption text-ink-muted">
                    {proven.length} demonstrated in a dated role, {result.skillRows.filter((r) => r.match === "needs-evidence").length} named but not shown,{" "}
                    {result.skillRows.filter((r) => r.match === "missing").length} with no evidence.
                  </p>
                </Block>
                {cited ? (
                  <Block label={`Evidence · ${cited.skill}`}>
                    <p className="text-body font-semibold leading-snug text-ink-strong">“{quote}”</p>
                    <p className="mt-1 text-caption text-ink-muted">{cited.evidence}</p>
                  </Block>
                ) : null}
                <Block label="Score">
                  <div className="flex items-baseline justify-between gap-4">
                    <p className="text-body text-ink-muted">{BAND_LABEL[result.band]}</p>
                    <p className={cn("tabular text-h1 leading-none", scoreTextClass(result.score))}>
                      {result.score}
                      <span className="text-caption text-ink-subtle">/100</span>
                    </p>
                  </div>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-ink/10">
                    <span className={cn("block h-full rounded-full", scoreFillClass(result.score))} style={{ width: `${result.score}%` }} />
                  </div>
                  <p className="mt-2 text-caption text-ink-subtle">
                    Seven parts, added up. Every analysis shows you the whole sum.
                  </p>
                </Block>
                <Block label="Verdict" tone="positive">
                  <p className="text-body font-semibold leading-snug text-ink-strong">{triage.verdict.headline}</p>
                  <dl className="mt-4 grid grid-cols-3 gap-3 rounded-2xl bg-raised p-3">
                    <Cell label="Now" value={String(triage.score)} />
                    <Cell label="After edits" value={String(triage.ceiling)} tone="positive" />
                    <Cell label="Needs experience" value={`−${triage.lockedIn}`} tone="negative" />
                  </dl>
                  {first ? (
                    <p className="mt-3 text-caption text-ink-muted">
                      First: {first.title} — <span className="tabular text-positive">+{first.points.toFixed(1)}</span> for about {first.minutes} minutes.
                    </p>
                  ) : null}
                </Block>
              </div>
            </div>
          </Reveal>
        </div>

        {/* The engine. */}
        <Reveal delay={0.1}>
          <div className="mt-24 max-w-2xl">
            <p className="text-lead text-ink-muted">The tidy answer is the easy part.</p>
            <h3 className="display-lg mt-2 text-balance text-h1 text-ink-strong">This is what happens underneath.</h3>
          </div>
        </Reveal>
        <ul className="mt-10 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {ENGINE.map((item, index) => (
            <li key={item.title}>
              <Reveal delay={0.04 * index}>
                <span className="flex size-9 items-center justify-center rounded-xl bg-surface shadow-card ring-1 ring-ink/[0.05]">
                  <item.icon className="size-4 text-ink" aria-hidden />
                </span>
                <p className="mt-4 text-body font-semibold text-ink-strong">{item.title}</p>
                <p className="mt-1.5 text-caption leading-relaxed text-ink-muted">{item.text}</p>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Block({ label, tone, children }: { label: string; tone?: "positive"; children: React.ReactNode }) {
  return (
    <div className={cn("p-5", tone === "positive" && "bg-positive-soft/40")}>
      <p className={cn("microlabel", tone === "positive" ? "text-positive" : "text-ink-subtle")}>{label}</p>
      <div className="mt-2">{children}</div>
    </div>
  );
}

function Cell({ label, value, tone }: { label: string; value: string; tone?: "positive" | "negative" }) {
  return (
    <div className="text-center">
      <dt className="microlabel text-ink-subtle">{label}</dt>
      <dd className={cn("tabular mt-1 text-h3 leading-none", tone === "positive" ? "text-positive" : tone === "negative" ? "text-negative" : "text-ink-strong")}>
        {value}
      </dd>
    </div>
  );
}
