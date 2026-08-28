import type {
  AnswerEvaluation,
  InterviewQuestion,
  PracticeDrill,
  RewriteLine,
} from "@/lib/types";
import { clamp } from "@/lib/utils";

/**
 * Answer evaluation for the interview simulator.
 *
 * The rubric is deterministic and inspectable — the same answer always scores
 * the same, and every sub-score maps to something the candidate can actually
 * change. An LLM is used only to phrase the coaching, never to produce the
 * numbers (see `lib/ai/provider.ts`).
 */

const ACTION_VERBS =
  /\b(built|designed|led|owned|migrated|shipped|scaled|rewrote|debugged|introduced|negotiated|automated|reduced|increased|replaced|architected|instrumented|refactored)\b/gi;

const TRADEOFF_LANGUAGE =
  /\b(tradeoff|trade-off|because|instead of|rather than|the alternative|we chose|we decided|the downside|the risk|constraint|however|whereas|in exchange)\b/gi;

const RESULT_LANGUAGE =
  /\b(resulted in|which meant|the outcome|as a result|after (that|this|the change)|ended up|impact|improved|dropped|went from|reduced .* by|increased .* by)\b/gi;

const STRUCTURE_MARKERS = {
  situation: /\b(at the time|the context|we were|the situation|background|when i was|the team was)\b/i,
  task: /\b(my job|i was responsible|the goal|we needed|the problem was|i was asked|the challenge)\b/i,
  action: /\b(so i|i built|i designed|i led|what i did|my approach|i started by|first,? i)\b/i,
  result: RESULT_LANGUAGE,
};

const HEDGES =
  /\b(kind of|sort of|i guess|maybe|probably|i think maybe|a bit|somewhat|basically|just|like,)\b/gi;

const FILLERS = /\b(um|uh|you know|i mean|so yeah|whatever|stuff like that|and things)\b/gi;

/**
 * Quantity detection tuned for *spoken* answers.
 *
 * People say "about two seconds" and "a hundred and eighty milliseconds", not
 * "2s" and "180ms". Matching only digit-plus-abbreviation form systematically
 * under-credits good answers, which is the worst possible failure for a
 * coaching tool — it would train candidates away from the thing we want.
 */
const NUMBER_WORD =
  "(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion|half|double|triple)";

const UNIT =
  "(?:%|percent|x|ms|milliseconds?|secs?|seconds?|mins?|minutes?|hours?|days?|weeks?|months?|quarters?|years?|k|m|bn|gb|tb|pb|qps|rps|req\\/s|users?|customers?|merchants?|engineers?|developers?|people|teams?|shards?|nodes?|instances?|services?|endpoints?|requests?|transactions?|events?|records?|rows?|tickets?|incidents?)";

const QUANTITY = new RegExp(
  [
    String.raw`\d[\d,.]*\s?${UNIT}\b`,
    String.raw`\$\s?\d[\d,.]*`,
    String.raw`\b${NUMBER_WORD}\s+${UNIT}\b`,
    // "from 2.1 seconds to 180 milliseconds", "from ten to two"
    String.raw`\bfrom\s+[\w.]+\s+(?:\w+\s+)?to\s+[\w.]+`,
    String.raw`\b\d[\d,.]*\s?%`,
  ].join("|"),
  "gi",
);

const PROPER_NOUNS = /\b[A-Z][a-zA-Z]{2,}(?:[A-Z][a-zA-Z]+)?\b/g;

function count(text: string, pattern: RegExp) {
  return (text.match(pattern) ?? []).length;
}

