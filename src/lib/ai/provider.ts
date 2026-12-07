import "server-only";
import { reportError } from "@/lib/observability";
import type Anthropic from "@anthropic-ai/sdk";

/**
 * The narrative layer.
 *
 * HireLens deliberately does *not* ask a model for the score. Parsing,
 * comparison and scoring are deterministic code (`lib/parsing`, `lib/scoring`)
 * so the number is reproducible and explainable. A model is used only for the
 * last mile — turning a structured result into language a person wants to read.
 *
 * Everything here is optional. With no API key configured the product is fully
 * functional; callers get `null` and fall back to the deterministic copy that
 * the scoring engine already produced.
 */

/*
 * Claude Opus 5.5: the current Opus, and cheaper per token than the Opus 5 it
 * replaces ($4/$20 per million against $5/$25). Thinking cannot be turned off
 * on it; `effort: "low"` below is the control, and its default would be
 * "medium", so it is set explicitly.
 */
const MODEL = "claude-opus-5-5";

/*
 * Server-side refusal fallbacks. A request a safety classifier declines is
 * re-run on a fallback model inside the same call instead of failing — the
 * caller would otherwise drop to deterministic copy for a request that was
 * never harmful (a CV mentioning security clearances, say).
 */
const FALLBACK_BETA = "server-side-fallback-2026-07-01";

let clientPromise: Promise<Anthropic | null> | null = null;

/**
 * The per-request timeout, in milliseconds.
 *
 * `/api/analyze` declares `maxDuration = 60`, and the SDK's default timeout is
 * ten minutes. A slow model call therefore could not fail gracefully: it held
 * the request open until the platform killed the whole route at sixty seconds,
 * and the user watched a minute of loading stages resolve into a generic server
 * error.
 *
 * Twenty seconds sits well inside that budget, so a slow call degrades to the
 * deterministic copy — which is the entire reason the fallback exists — instead
 * of taking the analysis down with it. Two retries can still fit.
 */
const TIMEOUT_MS = 20_000;

function getClient(): Promise<Anthropic | null> {
  if (!process.env.ANTHROPIC_API_KEY) return Promise.resolve(null);
  clientPromise ??= import("@anthropic-ai/sdk").then(
    (mod) => new mod.default({ maxRetries: 2, timeout: TIMEOUT_MS }),
  );
  return clientPromise;
}

export function isModelConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

interface GenerateOptions<T> {
  system: string;
  prompt: string;
  schema: Record<string, unknown>;
  /** Runtime guard — the schema constrains shape, this constrains meaning. */
  validate: (value: unknown) => T | null;
}

/**
 * Single structured call. Returns `null` on any failure — a missing key, a
 * refusal, a timeout, a malformed payload. Callers must always have a
 * deterministic fallback, so a degraded narrative never becomes a broken page.
 */
async function generate<T>({
  system,
  prompt,
  schema,
  validate,
}: GenerateOptions<T>): Promise<T | null> {
  const client = await getClient();
  if (!client) return null;

  try {
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      betas: [FALLBACK_BETA],
      fallbacks: "default",
      system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
      /*
       * Low effort, deliberately.
       *
       * These are three short phrasing tasks — a two-sentence verdict, a bullet
       * rewrite, one coaching line — and the reasoning behind each has already
       * been done by the scoring engine. Thinking is on by default on this
       * model, so without saying otherwise every analysis paid for deliberation
       * it did not need, in latency and in tokens, three times over.
       */
      output_config: { format: { type: "json_schema", schema }, effort: "low" },
      messages: [{ role: "user", content: prompt }],
    });

    // Safety classifiers can decline before any content is produced.
    if (response.stop_reason === "refusal") return null;

    const text = response.content.find((block) => block.type === "text");
    if (!text || text.type !== "text") return null;

    return validate(JSON.parse(text.text));
  } catch (error) {
    // Narrative enrichment is never load-bearing — the caller falls back to
    // deterministic copy. But "silently" was too silent: a key that stopped
    // working or a provider outage produced a page that was subtly worse and
    // no record anywhere. It is reported, without the prompt.
    reportError("ai", error, { model: MODEL, task: schema.title ?? "structured" });
    return null;
  }
}

/* ------------------------------------------------------------- Verdict --- */

const VERDICT_SYSTEM = `You write the one-paragraph verdict at the top of a job-application analysis.

Rules, without exception:
- Work only from the structured findings you are given. Never introduce a skill, employer, number, or credential that is not present in them.
- Never state or imply a probability of being hired, and never claim knowledge of what a specific recruiter or company will do.
- Never reference age, gender, race, nationality, religion, disability, or any other protected characteristic, and never infer them.
- Address the candidate as "you". Be direct and specific. No hype, no encouragement-for-its-own-sake, no filler openers.
- Two to three sentences. Say where they stand, then name the specific thing holding them back.`;

const VERDICT_SCHEMA = {
  type: "object",
  properties: { verdict: { type: "string" } },
  required: ["verdict"],
  additionalProperties: false,
};

export interface VerdictInput {
  role: string;
  company: string;
  score: number;
  band: string;
  strengths: string[];
  gaps: string[];
  topImprovement: string | null;
}

