import type { Metadata } from "next";
import { NextActionPanel } from "@/components/app/next-action";
import { cvAction } from "@/lib/next-action";
import { notFound } from "next/navigation";
import { ArrowRight, FileText, PenLine, Sparkles } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { findAnalysis } from "@/lib/db/store";
import { Caveat } from "@/components/ui/primitives";
import { AppCard } from "@/components/ui/app-card";
import { UpgradePanel } from "@/components/app/upgrade-panel";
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
import { PLAN_LIMITS } from "@/lib/pricing";

export const metadata: Metadata = { title: "Rewrite your CV" };

export default async function CvOptimisationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser();
  const analysis = await findAnalysis(id, user.id);
  if (!analysis) notFound();

  if (!PLAN_LIMITS[user.plan].cvRewrite) {
    return (
      <UpgradePanel
        plan={user.plan}
        needs="plus"
        title="Rewrite this CV against this job"
        description="Every line this job gives you a reason to change, rewritten for you. Each one says why, and how many points it is worth. Copy the ones you agree with."
      />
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
    <div className="space-y-5">
      <AppCard
        tint="sky"
        icon={PenLine}
        level={1}
        title="A version of your CV written for this job"
        description="Suggested line by line, with the reasoning attached. Nothing is applied automatically — you decide what is true of your own experience."
      >
      {/*
        What the engine knows about this document, before the rewrites.

        Four quantities and two panels, horizontal, so the reader sees the shape
        of their CV rather than only the length of the to-do list underneath it.
      */}
      <KpiStrip
        items={[
          {
            label: "Your experience",
            value: signals.years.has,
            detail:
              signals.years.wants !== null
                ? `years — this job asks for ${signals.years.wants}+`
                : "years — this job states no minimum",
            tone:
              signals.years.wants !== null && signals.years.has < signals.years.wants
                ? "negative"
                : "default",
          },
          {
            label: "Things you've proved",
            value: (
              <>
                {signals.demonstrated.count}
                <span className="text-ink-subtle">/{analysis.skillRows.length}</span>
              </>
            ),
            detail: "each one backed by a line in a job you listed",
          },
          {
            label: "Results, not duties",
            value: evidenceQuality ? Math.round(evidenceQuality.score) : "—",
            detail: "out of 100 — how often your lines say what changed, not what you were responsible for",
          },
          {
            label: "Lines to rewrite",
            value: changed.length,
            detail:
              needsInput > 0
                ? `${ready} ready to paste, ${needsInput} need a number from you`
                : "every one is a finished sentence",
          },
        ]}
      />

      <Panels className="mt-2">
        <Panel
          label="What your CV claims against what it shows"
          footnote="Anyone can put a skill in a list. A line inside a job proves you used it. Recruiters treat those two very differently, so this split matters more than the total."
        >
          {signals.demonstrated.count + signals.claimedOnly.count > 0 ? (
            <>
              <ClaimVsShown
                demonstrated={signals.demonstrated.count}
                claimedOnly={signals.claimedOnly.count}
              />
              {signals.claimedOnly.items.length ? (
                <p className="mt-5 text-caption leading-relaxed text-ink-muted">
                  Only in your skills list:{" "}
                  <span className="text-ink-strong">
                    {signals.claimedOnly.items.slice(0, 5).join(", ")}
                  </span>
                  {signals.claimedOnly.items.length > 5
                    ? ` and ${signals.claimedOnly.items.length - 5} more`
                    : ""}
                  . Each one is a rewrite waiting to happen: move it into the
                  job where you actually did it.
                </p>
              ) : null}
            </>
          ) : (
            <p className="text-body text-ink-muted">
              Everything in your CV has a job behind it.
            </p>
          )}
        </Panel>

        <Panel
          label="Where this CV is weakest"
          aside="Against this job"
          footnote="Scored against this one job, not in general — the same CV scores differently against a different job."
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
      </AppCard>

      {changed.length ? (
        <AppCard icon={FileText} title="What's ready, and what needs a number">
        <div className="tile p-4 sm:p-6">
          <Figure
            summary={`${countOf(changed.length, "line")} rewritten: ${ready} ready to use, ${needsInput} waiting on a number only you know.`}
            caption={
              needsInput > 0 ? (
                <>
                  {ready > 0 ? (
                    <>
                      <span className="tabular font-semibold text-ink-strong">{ready}</span>{" "}
                      {ready === 1 ? "line is" : "lines are"} finished — copy and paste
                      {ready === 1 ? " it" : " them"}.{" "}
                    </>
                  ) : null}
                  <span className="tabular font-semibold text-ink-strong">
                    {needsInput}
                  </span>{" "}
                  {needsInput === 1 ? "line needs" : "lines need"} a number only you
                  know. Each one tells you which number — we never invent it.
                </>
              ) : (
                "Every rewrite is a finished sentence, built only from what your CV already says."
              )
            }
          >
            <div className="pt-2">
              <CoverageBar
                segments={[
                  { label: "ready to use", value: ready, className: "bg-positive-fill" },
                  { label: "need a number from you", value: needsInput, className: "bg-caution-fill" },
                ]}
                height={12}
              />
            </div>
          </Figure>
        </div>
        </AppCard>
      ) : null}

      <AppCard
        tint="lime"
        icon={Sparkles}
        title="The rewrites"
        note={changed.length ? `${countOf(changed.length, "line")}` : undefined}
        description="We never add a number, employer, tool or achievement that is not already in your CV. Where a line needs a number, we leave a gap and tell you which number to put there. A made-up one is a problem you would carry into the interview."
      >
        {changed.length === 0 ? (
          <div className="tile p-6">
            <p className="text-body font-semibold text-ink">
              Nothing worth rewriting.
            </p>
            <p className="mt-1.5 max-w-2xl text-body leading-relaxed text-ink-muted">
              Your bullets already lead with concrete actions and carry measurable
              outcomes. Rewriting them further would be churn.
            </p>
          </div>
        ) : (
          <CvSuggestions suggestions={changed} />
        )}
      </AppCard>

      {/*
        The page ended on a caveat. Someone who has just rewritten four bullets
        has an obvious next move — re-run the analysis, because the score on the
        previous screen was measured against the CV as it was — and the product
        was leaving them to work that out.
      */}
      <AppCard icon={ArrowRight} title="When you have made the edits">
        <div className="tile px-5 py-5">
          <NextActionPanel action={cvAction(analysis)} eyebrow="" />
        </div>
      </AppCard>

      <Caveat>
        Rewrites are suggestions against this job only. A line that helps
        here may be the wrong emphasis for a different role — keep a master CV
        and tailor from it.
      </Caveat>
    </div>
  );
}