function wordCount(text: string) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function scoreTechnicalDepth(answer: string, question: InterviewQuestion) {
  const words = wordCount(answer);
  const tradeoffs = count(answer, TRADEOFF_LANGUAGE);
  const technicalTerms = new Set(
    (answer.match(/\b(?:api|database|cache|queue|latency|throughput|schema|index|shard|replica|consistency|idempoten\w+|migration|deploy\w*|service|endpoint|concurrency|race|lock|transaction|retry|timeout|monitoring|alert\w*)\b/gi) ?? []).map(
      (term) => term.toLowerCase(),
    ),
  );

  // Depth is reasoning about tradeoffs, not vocabulary density.
  const base =
    Math.min(technicalTerms.size, 8) * 5 +
    Math.min(tradeoffs, 5) * 7 +
    Math.min(words / 25, 6) * 3;

  const categoryAdjustment = question.category === "behavioural" ? 12 : 0;
  return clamp(base + categoryAdjustment, 5, 100);
}

function scoreSpecificity(answer: string) {
  const numbers = count(answer, QUANTITY);
  const nouns = new Set(answer.match(PROPER_NOUNS) ?? []);
  const vague = count(answer, /\b(various|several|some|many|things|stuff|etc\.?|and so on)\b/gi);

  return clamp(
    28 + Math.min(numbers, 4) * 12 + Math.min(nouns.size, 6) * 4 - vague * 6,
    5,
    100,
  );
}

/**
 * A plan has a shape too, and it is not STAR.
 *
 * "What would you do in your first month" cannot contain "at the time" or a
 * measured result, so the STAR markers found nothing and scored a considered,
 * sequenced, well-reasoned plan at 9/100 for structure. These are the markers a
 * good forward-looking answer actually uses: an order, a reason, and a
 * contrast with what it is not doing.
 */
