import * as React from "react";
import { TriangleAlert } from "lucide-react";
import { Section } from "@/components/analysis/answer";
import { ScoreComposition } from "@/components/analysis/score-composition";
import { Requirements, countRequirements } from "@/components/analysis/requirements";
import {
  Verdict,
  WhatsCosting,
  WhatsWorking,
} from "@/components/analysis/sections";
import { Reveal } from "@/components/motion/reveal";
import { triage } from "@/lib/analysis/triage";
import type { AnalysisResult } from "@/lib/types";

/**
 * The analysis, rebuilt around one rule: **a requirement appears once.**
 *
 * ## What was here
 *
 * Six full-width panels. Measured on the running page, AWS appeared in five of
 * them — the verdict strip, a twenty-two-chip requirement map, a
 * claimed-versus-shown panel, its own finding card, and the fix list.
 * Distributed systems in four. The reader could not tell whether they had one
 * problem or five, and 1,069 words over 6,879 pixels never answered the
 * question they arrived with.
 *
 * The cause was structural rather than cosmetic: every section reached into the
 * same `buildFindings()` output and rendered its own view of all of it. So the
 * fix is not fewer sections, it is `triage()` — one pass that decides which
 * bucket each requirement belongs in, after which each section renders exactly
 * one bucket and duplication is impossible by construction.
 *
 * ## The five beats, and the seven questions they answer
 *
 *   Verdict            how strong is this, and why is it that number
 *   Where it came from the seven weighted dimensions, drawn once
 *   What's working     the requirements already proven, in your own words
 *   What's costing you every finding, once, with all seven of its fields —
 *                      split into what a rewrite fixes and what it cannot
 *   What to fix first  the editing work only, ranked by points per minute
 *
 * ## What was deleted, and why nothing was lost
 *
 * `VerdictPanels`, `StrengthsAndMap`, `Problems`, `ImpactPlan` and the
 * `ClaimVsShown` panel are all gone from this page. Between them they were the
 * duplication:
 *
 * - The **22-chip requirement map** existed to prove the whole CV was read. It
 *   proved it by restating every requirement named in the three sections around
 *   it. The same proof now comes from the three buckets summing to the same
 *   total, which is a claim the reader can check rather than a wall they scroll
 *   past.
 * - **Claimed-versus-shown** was a panel about the distinction between a skills
 *   list and a dated role. That distinction is now the *organising principle* of
 *   the findings section, which is a better place for an idea than a chart of
 *   it.
 * - **`Problems` and `ImpactPlan`** were the same findings in two orders under
 *   two headings. They are one bucket rendered twice for two different
 *   purposes: all of them with evidence, then the editable ones ranked by
 *   leverage. Only the second is a list of *work*.
 */
export function AnalysisReport({
  analysis,
  actions,
  hero,
  children,
}: {
  analysis: AnalysisResult;
  /** The beat-one call to action — the next-action panel, or a signup CTA. */
  actions?: React.ReactNode;
  /**
   * Replaces the whole first beat. The signed-in breakdown opens with the
   * hub's blue tile; the public example keeps the original verdict card,
   * because it belongs to the signed-out site and that is not redesigned.
   */
  hero?: React.ReactNode;
  /** Whatever this surface offers after the analysis. */
  children?: React.ReactNode;
}) {
  const t = triage(analysis);

  return (
    /* Full container width, deliberately: see the note in `analysis-toolbar`.
       This used to cap at 1320 inside a 1392 container, which put the report
       28.5px inside the nav and footer on the same page. */
    <div className="w-full">
      {/*
        What the parser could not read, before the score rather than after it.
        A score presented without its own limits is the most misleading thing
        this page can do, and once someone has read the number a footnote does
        not travel back up the page.
      */}
      {analysis.job.warnings?.length ? (
        <div className="mb-10 flex items-start gap-3 rounded-xl bg-caution-soft px-4 py-3.5">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-caution" />
          <div className="min-w-0 space-y-1">
            <p className="text-body text-ink-strong">
              How much of this job we could read
            </p>
            {analysis.job.warnings.map((warning) => (
              <p key={warning} className="text-caption leading-relaxed text-ink-muted">
                {warning}
              </p>
            ))}
          </div>
        </div>
      ) : null}

      {hero ?? (
        <Verdict
          triage={t}
          band={analysis.band}
          percentile={analysis.positioning.percentile}
          thresholdPercentile={analysis.positioning.thresholdPercentile}
          actions={actions}
        />
      )}

      <Reveal>
        {/* No `aside`: the panel labels both of its encodings in place
            ("Coloured is earned…", "score out of 100"), and a caption up here
            describing them was a third copy to keep in sync — the last one was
            still describing the column chart this replaced. */}
        {/*
          No tint on the working.

          Four sections ran down this page in four different pastels —
          lavender, white, lime, pink — three of them closed. Stacked
          vertically that is not a bento, it is colour-coding with no key:
          nothing tells a reader what lavender means as against lime, and
          four tints in a column read as decoration applied at random,
          which is the same fault as a four-hue background.

          `AppCard` already states the rule and this page had drifted from
          it: tint for the sections that *answer* a question, white for the
          ones that *list* things. The sum, the requirement table and the
          strengths are all evidence. The page keeps two tints — the sky
          hero that states the score, and the pink card that says what to
          do about it — and a reader can now tell colour is carrying
          meaning, because it appears twice rather than everywhere.
        */}
        <Section
          title="Where the score came from"
          icon="sigma"
          collapsible
          aside="The whole sum, part by part"
        >
          <ScoreComposition dimensions={analysis.dimensions} score={analysis.score} />
          {/* The tint ink, not `ink-subtle`: grey tuned for white measures
              3.9:1 on the lavender card. */}
          <p className="mt-5 max-w-[58ch] text-caption leading-relaxed text-tint-lavender-ink/90">
            This measures how well your CV shows what this job asks for. It is
            not a prediction of whether you get an interview — nothing here can
            see this employer&rsquo;s process, who else applied, or what they
            decided.
          </p>
        </Section>
      </Reveal>

      {analysis.skillRows.length ? (
        <Reveal>
          <Section
            title="Every requirement"
            icon="list"
            collapsible
            aside={
              countRequirements(analysis.skillRows) === analysis.skillRows.length
                ? `${analysis.skillRows.length} things this job asks for`
                : `${analysis.skillRows.length} things this job asks for, on ${countRequirements(analysis.skillRows)} lines`
            }
          >
            <Requirements rows={analysis.skillRows} />
          </Section>
        </Reveal>
      ) : null}

      {t.strengths.length ? (
        <Reveal>
          <Section
            title="What's working"
            icon="check"
            collapsible
            aside={`${t.strengths.length} proven in a job`}
          >
            <WhatsWorking triage={t} />
          </Section>
        </Reveal>
      ) : null}

      {/*
        One section, not two.

        This was "What's costing you" followed by "What to fix first", and the
        second was the first bucket listed again as checkboxes. `WhatsCosting`
        owns both jobs now: the rewrites are ranked by points per minute, each
        card is selectable, and the projection responds underneath them. Nothing
        appears twice.
      */}
      {t.rewrites.length || t.gaps.length ? (
        <Reveal>
          <Section
            title="What's costing you"
            tint="pink"
            largeTitle={!hero}
            icon="down"
            aside={
              t.rewrites.length
                ? "Biggest gain for the least time first"
                : `${t.gaps.length} findings`
            }
          >
            <WhatsCosting triage={t} />
          </Section>
        </Reveal>
      ) : null}

      {children}
    </div>
  );
}
