import type { CvRewrite, ParsedCv, ParsedJob } from "@/lib/types";

/**
 * Deterministic CV rewriting.
 *
 * This is the fallback used when no model is configured, and the safety floor
 * when one is. The rule it enforces is absolute: **never invent a fact**. Where
 * a bullet needs a number to be persuasive, we insert a clearly-marked
 * placeholder and tell the candidate exactly what to supply. We would rather
 * hand back an obviously-incomplete line than a plausible fabrication.
 */

/** Global: a suggested clause may carry more than one placeholder. */
const PLACEHOLDER = /\[[^\]]+\]/g;

/**
 * `note` is a template — `{opener}` is replaced with the phrase we actually
 * matched, so the explanation quotes the candidate's own wording rather than a
 * representative example from the same group.
 */
const WEAK_OPENERS: { re: RegExp; replacement: string; note: string; ask?: string }[] = [
  {
    /*
     * These openers hide what the person did, and only they know what it
     * was. Replacing "helped with" by "Built and maintained" — which this
     * did until 2026-11-12 — upgrades the claim: someone who helped is not
     * someone who built. So the verb becomes a question, not an answer.
     */
    re: /^(worked on|helped with|helped to|assisted with|involved in|participated in)\s+/i,
    replacement: "[What you did: built, designed, ran…] ",
    note: "“{opener}” hides your role. A concrete verb tells the reviewer what you actually did.",
    ask: "the verb for your own part in it — built, designed, ran, tested, led",
  },
  {
    re: /^(responsible for|tasked with|duties included|in charge of)\s+/i,
    replacement: "Owned ",
    note: "“{opener}” describes a job description. Ownership statements describe a person.",
  },
  {
    re: /^(part of a team that|member of a team that|collaborated on)\s+/i,
    replacement: "Contributed to ",
    note: "Team framing is fine, but lead with your contribution — the reviewer is assessing you, not the team.",
  },
  {
    re: /^(used|utilis?zed|leveraged)\s+/i,
    replacement: "Applied ",
    note: "“{opener}” is not an achievement on its own. Name what the tool accomplished.",
  },
];

/**
 * The clause that would make a given bullet land, shaped to the kind of work
 * it describes. Returned as a full clause rather than a bare placeholder so the
 * suggested line is grammatical, not a token stapled to the end of a sentence.
 */
function metricFor(bullet: string): { clause: string; needed: string } {
  const lower = bullet.toLowerCase();

  if (/\blatency|performance|slow(er)?\b|speed|optimis|optimiz/.test(lower)) {
    return {
      clause: ", cutting latency from [before] to [after]",
      needed: "the latency before and after your change",
    };
  }
  if (/\bcost|spend|bill(ing)?\b|infrastructure|cloud/.test(lower)) {
    return {
      clause: ", reducing infrastructure spend by [amount per month]",
      needed: "the infrastructure cost before and after",
    };
  }
  if (/\bmigrat|refactor|rewrite|replatform|upgrade/.test(lower)) {
    return {
      clause: ", covering [scope migrated] with [downtime] of downtime",
      needed: "the size of what you moved, and the downtime it caused",
    };
  }
  if (/\bmentor|hire|onboard|team|coach/.test(lower)) {
    return {
      /* Not "engineers": the same bullet shape comes from every trade. */
      clause: " across a team of [N people]",
      needed: "how many people were involved, and over what period",
    };
  }
  if (/\bapi|endpoint|service|request|traffic|pipeline|queue/.test(lower)) {
    return {
      clause: ", serving [requests per month]",
      needed: "the request or event volume this handled",
    };
  }
  if (/\buser|customer|merchant|client|account/.test(lower)) {
    return {
      clause: ", reaching [how many people]",
      needed: "how many people this reached",
    };
  }
  return {
    clause: ", which [what changed as a result]",
    needed:
      "whatever changed because of this work — a number, a duration, or a behaviour that stopped",
  };
}

/*
 * Numbers written as words count. "Led a team of fourteen" is quantified;
 * treating it as unquantified appended "across a team of [N people]" to a
 * line that already said how many.
 */
const NUMBER_WORD =
  /\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|hundred|hundreds|thousand|thousands|million|millions|dozen|dozens|half)\b/i;