const PLAN_MARKERS = {
  sequence: /\b(first|to start|initially|the first (week|two weeks|month)|then|after that|once i|by the end)\b/i,
  reason: /\b(because|since|the reason|which is why|so that|given that)\b/i,
  contrast: /\b(instead of|rather than|the gap is|what i would not|as opposed to|before)\b/i,
  commitment: /\b(i would|i'd|i plan to|my approach would|i intend)\b/i,
};

function scoreStructure(answer: string, hypothetical = false) {
  const markers = hypothetical ? PLAN_MARKERS : STRUCTURE_MARKERS;
  const present = Object.values(markers).filter((pattern) =>
    pattern.test(answer),
  ).length;
  const sentences = answer.split(/[.!?]+\s/).filter((sentence) => sentence.trim().length > 12);
  const words = wordCount(answer);

  // Very short answers cannot demonstrate structure; very long ones usually
  // lose it.
  const lengthFit = words < 60 ? words / 60 : words > 420 ? Math.max(0.5, 420 / words) : 1;

  return clamp(present * 20 + Math.min(sentences.length, 8) * 3 * lengthFit, 5, 100);
}

function scoreImpact(answer: string) {
  const numbers = count(answer, QUANTITY);
  const results = count(answer, RESULT_LANGUAGE);

  if (numbers === 0 && results === 0) return clamp(18, 5, 100);
  return clamp(22 + Math.min(numbers, 4) * 15 + Math.min(results, 3) * 8, 5, 100);
}

function scoreCommunication(answer: string) {
  const words = wordCount(answer);
  const hedges = count(answer, HEDGES);
  const fillers = count(answer, FILLERS);
  const actions = count(answer, ACTION_VERBS);
  const sentences = answer.split(/[.!?]+\s/).filter((sentence) => sentence.trim().length > 8);
  const averageSentence = sentences.length ? words / sentences.length : words;

  // Penalise both breathless run-ons and staccato fragments.
  const rhythm = averageSentence > 34 ? -12 : averageSentence < 8 ? -8 : 8;

  return clamp(
    62 + rhythm + Math.min(actions, 5) * 4 - hedges * 4 - fillers * 5,
    5,
    100,
  );
}

/* ==================================================================== *
 *  Reading the answer back
 *
 *  Everything below exists to make feedback quote the candidate. The old
 *  version keyed template sentences off score thresholds — "It stays
 *  abstract", "Trim the hedging" — which is true, unarguable, and useless,
 *  because it never says *which* part was abstract or *which* word hedged.
 *  Two different answers scoring 58 got the same paragraph.
 * ==================================================================== */

const STOPWORDS = new Set(
  ("a an the and or but if then than that this these those you your yours i me my we our us they them their it its of in on at to for from with without about into over under again further once here there when where why how all any both each few more most other some such no nor not only own same so too very can will just don should now what which who whom would could may might do does did doing have has had having be been being am is are was were tell walk me give describe talk through time example".split(
    /\s+/,
  ) as string[]).map((w) => w),
);

/** Content words, lowercased and de-duplicated. */
function contentWords(text: string): string[] {
  return [
    ...new Set(
      (text.toLowerCase().match(/[a-z][a-z0-9+#.-]{2,}/g) ?? []).filter(
        (word) => !STOPWORDS.has(word),
      ),
    ),
  ];
}

/**
 * Loose containment: "migrated" answers "migration", "scaling" answers "scale".
 *
 * A strict equality check marked a candidate as ignoring the question whenever
 * they conjugated a verb differently from the interviewer, which is most of the
 * time in real speech.
 */
function mentions(haystack: string[], term: string): boolean {
  const stem = term.length > 5 ? term.slice(0, Math.ceil(term.length * 0.7)) : term;
  return haystack.some((word) => word.startsWith(stem) || term.startsWith(word.slice(0, 5)));
}

/**
 * Did the answer go where the question pointed?
 *
 * This dimension did not exist, and it is the one an interviewer notices first:
 * a fluent, quantified, well-structured answer to a question nobody asked is a
 * failed answer. It scored 80+ before.
 */
function scoreRelevance(
  answer: string,
  question: InterviewQuestion,
): { score: number; unaddressed: string[] } {
  const asked = contentWords(question.question).filter(
    (word) => !FRAMING.has(word),
  );
  const said = contentWords(answer);
  if (!asked.length) return { score: 70, unaddressed: [] };

  const covered = asked.filter((term) => mentions(said, term));
  const missing = asked.filter((term) => !mentions(said, term));
  let ratio = covered.length / asked.length;

  /*
   * Talking about the right material counts as answering.
   *
   * The first version scored word overlap against the question and nothing
   * else, and it accused a genuinely good answer of going off-topic: asked to
   * "walk me through a time you scaled an event streaming pipeline", a
   * candidate who described sharding a Kafka topic and taking it from six
   * hours to forty minutes scored 32, because they never said the words
   * "scaled", "event" or "streaming". They answered in the concrete where the
   * question was asked in the abstract, which is what a good answer does.
   *
   * `yourEvidence` is the CV line this question was generated *from*. An
   * answer that overlaps it is discussing exactly the material the question
   * was about, whatever vocabulary it uses — so that overlap lifts the ratio
   * rather than being ignored.
   */
  if (question.yourEvidence) {
    const evidenceTerms = contentWords(question.yourEvidence).filter((w) => w.length > 4);
    if (evidenceTerms.length) {
      const hit = evidenceTerms.filter((term) => mentions(said, term)).length;
      ratio = Math.max(ratio, hit / evidenceTerms.length);
    }
  }

  return {
    /*
     * Floor of 15 rather than 0: word overlap is evidence, not proof, so it
     * moves the score without owning it.
     */
    score: clamp(Math.round(18 + ratio * 82), 15, 100),
    /*
     * Only reported when the answer looks genuinely adrift. Listing
     * "unaddressed" terms for an answer that covered the topic in its own
     * words is how a coach loses a candidate's trust in one line.
     */
    unaddressed: ratio < 0.4 ? missing.slice(0, 4) : [],
  };
}

/**
 * The interviewer's scaffolding, not the subject.
 *
 * "Walk me through a time you scaled X" is asking about X. Counting "walk",
 * "time" and "hard" as terms the answer must hit measures politeness, not
 * relevance.
 */
const FRAMING = new Set([
  "walk", "tell", "describe", "explain", "share", "hard", "parts", "part",
  "time", "example", "situation", "story", "talk", "took", "take", "approach",
  "handle", "handled", "deal", "dealt", "make", "made", "get", "got", "work",
  "worked", "used", "use", "one", "something", "anything", "someone",
  // Question scaffolding the generator writes: "This role asks for X. What is
  // the closest thing you have actually done?" is asking about X.
  "role", "asks", "ask", "listing", "actually", "really", "thing", "things",
]);

/**
 * Is this question about something that has not happened yet?
 *
 * "What would you need to learn to be productive in your first month?" cannot
 * have a measured outcome, a past result, or a metric — and the rubric was
 * built for past-experience answers, so it marked a genuinely good forward
 * answer down for lacking all three. Measured: a considered, specific,
 * well-reasoned plan scored 28.
 *
 * Grading a hypothetical against evidence it could not contain is the kind of
 * thing that makes a coaching tool feel automated rather than expert, so
 * hypotheticals are weighted differently below.
 */
function isHypothetical(question: InterviewQuestion): boolean {
  return /\b(would you|will you|how would|what would|if you (were|had)|going to|your first (month|week|90 days))\b/i.test(
    question.question,
  );
}

/** The candidate's own words around a match, for quoting back. */
function phraseAround(answer: string, needle: string, radius = 4): string | null {
  const words = answer.split(/\s+/);
  const index = words.findIndex((word) =>
    word.toLowerCase().replace(/[^a-z0-9]/g, "").startsWith(
      needle.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 6),
    ),
  );
  if (index === -1) return null;
  const slice = words.slice(Math.max(0, index - radius), index + radius + 1);
  const text = slice.join(" ").replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9%.]+$/g, "");
  return text.length > 4 ? text : null;
}

