import Link from "next/link";
import { ArrowRight, FileText, Lightbulb } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { IMPACT_LABEL, type ImpactLevel } from "@/lib/analysis/diagnostic";
import { scoreFillClass, scoreTextClass } from "@/lib/scoring/tone";
import {
  BAND_LABEL,
  BAND_SENTENCE,
  hasNamedCompany,
  type EvidenceRef,
  type MatchStrength,
  type ScoreBand,
} from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * The one thing worth doing next.
 *
 * ## Four bands, read in order
 *
 * The previous card stacked everything in one column, which left the score —
 * the number that decides whether the finding underneath it is urgent — as a
 * footnote on the right of a header rule. The reader met the verdict before
 * they had anything to weigh it against.
 *
 * It reads as four bands now, and each answers one question:
 *
 * 1. **Header** — which application is this, and how much does the finding
 *    cost.
 * 2. **The finding, beside the score** — what the listing asks for, and where
 *    the application currently stands. Side by side, because neither means
 *    much alone: a missing requirement on an 84 is a note; the same
 *    requirement on a 28 is the reason for the 28.
 * 3. **The evidence, the reading, the action** — the CV line or its absence,
 *    how that is likely to read to whoever screens it, and the way out.
 * 4. **The next step** — the specific fix, on its own strip.
 *
 * ## Five type sizes, and each one means something
 *
 * Overline for the four labels, caption for provenance and hedges, body for
 * everything meant to be read as prose, one heading, one figure. The rule that
 * keeps it that way: a new size has to be earning a new *rank*, not a new
 * flavour of an existing one. Things at the same rank are separated by weight
 * and colour instead.
 *
 * ## Nothing here is invented
 *
 * Every field is a `Risk` from `buildDiagnostic`, which builds from the stored
 * analysis and nothing else. `requirement` and `current` carry verbatim text
 * with a locator; where there is no CV line to quote this says so in those
 * words rather than paraphrasing a near-match into something that sounds like
 * evidence. `mayReadAs` is the engine's hedged reading and is always downstream
 * of the specific requirement above it — the product has no access to real
 * screeners and must not imply otherwise. The delta is labelled modelled,
 * because it is a number from the scoring model and not a claim about a hiring
 * decision.
 */
export interface AttentionItem {
  applicationId: string;
  analysisId: string | null;
  company: string;
  role: string;
  score: number | null;
  /** The stored band, passed through rather than re-derived from `score`. */
  band: ScoreBand | null;
  /** The single most consequential finding for this application. */
  title: string;
  impact: ImpactLevel;
  requirement: EvidenceRef | null;
  current: EvidenceRef | null;
  /** The engine's match state, and whether the listing made it mandatory. */
  match: MatchStrength | null;
  required: boolean;
  /** What the CV holds for this requirement, when there is no line to quote. */
  evidence: string | null;
  /** What is wrong, stated plainly. The fallback when there is no reading. */
  problem: string;
  /** How this may read to whoever screens the application. Always hedged. */
  mayReadAs: string | null;
  /** The concrete fix. */
  fix: string;
  /** Modelled points recoverable, when the model has a remedy for this. */
  delta: number | null;
  effortMinutes: number | null;
}

/**
 * What kind of finding this is, in two or three words.
 *
 * Deliberately not the engine's `assessment` string, even though that is the
 * authoritative description of the match. `assessment` is phrased as a
 * statement about the CV — "No evidence found in your CV" — which is exactly
 * what the *Your CV* block a few lines down already prints. Using it here put
 * the identical sentence on the card twice, in two type sizes, which is the
 * redundancy this card was rebuilt to remove.
 *
 * So the microlabel names the finding from the listing's side and the Your CV
 * block answers from the CV's side. Both are derived from `match`, so they
 * describe one state rather than two.
 */
function findingLabel(item: AttentionItem): string {
  switch (item.match) {
    case "missing":
      return item.required ? "Missing requirement" : "Missing, preferred";
    case "needs-evidence":
      return "Listed, not shown";
    case "weak":
      return "Adjacent experience";
    case "partial":
      return "Evidenced once";
    case "strong":
      return "Weakest evidence";
    default:
      return item.current ? "Weakest evidence" : "Missing requirement";
  }
}