function isQuantified(bullet: string) {
  return /\b\d/.test(bullet) || NUMBER_WORD.test(bullet);
}

/**
 * Pick bullets worth rewriting: unquantified, long enough to matter, and
 * ideally relevant to what this listing asks for.
 */
function selectBullets(cv: ParsedCv, job: ParsedJob, limit: number): string[] {
  const required = job.requirements
    .filter((requirement) => requirement.importance === "required")
    .map((requirement) => requirement.label.toLowerCase());

  const bullets = cv.roles.flatMap((role) => role.bullets);

  return bullets
    .filter((bullet) => bullet.length > 25 && bullet.length < 400)
    .map((bullet) => {
      const lower = bullet.toLowerCase();
      const relevance = required.filter((skill) => lower.includes(skill)).length;
      const weakOpener = WEAK_OPENERS.some((opener) => opener.re.test(bullet)) ? 2 : 0;
      const unquantified = isQuantified(bullet) ? 0 : 3;
      return { bullet, priority: relevance * 2 + weakOpener + unquantified };
    })
    .filter((entry) => entry.priority > 0)
    .sort((a, b) => b.priority - a.priority)
    .slice(0, limit)
    .map((entry) => entry.bullet);
}

export function buildRewrites(cv: ParsedCv, job: ParsedJob, limit = 5): CvRewrite[] {
  return selectBullets(cv, job, limit).map((original) => {
    let recommended = original;
    let why = "";

    const opener = WEAK_OPENERS.find((entry) => entry.re.test(original));
    if (opener) {
      const matched = original.match(opener.re)?.[1]?.trim() ?? "";
      recommended = original.replace(opener.re, opener.replacement);
      // Quote what they actually wrote, capitalised as a sentence opener.
      why = opener.note.replace(
        "{opener}",
        matched.charAt(0).toUpperCase() + matched.slice(1),
      );
    }

    if (!isQuantified(original)) {
      const metric = metricFor(original);
      const clause = metric.clause;
      const needed = opener?.ask ? `${opener.ask}; and ${metric.needed}` : metric.needed;
      // Append rather than restructure — we are not rewriting their claim,
      // only marking where the proof belongs.
      recommended = `${recommended.replace(/[.\s]+$/, "")}${clause}.`;
      why = why
        ? `${why} It also has no measurable outcome, which is what reviewers scan for.`
        : "This says what you did, not what came of it. A number is how a reader judges how big it was.";

      return {
        original,
        recommended,
        why,
        needsInput: true,
        inputNeeded: needed,
      };
    }

    if (!opener) {
      // Already quantified and well-phrased — nothing honest left to suggest.
      return {
        original,
        recommended: original,
        why: "This line already leads with a concrete action and carries a measurable outcome. No change needed.",
        needsInput: false,
        inputNeeded: "",
      };
    }

    return {
      original,
      recommended,
      why,
      needsInput: Boolean(opener.ask),
      inputNeeded: opener.ask ?? "",
    };
  });
}

/**
 * Guard applied to model-generated rewrites.
 *
 * A model may not introduce digits, and may not add capitalised proper nouns,
 * that were not in the original. If it does, we discard its version and keep
 * the deterministic one — a fabricated metric on a CV is a serious harm to the
 * candidate, and silently shipping one is not an acceptable failure mode.
 */
export function rewriteIntroducesFacts(original: string, recommended: string): boolean {
  const strippedRecommendation = recommended.replace(PLACEHOLDER, "");

  const originalNumbers = new Set(original.match(/\d+(?:[.,]\d+)?/g) ?? []);
  const newNumbers = strippedRecommendation.match(/\d+(?:[.,]\d+)?/g) ?? [];
  if (newNumbers.some((value) => !originalNumbers.has(value))) return true;

  const properNoun = /\b[A-Z][a-zA-Z]{2,}\b/g;
  const originalNouns = new Set(
    (original.match(properNoun) ?? []).map((noun) => noun.toLowerCase()),
  );
  const newNouns = (strippedRecommendation.match(properNoun) ?? []).map((noun) =>
    noun.toLowerCase(),
  );

  // Allow a sentence-initial capital that merely changed the opening verb.
  return newNouns.some(
    (noun, index) => index > 0 && !originalNouns.has(noun),
  );
}