/** Every distinct match of a pattern, as the candidate said it. */
function matchesOf(answer: string, pattern: RegExp): string[] {
  return [...new Set((answer.match(pattern) ?? []).map((m) => m.trim()))].filter(Boolean);
}

/**
 * Material this question was built on that the answer never touched.
 *
 * `yourEvidence` and `prepareWith` come from the candidate's own CV — the
 * question exists *because* of them. If the answer never gets near that
 * material, that is the single most actionable thing we can say, and it is a
 * fact about their document rather than a judgement about their story.
 */
function missedOpportunities(answer: string, question: InterviewQuestion): string[] {
  const said = contentWords(answer);
  const out: string[] = [];

  /*
   * The two sources are different misses and read badly worded the same way.
   *
   * `prepareWith` is a role — "Senior Backend Engineer, Northwind Systems".
   * Not saying it does not mean the candidate forgot an achievement; it means
   * the story is floating with no employer attached. `yourEvidence` is the
   * achievement itself, and skipping that is the larger miss.
   */
  const sources: { text: string; kind: "role" | "evidence" }[] = [
    ...(question.prepareWith ? [{ text: question.prepareWith, kind: "role" as const }] : []),
    ...(question.yourEvidence ? [{ text: question.yourEvidence, kind: "evidence" as const }] : []),
  ];

  for (const source of sources) {
    // Advice text, not evidence — it has no facts to miss.
    if (/^you have no direct evidence/i.test(source.text)) continue;

    const terms = contentWords(source.text).filter((word) => word.length > 4);
    if (!terms.length) continue;
    const hit = terms.filter((term) => mentions(said, term)).length;
    if (hit / terms.length >= 0.25) continue;

    // Trailing stop stripped before quoting, or the sentence ends `.”.`
    const clean = source.text
      .replace(/\s+/g, " ")
      .trim()
      .replace(/[.\s]+$/, "")
      .slice(0, 160);

    out.push(
      source.kind === "role"
        ? `You never said where this happened. Anchoring it — “${clean}” — tells the interviewer which of your roles they are hearing about.`
        : `Your CV has this and you did not reach for it: “${clean}”.`,
    );
  }

  if (question.watchOut && !out.length) {
    out.push(
      `The prep note for this question warned: ${question.watchOut.replace(/\s+/g, " ").trim()}`,
    );
  }

  return [...new Set(out)].slice(0, 2);
}