/**
 * The one sentence of the requirement that this finding is about.
 *
 * Requirement quotes are capped at 240 characters upstream, and when a listing
 * writes its requirements as prose rather than as bullets the extractor hands
 * back a whole paragraph cut mid-clause. One arrived as "Proficiency in MS
 * Excel, Word and PowerPoint is required. Strong appetite for adopting new
 * technologies and a commitment to driving automation initiatives to streamline
 * processes and improve productivity. Knowledge of IT languages like VBA," —
 * three sentences and a dangling comma, set as a heading.
 *
 * The sentence naming the matched requirement is the one the finding is
 * actually about, so that is the one shown. It is still the listing's own
 * words, and a complete sentence is a more faithful thing to print than a
 * paragraph chopped at a character count.
 *
 * This is presentation, not repair: the extractor should be splitting that
 * paragraph into separate requirements, and until it does, the analysis page
 * still shows the full stored quote.
 */
function leadSentence(quote: string, subject: string): string {
  const sentences = quote.match(/[^.!?]+(?:[.!?]+|$)/g);
  if (!sentences || sentences.length < 2) return quote;

  const needle = subject.toLowerCase();
  const chosen =
    sentences.find((sentence) => sentence.toLowerCase().includes(needle)) ??
    sentences[0];
  return chosen.trim();
}

