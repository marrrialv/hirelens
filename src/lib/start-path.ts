import type { AnalysisResult, Application, ParsedCv } from "@/lib/types";
import type { RecurringGap } from "@/lib/db/store";

/**
 * "I don't know why this isn't working. Where do I start?"
 *
 * The product answers one job at a time and answers it well, and has
 * nothing at all to say to the person who has applied to thirty and heard
 * nothing. That person does not need another score; they need to be told
 * which of the four things it could be, and which one it is for *them*.
 *
 * So this is not generic advice. Each step is computed from what we
 * already hold — their CV, their analyses, the requirements that keep
 * coming up short — and every step states the number it came from, so a
 * reader can check it rather than take it on faith. Where the data cannot
 * answer, the step says so instead of guessing.
 */

/** Where the person says they are. The only thing we cannot derive. */
export type Stage = "not-applied" | "no-replies" | "no-offers";

export const STAGE_QUESTION = "Where are you right now?";

export const STAGE_OPTIONS: { value: Stage; label: string }[] = [
  { value: "not-applied", label: "I haven't applied for anything yet" },
  { value: "no-replies", label: "I'm applying and hearing nothing back" },
  { value: "no-offers", label: "I'm getting interviews, but no offers" },
];

export interface Step {
  key: string;
  /** The instruction. */
  title: string;
  /** Why, in numbers from their own account. */
  because: string;
  href?: string;
  cta?: string;
  /** Shown struck through: things they can stop worrying about. */
  ignore?: boolean;
}

export interface StartPlan {
  /** One sentence naming what the evidence says the problem is. */
  verdict: string;
  steps: Step[];
}

export interface StartInput {
  stage: Stage;
  cv: ParsedCv | null;
  analyses: AnalysisResult[];
  applications: Application[];
  gaps: RecurringGap[];
}

const avg = (ns: number[]) => (ns.length ? Math.round(ns.reduce((a, b) => a + b, 0) / ns.length) : 0);