/*
 * No percentile, deliberately. It used to be passed as "stronger than
 * approximately N% of" a cohort — but N is a curve applied to the score
 * itself and the cohort is generated, not people. Given that line, a model
 * will tell someone they beat 63% of applicants, which is a claim about other
 * candidates that nothing measured. tests/numbers-report.ts keeps it out.
 */
export async function writeVerdict(input: VerdictInput): Promise<string | null> {
  return generate<string>({
    system: VERDICT_SYSTEM,
    prompt: [
      `Role: ${input.role} at ${input.company}`,
      `Evidence coverage: ${input.score}/100 (${input.band}) — how much of what this listing asks for the CV shows, not a chance of being hired`,
      "",
      "Strengths found:",
      ...input.strengths.map((strength) => `- ${strength}`),
      "",
      "Gaps found:",
      ...input.gaps.map((gap) => `- ${gap}`),
      "",
      input.topImprovement ? `Highest-impact change available: ${input.topImprovement}` : "",
    ]
      .filter(Boolean)
      .join("\n"),
    schema: VERDICT_SCHEMA,
    validate: (value) => {
      const verdict = (value as { verdict?: unknown })?.verdict;
      return typeof verdict === "string" && verdict.trim().length > 20
        ? verdict.trim()
        : null;
    },
  });
}

/* ------------------------------------------------------- CV rewriting --- */

const REWRITE_SYSTEM = `You rewrite individual CV bullet points to be more effective.

Absolute constraints — violating any of these makes the output unusable:
- You may ONLY use facts present in the original bullet. Never invent metrics, company names, technologies, team sizes, dates, or outcomes.
- If the original contains no measurable outcome, do NOT fabricate one. Instead, sharpen the verb and the specificity of what was done, and set "needsInput" to true with a short note naming the figure the candidate should supply themselves.
- Preserve the candidate's voice and register. This is an edit, not a rewrite from scratch.
- One sentence. No trailing period style changes. No emoji.

Also produce a one-sentence "why" explaining what the change does for a reviewer.`;

const REWRITE_SCHEMA = {
  type: "object",
  properties: {
    suggestions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          original: { type: "string" },
          recommended: { type: "string" },
          why: { type: "string" },
          needsInput: { type: "boolean" },
          inputNeeded: { type: "string" },
        },
        required: ["original", "recommended", "why", "needsInput", "inputNeeded"],
        additionalProperties: false,
      },
    },
  },
  required: ["suggestions"],
  additionalProperties: false,
};

export interface RewriteSuggestion {
  original: string;
  recommended: string;
  why: string;
  needsInput: boolean;
  inputNeeded: string;
}

export async function rewriteBullets(
  bullets: string[],
  targetRole: string,
  requiredSkills: string[],
): Promise<RewriteSuggestion[] | null> {
  if (!bullets.length) return null;

  return generate<RewriteSuggestion[]>({
    system: REWRITE_SYSTEM,
    prompt: [
      `Target role: ${targetRole}`,
      `Skills this listing requires: ${requiredSkills.join(", ") || "not specified"}`,
      "",
      "Rewrite each of these bullets:",
      ...bullets.map((bullet, index) => `${index + 1}. ${bullet}`),
    ].join("\n"),
    schema: REWRITE_SCHEMA,
    validate: (value) => {
      const suggestions = (value as { suggestions?: unknown })?.suggestions;
      if (!Array.isArray(suggestions)) return null;
      const clean = suggestions.filter(
        (item): item is RewriteSuggestion =>
          typeof item?.original === "string" &&
          typeof item?.recommended === "string" &&
          typeof item?.why === "string",
      );
      return clean.length ? clean : null;
    },
  });
}

/* --------------------------------------------- Interview answer coaching --- */

const COACH_SYSTEM = `You are an interview coach giving feedback on one spoken answer.

You are given a rubric score that has already been computed. Do not dispute it, restate it, or produce your own numbers — your job is the coaching sentence that sits underneath it.

Rules:
- One or two sentences, addressed to the candidate as "you".
- Point at the single most valuable change to this specific answer. Be concrete about what to add or cut.
- Never invent details about their experience. If the answer lacks something, ask for it rather than assuming it.
- No praise sandwiches, no generic encouragement.`;

const COACH_SCHEMA = {
  type: "object",
  properties: { note: { type: "string" } },
  required: ["note"],
  additionalProperties: false,
};

export async function coachAnswer(
  question: string,
  answer: string,
  scores: Record<string, number>,
): Promise<string | null> {
  return generate<string>({
    system: COACH_SYSTEM,
    prompt: [
      `Question asked: ${question}`,
      "",
      `Their answer: ${answer}`,
      "",
      `Rubric scores (0-100): ${Object.entries(scores)
        .map(([key, value]) => `${key} ${value}`)
        .join(", ")}`,
    ].join("\n"),
    schema: COACH_SCHEMA,
    validate: (value) => {
      const note = (value as { note?: unknown })?.note;
      return typeof note === "string" && note.trim().length > 10 ? note.trim() : null;
    },
  });
}