export function Attention({ item }: { item: AttentionItem }) {
  const href = item.analysisId
    ? `/analysis/${item.analysisId}/cv`
    : `/applications/${item.applicationId}`;

  const identity = hasNamedCompany(item.company)
    ? `${item.company} · ${item.role}`
    : item.role;

  /*
   * The listing's own words are the heading.
   *
   * An earlier version printed the parser's extracted label above the sentence
   * it had been extracted from — the same forty words twice, in two sizes. Of
   * the two, the *source* is what this product exists to show, so the quote
   * leads and the label is the fallback for the rare finding with no line to
   * point at.
   *
   * The quotation marks are gone from the heading because the line underneath
   * now says where the words came from. Punctuation and a stated provenance are
   * the same signal, and only one of them also tells you which part of the
   * listing to go and look at.
   */
  const headline = item.requirement
    ? leadSentence(item.requirement.quote, item.title)
    : item.title;
  const provenance = item.requirement
    ? `Taken word for word from the job ad · ${item.requirement.locator}`
    : "Taken from the listing's stated requirements";

  return (
    <article className="tile panel-interactive stack-in overflow-hidden">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1.5 px-6 pt-5 sm:px-8">
        <p className="text-caption text-ink-muted">{identity}</p>
        <p className="text-caption text-ink-subtle">{IMPACT_LABEL[item.impact]}</p>
      </header>

      {/*
        The finding and the score, on one row.

        The score column is a fixed 17rem rather than a fraction, so the
        sentence under the band label wraps to a readable measure instead of
        stretching with the viewport. Below `lg` the grid collapses to one
        column.

        `lg:items-center` because the two columns are nowhere near the same
        height: three lines of headline against a label, a figure, a bar and
        two sentences. Stretched, the short column pinned to the top and left
        a hundred and twenty pixels of nothing beneath the headline, with the
        row below starting past it — a hole in the middle of the card that
        read as a layout that had broken rather than as space. Centred, the
        headline and the score sit level and the slack goes where slack
        belongs, around the pair rather than under one of them.
      */}
      <div className="grid grid-cols-1 gap-x-10 gap-y-8 px-6 py-8 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,17rem)] lg:items-center">
        <div>
          <p className="microlabel">{findingLabel(item)}</p>
          <h3 className="display mt-3 max-w-[34ch] text-h2 text-ink-strong">
            {headline}
          </h3>
          <p className="mt-3 text-caption text-ink-subtle">{provenance}</p>
        </div>

        {item.score !== null && item.band ? (
          <div className="lg:pl-4">
            <p className="microlabel">Application strength</p>
            <p className="mt-3 flex items-baseline gap-1.5">
              <AnimatedNumber
                value={item.score}
                className={cn(
                  "tabular display text-figure",
                  scoreTextClass(item.score),
                )}
              />
              <span className="tabular text-body text-ink-subtle">/100</span>
            </p>
            {/*
              The bar does not animate, and that is deliberate.

              It swept from empty to the measured value on a `scaleX` keyframe
              until measurement caught it drawing at zero width: `document.
              timeline` does not advance in a tab that is not compositing, so
              `both` fill held it on the first frame and the bar reported a
              score of nothing beside a figure reading 28. Every entrance in
              this codebase is chosen so that a frozen animation degrades to
              something true — a panel ten pixels low, a page that simply
              renders. There is no such frame for a meter: any sweep starts at a
              length that misstates the number above it.

              The count-up on the figure already carries the moment, and it is
              safe because it renders the true value server-side and only takes
              over after hydration.
            */}
            <div className="mt-4 h-1 overflow-hidden rounded-full bg-line">
              <div
                className={cn("h-full rounded-full", scoreFillClass(item.score))}
                style={{ width: `${item.score}%` }}
              />
            </div>
            <p className="mt-5 text-body font-semibold text-ink-strong">
              {BAND_LABEL[item.band]}
            </p>
            <p className="mt-1.5 text-body leading-relaxed text-ink-muted">
              {BAND_SENTENCE[item.band]}
            </p>
          </div>
        ) : null}
      </div>

      {/*
        No rule between the bands. They were separated by hairlines, which
        turned a card into a ruled form — and put a line directly above every
        one of these labels. Space does it instead — 32px between items inside a
        band against 56px between two bands — and the next step sits on its own
        quiet surface. The column rules went with them: 48px of gutter separates
        two columns without drawing anything.
      */}
      <div className="grid grid-cols-1 gap-x-12 gap-y-8 px-6 pb-8 pt-6 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,15rem)]">
        <section>
          <p className="microlabel">Your CV</p>
          {/*
            The absent case is deliberately not styled as an error. It is a
            finding, and often the most useful one on the card — red implies
            something went wrong, when what happened is that the product looked
            and reported honestly.
          */}
          <div className="mt-3 flex gap-3 rounded-lg border border-line/80 bg-raised/50 p-4">
            <FileText
              className="mt-0.5 size-4 shrink-0 text-ink-subtle"
              aria-hidden
            />
            {item.current ? (
              <div className="min-w-0">
                <p className="text-body leading-relaxed text-ink">
                  &ldquo;{item.current.quote}&rdquo;
                </p>
                <p className="mt-1.5 text-caption text-ink-subtle">
                  {item.current.locator}
                </p>
              </div>
            ) : (
              <p className="text-body leading-relaxed text-ink-muted">
                {item.evidence ?? "Nothing in your CV addresses this requirement."}
              </p>
            )}
          </div>
        </section>

        <section>
          <p className="microlabel">What this means</p>
          <p className="mt-3 text-body leading-relaxed text-ink-muted">
            {item.mayReadAs ?? item.problem}
          </p>
        </section>

        <div className="flex flex-col items-start gap-4">
          <Button asChild className="w-full justify-center">
            <Link href={href}>
              Improve this application
              <ArrowRight />
            </Link>
          </Button>
          {item.delta ? (
            <p className="text-caption leading-relaxed text-ink-subtle">
              Estimated at{" "}
              <span className="tabular font-semibold text-positive">
                +{item.delta}
              </span>{" "}
              if addressed — an estimate, not a prediction of the outcome.
            </p>
          ) : null}
        </div>
      </div>

      {/*
        The next step is a strip rather than a fourth column.

        It is the only line on the card addressed to the reader as an
        instruction, and giving it the full width is what separates it from the
        three findings above without needing a heavier surface to do it.

        There is no second link here. The reference layout this follows puts a
        "See recommendations" control on this row, but on a dashboard card it
        would point at the same page the button directly above already goes to —
        two controls, one destination, and the reader left to work out whether
        they differ.
      */}
      {/*
        The sentence takes a whole line of its own until there is room for it
        beside the label. Left to `flex-1` alone it was allotted the 59px the
        two `shrink-0` siblings had not claimed, and a forty-word instruction
        wrapped one word per line down the phone.
      */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 bg-raised/60 px-6 py-4 sm:px-8">
        <span className="flex shrink-0 items-center gap-2.5">
          <Lightbulb className="size-4 text-ink-subtle" aria-hidden />
          <span className="microlabel">Next step</span>
        </span>
        {/*
          Source order is label, effort, sentence, which is the phone layout:
          the effort sits out to the right of the label on the first line and
          the sentence takes the second. From `sm` the order flips so the
          sentence runs beside the label and the effort closes the row.
        */}
        {item.effortMinutes ? (
          <p className="tabular ml-auto shrink-0 text-caption text-ink-subtle sm:order-2 sm:ml-0">
            About {item.effortMinutes} min
          </p>
        ) : null}
        <p className="w-full min-w-0 text-body leading-relaxed text-ink-muted sm:order-1 sm:w-auto sm:flex-1">
          {item.fix}
        </p>
      </div>
    </article>
  );
}