/**
 * Their answer, reordered — never rewritten.
 *
 * Each `yours` line is a sentence they actually said, moved into the slot it
 * belongs in. Each `missing` line is a labelled blank. Nothing is invented,
 * because a suggested answer containing a metric the candidate never earned is
 * a trap: they memorise it, an interviewer asks one follow-up, and it collapses.
 */
function buildRewrite(answer: string, question: InterviewQuestion): RewriteLine[] {
  const sentences = answer
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => wordCount(s) >= 4);

  if (sentences.length < 2) return [];

  const used = new Set<number>();
  const take = (pattern: RegExp): string | null => {
    const index = sentences.findIndex((s, i) => !used.has(i) && pattern.test(s));
    if (index === -1) return null;
    used.add(index);
    return sentences[index];
  };

  const lines: RewriteLine[] = [];
  const push = (text: string | null, missing: string) =>
    lines.push(
      text ? { text, source: "yours" } : { text: missing, source: "missing" },
    );

  push(
    take(STRUCTURE_MARKERS.situation),
    "[One sentence of context: where you were, when, and what the system or team looked like.]",
  );
  push(
    take(STRUCTURE_MARKERS.task),
    "[What you were specifically responsible for — not the team's goal, yours.]",
  );
  push(
    take(STRUCTURE_MARKERS.action) ?? take(ACTION_VERBS),
    "[The decision you made, and the option you rejected to make it.]",
  );
  push(
    take(RESULT_LANGUAGE),
    count(answer, QUANTITY) === 0
      ? "[How it ended, with one number you actually remember — a duration, a percentage, a count.]"
      : "[How it ended — you gave figures, but never said what changed because of them.]",
  );

  // Anything they said that did not fit a slot still belongs to them; drop it
  // rather than pad, so the rewrite stays shorter than the original.
  return lines;
}

/**
 * Drills, aimed at this answer.
 *
 * Ordered by the weakest dimension, and each instruction quotes the answer so
 * the exercise is about their words rather than about the concept.
 */
function buildDrills(
  scores: Record<string, number>,
  answer: string,
  question: InterviewQuestion,
  hypothetical = false,
): PracticeDrill[] {
  const drills: PracticeDrill[] = [];
  const numbers = matchesOf(answer, QUANTITY);
  const hedges = matchesOf(answer, HEDGES);
  const fillers = matchesOf(answer, FILLERS);

  const ranked = Object.entries(scores).sort((a, b) => a[1] - b[1]);

  for (const [dimension] of ranked) {
    if (drills.length >= 3) break;

    // A hypothetical has no outcome to quantify; asking for one is noise.
    if (dimension === "impact" && scores.impact < 65 && !hypothetical) {
      drills.push({
        title: numbers.length ? "Attach the number to a consequence" : "Find three numbers",
        instruction: numbers.length
          ? `You said ${numbers.slice(0, 2).map((n) => `“${n}”`).join(" and ")}. Say the answer again and follow each figure with the words “which meant” — if you cannot finish that sentence, the figure is decoration.`
          : "Say the answer again out loud and force three figures into it: how long it took, how big the thing was, and what moved afterwards. Approximate is fine; vague is not.",
        minutes: 10,
      });
    }

    if (dimension === "specificity" && scores.specificity < 65) {
      drills.push({
        title: "Name the actual things",
        instruction:
          "Record yourself answering again, and every time you hear a generic noun — “the system”, “the service”, “the team” — stop and replace it with its real name and its scale. Do it until you get through once without a generic noun.",
        minutes: 12,
      });
    }

    if (dimension === "structure" && scores.structure < 65) {
      drills.push({
        title: "Four sentences, in order",
        instruction:
          "Write four sentences and nothing more: where you were, what you owned, what you decided, what changed. Then say them out loud from memory. The full answer is those four sentences with detail added — not a different answer.",
        minutes: 15,
      });
    }

    if (dimension === "communication" && scores.communication < 65) {
      const heard = [...hedges, ...fillers].slice(0, 3);
      drills.push({
        title: heard.length ? "Cut these words" : "Slow the delivery down",
        instruction: heard.length
          ? `You used ${heard.map((h) => `“${h.trim()}”`).join(", ")}. Answer again with those words banned. When you feel one coming, pause instead — a silence reads as thinking, a hedge reads as doubt.`
          : "Answer again at three-quarters speed. Long sentences are where firm decisions turn into rambles; a full stop is the cheapest way to sound certain.",
        minutes: 8,
      });
    }

    if (dimension === "technicalDepth" && scores.technicalDepth < 65 && question.category !== "behavioural") {
      drills.push({
        title: "Argue the option you rejected",
        instruction: `Take the approach you did *not* choose and make the strongest case for it out loud for one minute. Then answer “${question.question.slice(0, 70)}${question.question.length > 70 ? "…" : ""}” again — the rejected option belongs in the answer, because choosing is what makes it a decision.`,
        minutes: 10,
      });
    }
  }

  return drills.slice(0, 3);
}

