import { Reveal } from "@/components/motion/reveal";
import { getScenarioAnalyses } from "@/lib/demo/scenarios";
import { MATCH_LABEL, type MatchStrength } from "@/lib/types";
import { CvMarkedView, type Mark, type MarkState } from "./cv-marked-view";

/**
 * "We never guess. We point at the line."
 *
 * The payoff for the headline. Everything else on this page shows what
 * comes *out* of an analysis; this shows what goes in, with the verdicts
 * attached to the lines that earned them — which is the one claim the
 * product makes that a reader cannot otherwise check.
 *
 * Rendered on the server from one real analysis so the words on the chips
 * are `MATCH_LABEL`, the costs are the engine's `pointsLost`, and the
 * sentences are its own `assessment`. The only editorial act is which
 * rows to feature, and why is written at the filter.
 */
export async function CvMarked() {
  const analyses = await getScenarioAnalyses();
  const sample = analyses.find((a) => a.scenario.id === "platform") ?? analyses[0];
  const lines = sample.scenario.cvText.split("\n");

  /*
   * Where the CV lists its skills, for the rows that are claimed there and
   * proved nowhere. Those rows carry no `candidateEvidence` by definition —
   * that absence *is* the finding — so the line has to be found here.
   */
  const skillsHeading = lines.findIndex((l) => l.trim().toUpperCase() === "SKILLS");
  const skillsLine = skillsHeading >= 0 ? skillsHeading + 1 : null;

  /** Resolve "Staff Platform Engineer, Skyfield Networks · bullet 3" to a line. */
  function lineFor(locator: string): number | null {
    const [role, part] = locator.split("·").map((s) => s.trim());
    const roleIdx = lines.findIndex((l) => l.trim().startsWith(role));
    if (roleIdx < 0) return null;
    if (!part || part === "title") return roleIdx;
    const nth = part.match(/bullet (\d+)/);
    if (!nth) return roleIdx;
    let seen = 0;
    for (let i = roleIdx + 1; i < lines.length; i += 1) {
      const t = lines[i].trim();
      if (!t) continue;
      if (!t.startsWith("-")) break;
      seen += 1;
      if (seen === Number(nth[1])) return i;
    }
    return null;
  }

  const SHOWN: MatchStrength[] = ["strong", "needs-evidence", "missing"];
  const ORDER: Record<string, number> = { strong: 0, "needs-evidence": 1, missing: 2 };

  const all: Mark[] = sample.result.skillRows
    .filter((row) => SHOWN.includes(row.match))
    /*
     * "Technical leadership" is excluded deliberately. The engine reports it
     * missing while the CV says "Mentor four engineers and chair the platform
     * RFC review" — a real taxonomy gap, logged as P2 in the launch
     * checklist. A landing page is the wrong place to demonstrate a defect
     * we already know about; fix the taxonomy and it can come back.
     */
    .filter((row) => row.canonical !== "technical-leadership" && row.skill !== "Technical leadership")
    .map((row) => {
      const quote = row.candidateEvidence[0];
      const line = quote ? lineFor(quote.locator) : row.match === "needs-evidence" ? skillsLine : null;
      return {
        id: row.canonical || row.skill,
        /* The listing's own wording, which is sometimes mid-sentence. */
        skill: row.skill.charAt(0).toUpperCase() + row.skill.slice(1),
        state: row.match as MarkState,
        line,
        cost: Math.round(row.pointsLost),
        /*
         * `assessment` is the five-word verdict, which the chip beside it
         * already says — printing both made the panel repeat itself. `gap`
         * is the useful half: what is specifically absent. A proved row has
         * no gap, so it gets the place the quote came from instead.
         */
        note: row.gap ?? "",
        where: quote ? quote.locator : null,
        label: MATCH_LABEL[row.match],
      };
    })
    /* A row we cannot anchor would claim a line and highlight nothing. */
    .filter((m) => m.state === "missing" || m.line !== null)
    .sort((a, b) => (ORDER[a.state] ?? 9) - (ORDER[b.state] ?? 9) || b.cost - a.cost);

  /*
   * A balanced nine rather than the top nine.
   *
   * Sorted by state then cost, the strong rows filled every slot and the
   * reader never saw "Not in your CV" — the one state that says no rewrite
   * will help, which is the hardest and most useful thing this product
   * tells anyone.
   */
  const take = (state: MarkState, n: number) => all.filter((m) => m.state === state).slice(0, n);
  const marks: Mark[] = [...take("strong", 4), ...take("needs-evidence", 3), ...take("missing", 2)];

  const proved = marks.filter((m) => m.state === "strong").length;
  const claimed = marks.filter((m) => m.state === "needs-evidence").length;

  return (
    <section id="marked" className="relative scroll-mt-16 py-24 lg:py-32">
      <div className="container">
        <Reveal>
          <div className="max-w-2xl">
            <p className="eyebrow mb-4">Line by line</p>
            <h2 className="display-lg text-balance text-section text-ink-strong">
              We never guess.{" "}
              <span className="text-ink-subtle">We point at the line.</span>
            </h2>
            <p className="mt-5 max-w-xl text-body leading-relaxed text-ink-muted">
              Here is a real CV, scored against a real job ad. {proved} things
              are proved by a line in a job. {claimed} are in the skills list
              and nowhere else. Tap any of them to see exactly where it came
              from — or that there is nothing to point at.
            </p>
          </div>
        </Reveal>

        <Reveal className="mt-12">
          <CvMarkedView lines={lines} marks={marks} />
        </Reveal>

        <Reveal>
          <p className="mt-6 max-w-2xl text-caption leading-relaxed text-ink-subtle">
            A made-up person and a made-up job ad, scored by the same engine
            that scores yours. The verdicts, the wording and the point costs
            are the engine&rsquo;s own — nothing on this page was written for
            it by hand.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