export function startPlan({ stage, cv, analyses, applications, gaps }: StartInput): StartPlan {
  const steps: Step[] = [];
  const scores = analyses.map((a) => a.score);
  const mean = avg(scores);
  const sent = applications.filter((a) => a.stage !== "saved" && a.stage !== "preparing").length;

  /* ------------------------------------------------ Nothing to go on yet --- */
  if (!cv) {
    return {
      verdict: "We can't tell you anything until we've read your CV.",
      steps: [
        {
          key: "cv",
          title: "Add your CV",
          because: "Every answer here is measured against it. Without one there is nothing to compare a job to.",
          href: "/profile",
          cta: "Add my CV",
        },
      ],
    };
  }

  if (analyses.length === 0) {
    return {
      verdict: "We can't tell you why yet — check one real job and we'll know.",
      steps: [
        {
          key: "first",
          title: "Check one job you actually applied for",
          because:
            "Not a job you might like — one you sent and heard nothing about. That is the only way to see what the employer saw.",
          href: "/analyze",
          cta: "Check a job",
        },
        {
          key: "wait",
          title: "Don't rewrite your CV yet",
          because: "Rewriting before you know what is wrong is how people spend an evening and change nothing.",
          ignore: true,
        },
      ],
    };
  }

  /* ------------------------------------------ Checked plenty, sent none --- */
  if (stage === "not-applied") {
    const best = [...analyses].sort((a, b) => b.score - a.score)[0];
    return {
      verdict:
        sent === 0 && analyses.length >= 2
          ? `You have checked ${analyses.length} jobs and sent none of them. That is the thing to fix, not the CV.`
          : "Nothing is applied for yet, so there is nothing to diagnose.",
      steps: [
        {
          key: "send",
          title: best ? `Send the ${best.job.company} one` : "Send one",
          because: best
            ? `It is your strongest at ${best.score} out of 100. A good application that is never sent scores nothing at all.`
            : "An application you do not send cannot succeed. Pick the closest one and send it.",
          href: best ? `/analysis/${best.id}` : "/applications",
          cta: "Open it",
        },
        {
          key: "perfect",
          title: "Stop polishing before you send",
          because:
            "There is no score at which a CV becomes ready. The feedback that matters comes from sending it, not from another edit.",
          ignore: true,
        },
      ],
    };
  }

  /* ----------------------------------------------- The recurring problem --- */
  const worst = [...gaps]
    .filter((g) => g.timesRequired >= 2 && g.timesShort >= 2)
    .sort((a, b) => b.pointsCost - a.pointsCost)[0];

  const thin = cv.evidence.bulletCount
    ? cv.evidence.bulletCount - cv.evidence.quantifiedCount
    : 0;
  const thinEnough = cv.evidence.bulletCount >= 4 && cv.evidence.quantifiedRatio < 0.5;

  /* ------------------------------------------------------- Already close --- */
  if (stage === "no-offers") {
    return {
      verdict: `Your CV is working — it got you in the room. ${mean >= 70 ? `It averages ${mean} out of 100.` : ""}`.trim(),
      steps: [
        {
          key: "practise",
          title: "Practise the questions out loud",
          because:
            "Getting interviews and not offers is almost never the CV. It is what happens in the half hour after it.",
          href: "/interview",
          cta: "Practise",
        },
        {
          key: "stop-cv",
          title: "Stop editing your CV",
          because: `It is already doing its job${mean ? ` — ${mean} out of 100 across ${analyses.length} ${analyses.length === 1 ? "job" : "jobs"}` : ""}. More edits will not change the outcome.`,
          ignore: true,
        },
      ],
    };
  }

  /* ----------------------------------------- Applying, hearing nothing --- */
  const verdict =
    mean >= 75
      ? `Your CV matches these jobs well — ${mean} out of 100 across ${analyses.length}. The problem is probably which jobs you are picking, not the CV.`
      : mean < 55
        ? `Your CV is a long way from these jobs — ${mean} out of 100 across ${analyses.length}. That is the problem, and it is fixable.`
        : `Your CV half-matches these jobs — ${mean} out of 100 across ${analyses.length}. There is real ground to make up.`;

  if (worst) {
    steps.push({
      key: "recurring",
      title: `Fix ${worst.skill} first`,
      because: `It was required by ${worst.timesRequired} of the jobs you checked and your CV came up short on ${worst.timesShort} of them${worst.pointsCost >= 1 ? `, costing about ${Math.round(worst.pointsCost)} points each time` : ""}. Fixing it once helps every one of them.`,
      href: "/dashboard",
      cta: "See the recurring gaps",
    });
  }

  if (thinEnough) {
    steps.push({
      key: "numbers",
      title: "Put a number in every line you can",
      because: `${thin} of your ${cv.evidence.bulletCount} lines have no figure in them, so a reader cannot tell how big any of it was. This costs you on every job, not just one.`,
      href: "/profile",
      cta: "See what we read",
    });
  }

  if (mean >= 75) {
    steps.push({
      key: "targeting",
      title: "Apply for more of the same kind of job",
      because: `At ${mean} out of 100 your CV is not what is holding you back. ${sent ? `You have sent ${sent}.` : "Volume is."} The next hour is worth more on new listings than on edits.`,
      href: "/analyze",
      cta: "Check another job",
    });
    steps.push({
      key: "stop-rewriting",
      title: "Stop rewriting your CV",
      because: "At this score, the wording is not the reason you are not hearing back.",
      ignore: true,
    });
  } else if (mean < 55) {
    steps.push({
      key: "aim",
      title: "Check a job one level below the ones you've tried",
      because: `Scoring ${mean} across ${analyses.length} ${analyses.length === 1 ? "job" : "jobs"} usually means the jobs are a reach, not that the CV is bad. One check will tell you which.`,
      href: "/analyze",
      cta: "Check a closer job",
    });
  }

  if (!steps.length) {
    steps.push({
      key: "fallback",
      title: "Check two more jobs you applied for",
      because: `${analyses.length} ${analyses.length === 1 ? "analysis is" : "analyses are"} not enough to see a pattern. Three or four and the same gaps start repeating — that repetition is the answer.`,
      href: "/analyze",
      cta: "Check another job",
    });
  }

  return { verdict, steps };
}