/**
 * Feedback that quotes the candidate.
 *
 * Every line here has to name something in the answer — a figure they gave, a
 * word they hedged with, a term from the question they never reached. Where
 * there is nothing to quote, the line says what is absent rather than
 * describing the abstract quality that is missing.
 */
function buildFeedback(
  scores: Record<string, number>,
  answer: string,
  question: InterviewQuestion,
  relevance: { score: number; unaddressed: string[] },
  hypothetical = false,
): { strengths: string[]; improvements: string[] } {
  const strengths: string[] = [];
  const improvements: string[] = [];
  const words = wordCount(answer);

  const numbers = matchesOf(answer, QUANTITY);
  const tradeoffs = matchesOf(answer, TRADEOFF_LANGUAGE);
  const results = matchesOf(answer, RESULT_LANGUAGE);
  const hedges = matchesOf(answer, HEDGES);
  const fillers = matchesOf(answer, FILLERS);
  const vague = matchesOf(answer, /\b(various|several|some|many|things|stuff|etc\.?|and so on)\b/gi);
  const nouns = [...new Set(answer.match(PROPER_NOUNS) ?? [])];

  const quote = (list: string[], max = 2) =>
    list.slice(0, max).map((item) => `“${item.trim()}”`).join(" and ");

  /* ------------------------------------------------------- Strengths --- */

  if (numbers.length) {
    strengths.push(
      `You gave figures — ${quote(numbers)} — which is what an interviewer writes down.`,
    );
  }
  if (tradeoffs.length && scores.technicalDepth >= 60) {
    strengths.push(
      `You reasoned rather than described: ${quote(tradeoffs)} signals a decision with an alternative behind it.`,
    );
  }
  if (nouns.length >= 3 && scores.specificity >= 60) {
    strengths.push(
      `You named real things — ${quote(nouns, 3)} — so the story is checkable.`,
    );
  }
  if (scores.structure >= 70) {
    const opening = answer.split(/(?<=[.!?])\s+/)[0]?.trim().slice(0, 70);
    strengths.push(
      opening
        ? `The arc holds from the opening — “${opening}${opening.length >= 70 ? "…" : ""}” — through to the outcome.`
        : "The arc holds: context, decision, outcome.",
    );
  }
  if (results.length && scores.impact >= 60) {
    strengths.push(`You closed on a consequence: ${quote(results)}.`);
  }

  /* ---------------------------------------------------- Improvements --- */

  /*
   * Phrased as a prompt, not a verdict.
   *
   * "The answer never gets there" was the old wording, and it fired on an
   * answer that had got there in its own vocabulary. Asserting that someone
   * failed to answer, wrongly, costs more trust than any other line this
   * product can produce — so it now names the terms and lets the candidate
   * judge, and only appears when the answer looks genuinely adrift.
   */
  // 45, not 55: at the higher threshold this nagged answers that had covered
  // the ground in their own words, which is the reading it is least entitled to.
  if (relevance.score < 45 && relevance.unaddressed.length) {
    improvements.push(
      `The question turns on ${quote(relevance.unaddressed, 3)}, and none of that language appears in your answer. If you are answering it in different words, say the interviewer's word once so they know.`,
    );
  }

  if (scores.impact < 60 && !hypothetical) {
    improvements.push(
      numbers.length
        ? `You gave ${quote(numbers)} but never said what changed because of them. A figure without a consequence is scene-setting, not impact.`
        : "Nothing in this answer says how it ended. Name one thing that was different afterwards — a time, a rate, a problem that stopped recurring.",
    );
  }

  if (scores.specificity < 60) {
    improvements.push(
      vague.length
        ? `${quote(vague)} is where it goes abstract. Replace each with the actual name and the actual size.`
        : nouns.length
          ? `You named ${quote(nouns, 2)}, but not the scale around ${nouns.length > 1 ? "them" : "it"} — how big, how many, how long.`
          : "Nothing here is named. The system, the constraint and the scale are all generic, which makes a real story sound rehearsed.",
    );
  }

  if (scores.structure < 60) {
    improvements.push(
      words < 70
        ? `At ${words} words this is too short to land. Aim for roughly 90 seconds spoken: situation, your decision, the outcome.`
        : `At ${words} words the shape is hard to follow. One sentence of context, most of the answer on what you decided, then the result.`,
    );
  }

  if (scores.technicalDepth < 60 && question.category !== "behavioural") {
    improvements.push(
      /*
       * Two different notes, because "you never said what you rejected" is
       * false whenever the answer contains "the alternative". Claiming an
       * absence that is visibly present is worse than saying nothing.
       */
      tradeoffs.length
        ? `${quote(tradeoffs)} points at a decision — carry it further. What would have broken if you had chosen the other way?`
        : "There is no decision visible here, only what was built. Say what you considered and rejected, and what made the choice right under your constraints.",
    );
  }

  if (scores.communication < 60) {
    const heard = [...hedges, ...fillers];
    improvements.push(
      heard.length
        ? `${quote(heard, 3)} — ${heard.length} ${heard.length === 1 ? "hedge" : "hedges"} in ${words} words. They make firm decisions sound tentative.`
        : "The delivery runs on. Shorter sentences read as more certain than long ones.",
    );
  }

  if (!improvements.length) {
    improvements.push(
      `This holds up. The remaining upside is compression — ${words} words of this quality in two-thirds the time leaves room for the follow-up.`,
    );
  }

  return { strengths: strengths.slice(0, 3), improvements: improvements.slice(0, 3) };
}

