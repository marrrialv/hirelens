import type { AnswerEvaluation, InterviewQuestion } from "@/lib/types";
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

function scoreStructure(answer: string) {
  const present = Object.values(STRUCTURE_MARKERS).filter((pattern) =>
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

function buildFeedback(
  scores: Record<string, number>,
  answer: string,
  question: InterviewQuestion,
): { strengths: string[]; improvements: string[] } {
  const strengths: string[] = [];
  const improvements: string[] = [];
  const words = wordCount(answer);

  if (scores.specificity >= 70)
    strengths.push("You named concrete systems and figures, which makes the answer verifiable.");
  if (scores.structure >= 70)
    strengths.push("The answer has a clear arc — context, what you did, and how it ended.");
  if (scores.technicalDepth >= 70)
    strengths.push("You reasoned about tradeoffs rather than just describing what was built.");
  if (scores.communication >= 75)
    strengths.push("Clear delivery, with little hedging.");
  if (scores.impact >= 70)
    strengths.push("You closed with a result, which is what interviewers write down.");

  if (scores.impact < 60) {
    improvements.push(
      "The answer is clear, but you have not quantified the result. Say what changed after your decision — a number, a duration, or a behaviour that stopped happening.",
    );
  }
  if (scores.specificity < 60) {
    improvements.push(
      "It stays abstract. Name the actual system, the actual constraint, and the actual scale — specificity is what separates a real story from a rehearsed one.",
    );
  }
  if (scores.structure < 60) {
    improvements.push(
      words < 70
        ? "This is too short to land. Give the situation, your decision, and the outcome — roughly 90 seconds spoken."
        : "The shape is hard to follow. Open with one sentence of context, spend most of the answer on what you decided, then close on the result.",
    );
  }
  if (scores.technicalDepth < 60 && question.category !== "behavioural") {
    improvements.push(
      "Go a layer deeper. What did you consider and reject, and why was the thing you chose the right call under your constraints?",
    );
  }
  if (scores.communication < 60) {
    improvements.push(
      "Trim the hedging. Phrases like \"kind of\" and \"I guess\" make firm decisions sound tentative.",
    );
  }

  if (!improvements.length) {
    improvements.push(
      "This is a strong answer. The remaining upside is compression — the same content in less time leaves room for follow-ups.",
    );
  }

  return { strengths: strengths.slice(0, 3), improvements: improvements.slice(0, 3) };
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
    };
  }

  const scores = {
    technicalDepth: Math.round(scoreTechnicalDepth(trimmed, question)),
    specificity: Math.round(scoreSpecificity(trimmed)),
    structure: Math.round(scoreStructure(trimmed)),
    impact: Math.round(scoreImpact(trimmed)),
    communication: Math.round(scoreCommunication(trimmed)),
  };

  // Impact and specificity carry the most weight because they are what
  // interviewers actually recall afterwards.
  const overall = Math.round(
    scores.technicalDepth * 0.22 +
      scores.specificity * 0.24 +
      scores.structure * 0.18 +
      scores.impact * 0.22 +
      scores.communication * 0.14,
  );

  const { strengths, improvements } = buildFeedback(scores, trimmed, question);

  return { overall, scores, strengths, improvements, modelNote: null };
}
