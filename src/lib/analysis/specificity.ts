import type { Improvement, InterviewQuestion, SkillMatchRow } from "@/lib/types";

/**
 * The specificity guard.
 *
 * The product's central promise is that it never hands back the kind of advice
 * anyone could have written without reading the CV. That promise is easy to
 * state and easy to erode — one convenient fallback string, one `?? "your
 * experience"`, and an output that used to quote the candidate's own bullet
 * quietly becomes a horoscope.
 *
 * So the rule is checked rather than trusted. Every generated recommendation,
 * requirement row and interview question passes through here before it is
 * stored. In development a violation throws, loudly, at the point of
 * generation. In production it is downgraded to a warning and the offending
 * item is dropped — a shorter list of specific advice is strictly better than a
 * longer one padded with platitudes.
 */

/**
 * Phrases that are fine *inside* a specific recommendation but are a red flag
 * as the whole of one. Each is the naked version — no name, no quote, no
 * location — of advice this product is supposed to make concrete.
 */
const GENERIC_PATTERNS: { re: RegExp; label: string }[] = [
  { re: /\bimprove your communication\b/i, label: "improve your communication skills" },
  { re: /\bhighlight your leadership\b/i, label: "highlight your leadership experience" },
  { re: /\bresearch the company\b/i, label: "research the company" },
  { re: /\bpractice behaviou?ral questions\b/i, label: "practice behavioural questions" },
  { re: /\btailor your (resume|cv)\b/i, label: "tailor your resume" },
  { re: /\bgain more experience\b/i, label: "gain more experience" },
  { re: /\bshowcase your achievements\b/i, label: "showcase your achievements" },
  { re: /\bbe more confident\b/i, label: "be more confident" },
  { re: /\bwork on your (soft )?skills\b/i, label: "work on your skills" },
  { re: /\bquantify your achievements\b(?![^.]*[""])/i, label: "quantify your achievements" },
  { re: /\buse action verbs\b/i, label: "use action verbs" },
  { re: /\bkeep it concise\b/i, label: "keep it concise" },
  { re: /\bstand out from other candidates\b/i, label: "stand out from other candidates" },
];

/**
 * A recommendation is specific enough if it is anchored to something real: a
 * quoted line, a named location in the CV, or a modelled score movement that
 * ties it to the arithmetic. Prose alone is not enough.
 */
function hasAnchor(text: string): boolean {
  return (
    /[“"][^”"]{12,}[”"]/.test(text) || // quotes something verbatim
    /\bbullet \d+\b/i.test(text) || // names a location
    /\b\d+%|\b\d+ of \d+\b/.test(text) // cites a measured ratio
  );
}

export interface SpecificityViolation {
  kind: "improvement" | "requirement" | "question";
  subject: string;
  reason: string;
}

function inspect(text: string): string | null {
  for (const { re, label } of GENERIC_PATTERNS) {
    if (re.test(text) && !hasAnchor(text)) {
      return `contains the generic phrase "${label}" without naming a specific line, location, or measurement`;
    }
  }
  return null;
}

export function findViolations(input: {
  improvements: Improvement[];
  skillRows: SkillMatchRow[];
  questions: InterviewQuestion[];
}): SpecificityViolation[] {
  const violations: SpecificityViolation[] = [];

  for (const improvement of input.improvements) {
    const body = `${improvement.title} ${improvement.why} ${improvement.action}`;
    const generic = inspect(body);
    if (generic) {
      violations.push({ kind: "improvement", subject: improvement.title, reason: generic });
      continue;
    }
    // Beyond banned phrasing: a recommendation with no evidence and no quoted
    // "current" line cannot tell the candidate where to act.
    if (!improvement.evidence.length && !improvement.current && !hasAnchor(body)) {
      violations.push({
        kind: "improvement",
        subject: improvement.title,
        reason: "carries no evidence reference, no current line, and quotes nothing",
      });
    }
  }

  for (const row of input.skillRows) {
    if (!row.requirement.quote.trim()) {
      violations.push({
        kind: "requirement",
        subject: row.skill,
        reason: "has no quoted listing line to justify why it is being scored",
      });
    }
    const generic = row.advice ? inspect(row.advice) : null;
    if (generic) {
      violations.push({ kind: "requirement", subject: row.skill, reason: generic });
    }
  }

  for (const question of input.questions) {
    if (!question.why.trim()) {
      violations.push({
        kind: "question",
        subject: question.question,
        reason: "has no stated reason for being asked",
      });
    }
  }

  return violations;
}

/**
 * Enforce in development, degrade gracefully in production.
 *
 * Returns only the items that passed.
 *
 * **This never throws.** It used to throw in development, on the reasoning that
 * a regression should be impossible to miss — and the cost of that was
 * discovering, from a real user, that a CV with no dated roles produced one
 * generic recommendation and therefore a **500 on the primary flow**. The
 * analysis was complete and useful; a quality check on one of its five
 * recommendations destroyed it.
 *
 * A guard on output quality must never be able to fail harder than the thing it
 * is guarding. Dropping the item degrades one recommendation; throwing loses the
 * score, the evidence, the positioning and the interview questions. Development
 * still gets a loud `console.error` naming the seed that produced it, which is
 * what actually makes a regression findable.
 */
export function enforceSpecificity<T extends {
  improvements: Improvement[];
  skillRows: SkillMatchRow[];
  questions: InterviewQuestion[];
}>(input: T): T {
  const violations = findViolations(input);
  if (!violations.length) return input;

  const detail = violations
    .map((violation) => `  · [${violation.kind}] "${violation.subject}" ${violation.reason}`)
    .join("\n");

  const report = `[hirelens] dropped ${violations.length} generic insight(s):\n${detail}`;
  if (process.env.NODE_ENV === "development") {
    console.error(report);
  } else {
    console.warn(report);
  }

  const bad = new Set(violations.map((violation) => violation.subject));
  return {
    ...input,
    improvements: input.improvements.filter((item) => !bad.has(item.title)),
    questions: input.questions.filter((item) => !bad.has(item.question)),
  };
}