/**
 * The probe a real interviewer would push on next.
 *
 * The question's `followUps` are authored alongside it and tied to the listing,
 * so this chooses between them rather than writing one — nothing here invents a
 * question. What makes it feel like an interview is *which* one gets asked: the
 * probe is picked to press on the dimension the answer was thinnest in, which
 * is what an interviewer does with a gap they just heard.
 *
 * Returns null for a strong answer. An interviewer who has been convinced moves
 * on, and a simulator that always digs teaches candidates that a good answer and
 * a poor one look the same from the outside.
 */
export function pickFollowUp(
  question: InterviewQuestion,
  evaluation: AnswerEvaluation,
): string | null {
  if (!question.followUps.length) return null;
  if (evaluation.overall === 0) return null;
  if (evaluation.overall >= 72) return null;

  const weakest = Object.entries(evaluation.scores).sort((a, b) => a[1] - b[1])[0]?.[0];

  /*
   * Match the probe to the gap by what it asks about. These patterns describe
   * the follow-ups the question generator actually writes — "How did you know
   * it was working?" is an impact probe, "What did you give up?" a tradeoff one.
   */
  const wanted: Record<string, RegExp> = {
    impact: /how did you know|turn out|six months|measure|working/i,
    technicalDepth: /differently|give up|instead|rebuilt|alternative|trade/i,
    specificity: /which|what exactly|how big|how many|name/i,
    structure: /walk|step|order|first/i,
    communication: /shorter|summar|one sentence/i,
  };

  const preferred = weakest ? wanted[weakest] : undefined;
  const match = preferred
    ? question.followUps.find((probe) => preferred.test(probe))
    : undefined;

  return match ?? question.followUps[0];
}

