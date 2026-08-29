import type { Metadata } from "next";
import { NextActionPanel } from "@/components/app/next-action";
import { cvAction } from "@/lib/next-action";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Info } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { findAnalysis } from "@/lib/db/store";
import { Button } from "@/components/ui/button";
import { Card, Caveat, Note, SectionHeading } from "@/components/ui/primitives";
import { CvSuggestions } from "@/components/analysis/cv-suggestions";
import { CoverageBar, Figure } from "@/components/viz/primitives";
import {
  ClaimVsShown,
  KpiStrip,
  Panel,
  Panels,
  RankedBars,
} from "@/components/analysis/panels";
import { buildFindings, deriveSignals } from "@/lib/analysis/findings";
import { countOf } from "@/lib/utils";

export const metadata: Metadata = { title: "CV optimisation" };

export default async function CvOptimisationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser();
  const analysis = await findAnalysis(id, user.id);
  if (!analysis) notFound();

  if (user.plan !== "pro") {
    return (
      <Card className="p-6">
        <p className="display text-h3 text-ink-strong">
          CV optimisation is a Pro feature
        </p>
        <p className="mt-1.5 max-w-lg text-body leading-relaxed text-ink-muted">
          Line-by-line rewrites of your CV against this specific listing, with the
          reasoning for every change.
        </p>
        <Button asChild className="mt-5">
          <Link href="/settings#plan">Activate Pro</Link>
        </Button>
      </Card>
    );
  }

  const suggestions = analysis.cvSuggestions;
  const changed = suggestions.filter(
    (suggestion) => suggestion.recommended !== suggestion.original,
  );

  /*
   * What this page is actually asking of you, before you start reading it.
   *
   * The page opens straight into a list of rewrites, which means the first
   * thing a reader learns is how long the list is. The useful question is
   * different: *how much of this can I just use?* Some rewrites are finished
   * sentences; others are waiting on a number only the candidate has, and those
   * are the ones that take an evening rather than a minute.
   *
   * There is deliberately no modelled point figure here. `CvRewrite` carries no
   * delta — the scoring model attributes points to requirements, not to lines —
   * and inventing a per-line number to make this band look more analytical
   * would be exactly the fabrication the note below it promises against.
   */
  const needsInput = changed.filter((suggestion) => suggestion.needsInput).length;
  const ready = changed.length - needsInput;

  /*
   * Everything else already known about this CV.
   *
   * The page opened straight into a list of rewrites, so the only thing it ever
   * said about the document as a whole was how many lines it wanted to change.
   * That is the least interesting fact available: the engine also knows how
   * much of the CV is claim versus proof, which of its dimensions is weakest,
   * how many years it evidences against what the listing asks, and which
   * requirements it answers outright.
   *
   * All of it is counted from the stored analysis. Nothing here is new
   * computation and nothing is inferred.
   */
  const signals = deriveSignals(analysis, buildFindings(analysis));
  const evidenceQuality = analysis.dimensions.find(
    (dimension) => dimension.key === "evidence",
  );
  const cvDimensions = analysis.dimensions
    .filter((dimension) =>
      ["skills", "experience", "evidence", "seniority"].includes(dimension.key),
    )
    .sort((a, b) => a.score - b.score);

  return (
    <div className="space-y-8">
      <SectionHeading
        title="A version of your CV written for this job"
        description="Suggested line by line, with the reasoning attached. Nothing is applied automatically — you decide what is true of your own experience."
      />

      {/*
        What the engine knows about this document, before the rewrites.

        Four quantities and two panels, horizontal, so the reader sees the shape
        of their CV rather than only the length of the to-do list underneath it.
      */}
      <KpiStrip
        items={[
          {
            label: "Years evidenced",
            value: signals.years.has,
            detail:
              signals.years.wants !== null
                ? `against the ${signals.years.wants}+ this listing asks for`
                : "the listing states no minimum",
            tone:
              signals.years.wants !== null && signals.years.has < signals.years.wants
                ? "negative"
                : "default",
          },
          {
            label: "Requirements answered",
            value: (
              <>
                {signals.demonstrated.count}
                <span className="text-ink-subtle">/{analysis.skillRows.length}</span>
              </>
            ),
            detail: "evidenced by a line inside a dated role",
          },
          {
            label: "Evidence quality",
            value: evidenceQuality ? Math.round(evidenceQuality.score) : "—",
            detail: "how often your bullets carry an outcome, not a duty",
          },
          {
            label: "Lines to rewrite",
            value: changed.length,
            detail:
              needsInput > 0
                ? `${ready} ready to paste, ${needsInput} need a figure from you`
                : "every one is a finished sentence",
          },
        ]}
      />

      <Panels>
        <Panel
          label="What your CV claims against what it shows"
          footnote="A skills list is a claim; a line inside a dated role is evidence. Screening weights the two very differently, which is why this split matters more than the total."
        >
          {signals.demonstrated.count + signals.claimedOnly.count > 0 ? (
            <>
              <ClaimVsShown
                demonstrated={signals.demonstrated.count}
                claimedOnly={signals.claimedOnly.count}
              />
              {signals.claimedOnly.items.length ? (
                <p className="mt-5 text-caption leading-relaxed text-ink-muted">
                  Claimed only:{" "}
                  <span className="text-ink-strong">
                    {signals.claimedOnly.items.slice(0, 5).join(", ")}
                  </span>
                  {signals.claimedOnly.items.length > 5
                    ? ` and ${signals.claimedOnly.items.length - 5} more`
                    : ""}
                  . Each of these is a rewrite waiting to happen — the work is
                  moving it into the role where you actually did it.
                </p>
              ) : null}
            </>
          ) : (
            <p className="text-body text-ink-muted">
              Nothing in your CV is claimed without a role behind it.
            </p>
          )}
        </Panel>

        <Panel
          label="Where this CV is weakest"
          aside="Against this listing"
          footnote="Scored against what this listing asks for, not in the abstract — the same CV scores differently against a different role."
        >
          <RankedBars
            items={cvDimensions.map((dimension) => ({
              label: dimension.label,
              value: dimension.score,
            }))}
          />
          {cvDimensions[0] ? (
            <p className="mt-5 text-caption leading-relaxed text-ink-muted">
              {cvDimensions[0].rationale}
            </p>
          ) : null}
        </Panel>
      </Panels>

      {changed.length ? (
        <section className="panel p-6">
          <Figure
            label="What is waiting for you"
            summary={`${countOf(changed.length, "line")} rewritten: ${ready} ready to use, ${needsInput} waiting on a figure only you have.`}
            caption={
              needsInput > 0 ? (
                <>
                  <span className="tabular font-semibold text-ink-strong">{ready}</span>{" "}
                  {ready === 1 ? "rewrite is" : "rewrites are"} finished sentences
                  you can paste.{" "}
                  <span className="tabular font-semibold text-ink-strong">
                    {needsInput}
                  </span>{" "}
                  {needsInput === 1 ? "needs" : "need"} a figure only you have —
                  each one names which figure, and none of them will guess it for
                  you.
                </>
              ) : (
                "Every rewrite is a finished sentence built from what your CV already says."
              )
            }
          >
            <div className="pt-2">
              <CoverageBar
                segments={[
                  { label: "ready to use", value: ready, className: "bg-positive" },
                  { label: "need a figure from you", value: needsInput, className: "bg-caution" },
                ]}
                height={12}
              />
            </div>
          </Figure>
        </section>
      ) : null}

      <Note
        tone="accent"
        icon={<Info className="size-4" />}
        title="We will never invent a fact about you."
      >
        No suggestion here adds a metric, employer, technology or achievement
        that isn&rsquo;t already in your CV. Where a line needs a number to land,
        we mark the gap with a placeholder and tell you what to supply — because
        a fabricated figure on a CV is a problem you would carry into the
        interview.
      </Note>

      {changed.length === 0 ? (
        <Card className="p-6">
          <p className="text-body font-semibold text-ink">
            Nothing worth rewriting.
          </p>
          <p className="mt-1.5 max-w-2xl text-body leading-relaxed text-ink-muted">
            Your bullets already lead with concrete actions and carry measurable
            outcomes. Rewriting them further would be churn.
          </p>
        </Card>
      ) : (
        <CvSuggestions suggestions={changed} />
      )}

      {/*
        The page ended on a caveat. Someone who has just rewritten four bullets
        has an obvious next move — re-run the analysis, because the score on the
        previous screen was measured against the CV as it was — and the product
        was leaving them to work that out.
      */}
      <NextActionPanel action={cvAction(analysis)} eyebrow="When you have made the edits" />

      <Caveat>
        Rewrites are suggestions against this listing only. A line that helps
        here may be the wrong emphasis for a different role — keep a master CV
        and tailor from it.
      </Caveat>
    </div>
  );
}
