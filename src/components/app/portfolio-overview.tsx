import { Columns, CoverageBar, Figure } from "@/components/viz/primitives";
import { bandFor } from "@/lib/scoring/weights";
import { BAND_LABEL, type Application, type ScoreBand, type Stage } from "@/lib/types";

/**
 * The shape of a whole job search, in two charts.
 *
 * ## What the applications page was missing
 *
 * A filter row and a list. Both correct, and between them they answered one
 * question — *what is in here* — while the two a person actually opens this
 * page with went unanswered:
 *
 * - **Where is everything stuck?** Eleven rows sorted by date does not tell you
 *   that nine of them are sitting unanswered and two never got sent.
 * - **Is the work any good?** A column of scores does not tell you that most of
 *   them cluster around 60, which is the finding that changes what you do next.
 *
 * The second one matters most for the product's actual purpose. Someone
 * applying to forty jobs and getting nothing back is usually not unlucky — they
 * are sending applications that were never strong, and no individual analysis
 * ever says so because each one only sees itself. This does.
 *
 * ## Both charts are measured
 *
 * Stage counts are the stages on the rows. The strength spread is the stored
 * scores bucketed by `bandFor`, the same function that names a band everywhere
 * else in the product, so a bar here cannot disagree with the label on the
 * analysis it came from.
 *
 * Nothing is compared against other users, and no outcome is predicted.
 */

/*
 * Stage groups, matching the filter row exactly.
 *
 * If these drifted from the page's own `GROUPS` the chart would count an
 * application into one bucket and the filter beside it into another — the class
 * of bug where two parts of one screen quietly disagree, which this codebase
 * has already paid for once with denormalised scores.
 */
const FLOW: { key: string; label: string; stages: Stage[]; className: string }[] = [
  { key: "preparing", label: "Not sent", stages: ["saved", "preparing"], className: "bg-ink/25" },
  { key: "waiting", label: "Waiting", stages: ["applied"], className: "bg-viz-1" },
  {
    key: "interviewing",
    label: "Interviewing",
    stages: ["assessment", "interview", "final"],
    className: "bg-viz-5",
  },
  { key: "offers", label: "Offers", stages: ["offer"], className: "bg-positive" },
  { key: "rejected", label: "Closed", stages: ["rejected"], className: "bg-ink/15" },
];

const BANDS: ScoreBand[] = [
  "significant-gaps",
  "stretch",
  "competitive",
  "strong",
  "exceptional",
];

/** Short axis labels. `BAND_LABEL` is two words and will not fit five columns. */
const BAND_SHORT: Record<ScoreBand, string> = {
  "significant-gaps": "0–47",
  stretch: "48–61",
  competitive: "62–74",
  strong: "75–87",
  exceptional: "88+",
};

/*
 * The spread is coloured by band, because here the band *is* an outcome — a
 * column of applications in "significant gaps" is bad news and should look it.
 * This is the exception the viz palette rule allows for, not a breach of it.
 */
const BAND_FILL: Record<ScoreBand, string> = {
  "significant-gaps": "bg-negative",
  stretch: "bg-caution",
  competitive: "bg-viz-1",
  strong: "bg-positive",
  exceptional: "bg-positive",
};

export function PortfolioOverview({ applications }: { applications: Application[] }) {
  const countFor = (stages: Stage[]) =>
    applications.filter((application) => stages.includes(application.stage)).length;

  const flow = FLOW.map((group) => ({
    label: group.label,
    value: countFor(group.stages),
    className: group.className,
  })).filter((segment) => segment.value > 0);

  const scored = applications.filter(
    (application): application is Application & { score: number } =>
      typeof application.score === "number",
  );

  const spread = BANDS.map((band) => ({
    label: BAND_LABEL[band],
    short: BAND_SHORT[band],
    value: scored.filter((application) => bandFor(application.score) === band).length,
    className: BAND_FILL[band],
  }));

  const live = applications.filter((a) => a.stage !== "rejected").length;
  const waiting = countFor(["applied"]);

  // Below four scored applications a distribution is not a distribution, it is
  // four dots. The stage flow still works at any size, so only the spread hides.
  const showSpread = scored.length >= 4;

  if (!applications.length) return null;

  return (
    <section className="panel overflow-hidden">
      <div
        className={
          showSpread
            ? "grid grid-cols-1 gap-px bg-line/70 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]"
            : "grid grid-cols-1"
        }
      >
        <div className="flex flex-col justify-center bg-surface p-6">
          <Figure
            label="Where everything is"
            summary={`${applications.length} applications: ${flow.map((f) => `${f.value} ${f.label.toLowerCase()}`).join(", ")}.`}
            caption={
              waiting > 0 ? (
                <>
                  <span className="tabular font-semibold text-ink-strong">{waiting}</span>{" "}
                  {waiting === 1 ? "application is" : "applications are"} sent and
                  waiting on a reply — the stage you have least control over, and
                  the reason the work happens before you send.
                </>
              ) : (
                <>
                  <span className="tabular font-semibold text-ink-strong">{live}</span>{" "}
                  still in play.
                </>
              )
            }
          >
            <div className="pt-2">
              <CoverageBar segments={flow} height={12} />
            </div>
          </Figure>
        </div>

        {showSpread ? (
          <div className="bg-surface p-6">
            <Figure
              label="How strong they were"
              summary={`Strength of ${scored.length} scored applications: ${spread.map((s) => `${s.value} ${s.label.toLowerCase()}`).join(", ")}.`}
              caption="Every scored application, bucketed by the band its score falls in. A search that is not converting usually shows up here before it shows up anywhere else."
            >
              <Columns columns={spread} height={104} />
            </Figure>
          </div>
        ) : null}
      </div>
    </section>
  );
}