export function evaluateAnswer(
  question: InterviewQuestion,
  answer: string,
): AnswerEvaluation {
  const trimmed = answer.trim();

  if (wordCount(trimmed) < 12) {
    return {
      overall: 0,
      scores: {
        technicalDepth: 0,
        specificity: 0,
        structure: 0,
        impact: 0,
        communication: 0,
      },
      strengths: [],
      improvements: [
        "There is not enough here to assess. Aim for roughly 90 seconds of spoken answer — context, decision, outcome.",
      ],
      modelNote: null,
      relevance: 0,
      unaddressed: [],
      missedOpportunities: [],
      improvedAnswer: [],
      drills: [],
    };
  }

  const hypothetical = isHypothetical(question);

  const scores = {
    technicalDepth: Math.round(scoreTechnicalDepth(trimmed, question)),
    specificity: Math.round(scoreSpecificity(trimmed)),
    structure: Math.round(scoreStructure(trimmed, hypothetical)),
    impact: Math.round(scoreImpact(trimmed)),
    communication: Math.round(scoreCommunication(trimmed)),
  };

  const relevance = scoreRelevance(trimmed, question);

  /*
   * Relevance gates the total rather than joining it as a sixth weight.
   *
   * An answer to a different question is not 80% of an answer, however well it
   * is delivered — and the additive version scored exactly that, because the
   * other five dimensions measure craft and craft survives being off-topic.
   * Multiplying keeps a good answer good and collapses a fluent non-answer,
   * which is what an interviewer actually does with it.
   *
   * The factor floors at 0.55 rather than 0, because word overlap is evidence
   * and not proof — see `scoreRelevance`. A wrong reading of relevance should
   * cost a candidate points, never their whole result.
   */
  /*
   * A hypothetical is graded on reasoning, not on results it cannot have.
   *
   * `impact` measures a measured outcome, and "what would you do in your first
   * month" has none by construction. Leaving its 0.22 weight in place capped a
   * strong forward-looking answer at roughly a third of the marks — the answer
   * quoted in tests/interview-report scored 28 while being specific, reasoned
   * and well-shaped. That weight moves to depth and structure, which is what
   * the question is actually testing.
   */
  const craft = hypothetical
    ? scores.technicalDepth * 0.34 +
      scores.specificity * 0.24 +
      scores.structure * 0.26 +
      scores.communication * 0.16
    : scores.technicalDepth * 0.22 +
      scores.specificity * 0.24 +
      scores.structure * 0.18 +
      scores.impact * 0.22 +
      scores.communication * 0.14;

  const relevanceFactor = 0.55 + 0.45 * (relevance.score / 100);
  const overall = Math.round(craft * relevanceFactor);

  const { strengths, improvements } = buildFeedback(
    scores,
    trimmed,
    question,
    relevance,
    hypothetical,
  );

  return {
    overall,
    scores,
    strengths,
    improvements,
    modelNote: null,
    relevance: relevance.score,
    unaddressed: relevance.unaddressed,
    missedOpportunities: missedOpportunities(trimmed, question),
    improvedAnswer: buildRewrite(trimmed, question),
    drills: buildDrills(scores, trimmed, question, hypothetical),
  };
}
