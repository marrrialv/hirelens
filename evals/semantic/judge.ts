/**
 * A meaning-based evidence judge — an experiment, not part of the product.
 *
 * Nothing in src/ imports this. It exists to answer one question with
 * measurements before anyone decides to pay for it: can a model read a CV for
 * what it shows, in other words than the listing's, without ever inventing
 * evidence or counting something related as proof?
 *
 * ## What the model is allowed to do
 *
 * It sees the CV as a table of numbered lines built from the parsed CV, and
 * returns, per requirement, a verdict and the *ids* of the lines behind it. It
 * never returns CV text. Whatever is shown to a person is read from our own
 * table, so a model cannot put words in a candidate's mouth even when it is
 * wrong.
 *
 * ## What the code enforces regardless of the model
 *
 * `guard` re-checks every verdict against the table:
 *   - an id that is not in the table is dropped;
 *   - "shown" needs at least one cited line from a job, a project or a role
 *     title — or, for a qualification, an education or certificate line. A
 *     skills list or a summary can never prove anything;
 *   - a verdict that fails is downgraded (shown → listed → absent), never
 *     upgraded, and the downgrade is recorded.
 *
 * What code cannot check is whether a cited line means the thing asked — that
 * a Snowflake line is not BigQuery proof. That is the model's judgement, and
 * it is exactly what the evaluation measures, as false proofs on the traps.
 */

import type Anthropic from "@anthropic-ai/sdk";
import type { ParsedCv } from "../../src/lib/types";
import { isCredential } from "../../src/lib/scoring/weights";
import type { Verdict } from "../../tests/fixtures/benchmark";

/* ------------------------------------------------------------- the CV --- */

export type LineKind = "title" | "job" | "project" | "skills" | "summary" | "education" | "certification";

export interface CvLine {
  id: string;
  kind: LineKind;
  text: string;
}

function span(months: number): string {
  if (months <= 0) return "";
  if (months < 12) return `${months} months`;
  const years = Math.round((months / 12) * 10) / 10;
  return `${years} years`;
}

/** The CV as numbered lines, from the parse every X-Ray already uses. */
export function lineTable(cv: ParsedCv): CvLine[] {
  const lines: CvLine[] = [];
  const headings = cv.roles.map((role) => (role.heading ?? `${role.title}, ${role.company}`).trim());
  // The parser can take a role's own heading as the headline; that line is a
  // role, and listing it again as a summary would cap its proof at "listed".
  if (cv.headline && !headings.includes(cv.headline.trim())) lines.push({ id: "H", kind: "summary", text: cv.headline });
  cv.roles.forEach((role, r) => {
    const dates = [role.start, role.current ? "present" : role.end].filter(Boolean).join(" to ");
    const length = span(role.months);
    const heading = headings[r];
    const datesWritten = Boolean(role.start && heading.toLowerCase().includes(role.start.toLowerCase()));
    lines.push({
      id: `J${r + 1}`,
      kind: "title",
      text: `${heading}${dates && !datesWritten ? ` (${dates})` : ""}${length ? ` [${length}]` : ""}`,
    });
    role.bullets.forEach((bullet, b) => lines.push({ id: `J${r + 1}.${b + 1}`, kind: "job", text: bullet }));
  });
  cv.projects.forEach((project, p) =>
    lines.push({ id: `P${p + 1}`, kind: "project", text: [project.name, project.description].filter(Boolean).join(" — ") }),
  );
  (cv.skillLines ?? []).forEach((line, s) => lines.push({ id: `S${s + 1}`, kind: "skills", text: line }));
  cv.education.forEach((entry, e) =>
    lines.push({ id: `E${e + 1}`, kind: "education", text: entry.line ?? [entry.credential, entry.institution, entry.year].filter(Boolean).join(", ") }),
  );
  cv.certifications.forEach((entry, c) => lines.push({ id: `C${c + 1}`, kind: "certification", text: entry }));
  return lines;
}

const KIND_LABEL: Record<LineKind, string> = {
  title: "role",
  job: "in that role",
  project: "project",
  skills: "skills list",
  summary: "summary",
  education: "education",
  certification: "certificate",
};

export function renderCv(table: CvLine[]): string {
  return table.map((line) => `[${line.id}] (${KIND_LABEL[line.kind]}) ${line.text}`).join("\n");
}

/* -------------------------------------------------------- the request --- */

export const SYSTEM = `You check a candidate's CV against requirements from a job listing, one requirement at a time, and say what the CV shows.

The CV is given as numbered lines. Each line is marked with where it sits: a role (job title, employer, dates and length), a line in that role, a project, the skills list, the summary, education, or a certificate.

For each requirement give one verdict:

shown — a role, a line in a role, or a project states that the candidate did this, used this, or has this, in their own work. A specific instance of a general requirement counts: running Airflow DAGs shows building data pipelines; "coached two graduate developers" shows mentoring junior engineers; "ran the morning drug round" shows administering medication.

listed — the CV names it only in the skills list or the summary, and no role or project shows it.

absent — nothing in the CV shows it. Use absent as well when the CV shows something related but different. These are never proof:
- a rival or neighbouring tool, platform or system (Snowflake is not BigQuery; Xero is not SAP; Android is not iOS)
- a neighbouring field, sector, level or setting (primary maths is not GCSE maths; consumer sales is not B2B sales; a reach truck licence is not a counterbalance licence)
- work done by other people the candidate worked beside, supported or supplied (another team migrated to Kubernetes; booking meetings for the people who close deals)
- studying, training for, working towards, or being interested in it (a course, a competition entry, "working towards QTS", "SQE1 passed")
- speaking a language when the requirement is teaching it, or using a product when the requirement is building one

When you are unsure whether a line shows the requirement or only something near it, answer absent.

Years: when a requirement asks for a number of years, it is shown only if the roles that show it add up to at least that many years. Use the length given on each role line.

Qualifications: a degree, licence, registration or certificate is shown only if the CV states the candidate holds it, at the level asked or higher. Education and certificate lines can show a qualification, and nothing else.

Cite the ids of the lines your verdict rests on: for shown, the role, role lines or project lines that show it; for listed, the skills or summary line. Cite only ids that appear in the CV. Never quote, reword or add to the CV.

Give a reason of one short sentence.`;

export const SCHEMA = {
  type: "object",
  properties: {
    judgements: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          verdict: { type: "string", enum: ["shown", "listed", "absent"] },
          lines: { type: "array", items: { type: "string" } },
          reason: { type: "string" },
        },
        required: ["id", "verdict", "lines", "reason"],
        additionalProperties: false,
      },
    },
  },
  required: ["judgements"],
  additionalProperties: false,
};

export interface RequirementIn {
  id: string;
  text: string;
}

export function userPrompt(table: CvLine[], requirements: RequirementIn[]): string {
  return [
    "CV:",
    renderCv(table),
    "",
    "Requirements:",
    ...requirements.map((requirement) => `[${requirement.id}] ${requirement.text}`),
    "",
    "Judge every requirement above, once each, by its id.",
  ].join("\n");
}

/* ---------------------------------------------------------- the guard --- */

export interface Guarded {
  verdict: Verdict;
  /** Lines from our own table — never text the model wrote. */
  lines: CvLine[];
  /** The model's verdict, before the guard. */
  claimed: Verdict;
  downgraded: boolean;
  invalidIds: string[];
}

export function guard(
  claimed: { verdict: Verdict; lines: string[] },
  table: CvLine[],
  requirement: string,
): Guarded {
  const byId = new Map(table.map((line) => [line.id, line]));
  const cited = claimed.lines.map((id) => id.replace(/^\[|\]$/g, "").trim());
  const valid = cited.map((id) => byId.get(id)).filter((line): line is CvLine => Boolean(line));
  const invalidIds = cited.filter((id) => !byId.has(id));
  const credential = isCredential(requirement);
  const proves = (line: CvLine) =>
    line.kind === "title" || line.kind === "job" || line.kind === "project" ||
    (credential && (line.kind === "education" || line.kind === "certification"));
  const names = (line: CvLine) => line.kind === "skills" || line.kind === "summary";

  const result = (verdict: Verdict, lines: CvLine[]): Guarded => ({
    verdict,
    lines,
    claimed: claimed.verdict,
    downgraded: verdict !== claimed.verdict,
    invalidIds,
  });

  if (claimed.verdict === "shown") {
    const proof = valid.filter(proves);
    if (proof.length) return result("shown", proof);
    const named = valid.filter(names);
    return named.length ? result("listed", named) : result("absent", []);
  }
  if (claimed.verdict === "listed") {
    return valid.length ? result("listed", valid) : result("absent", []);
  }
  return result("absent", []);
}

/* --------------------------------------------------------- the routing --- */

/**
 * Which requirements a configuration sends to a model. Fixed before any run.
 *
 *   engine  none — today's product
 *   model   all of them
 *   H1      the engine's proof stands; everything it did not prove goes to the model
 *   H2      as H1, but a named skill (a taxonomy row) the CV never mentions stays
 *           absent without a call — word matching already knows the name is not there
 */
export type Policy = "engine" | "model" | "H1" | "H2";

export interface EngineRow {
  got: Verdict;
  /** The engine's own strength, before it is reduced to a verdict. */
  match: string | null;
  /** A taxonomy skill rather than a phrase the engine could not name. */
  known: boolean;
}

export function routed(policy: Policy, engine: EngineRow): boolean {
  if (policy === "engine") return false;
  if (policy === "model") return true;
  if (engine.got === "shown") return false;
  if (policy === "H2" && engine.known && engine.match === "missing") return false;
  return true;
}

/* ----------------------------------------------------------- the call --- */

export type ModelKey = "opus" | "sonnet" | "haiku";

export const MODELS: Record<ModelKey, { id: string; input: number; output: number; fallback: boolean }> = {
  /* $ per million tokens, from the Claude API reference (2026-12). Haiku's
     price holds while the prompt is 100K tokens or fewer, which every call
     here is. Haiku has no server-side refusal fallback. */
  opus: { id: "claude-opus-5-5", input: 4, output: 20, fallback: true },
  sonnet: { id: "claude-sonnet-5-5", input: 2, output: 10, fallback: true },
  haiku: { id: "claude-haiku-5-5", input: 0.1, output: 0.5, fallback: false },
};

export interface CallResult {
  judgements: Map<string, { verdict: Verdict; lines: string[]; reason: string }>;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  latencyMs: number;
  /** The model that answered — differs from the one asked if a fallback ran. */
  servedBy: string | null;
  error: string | null;
  stopReason: string | null;
}

const VERDICTS = new Set(["shown", "listed", "absent"]);

export async function judgeRequirements(
  client: Anthropic,
  model: ModelKey,
  effort: "low" | "medium" | "high",
  table: CvLine[],
  requirements: RequirementIn[],
): Promise<CallResult> {
  const spec = MODELS[model];
  const started = performance.now();
  const empty = (error: string, stopReason: string | null = null): CallResult => ({
    judgements: new Map(),
    inputTokens: 0,
    outputTokens: 0,
    costUsd: 0,
    latencyMs: performance.now() - started,
    servedBy: null,
    error,
    stopReason,
  });
  try {
    const response = await client.beta.messages.create({
      model: spec.id,
      max_tokens: 8000,
      ...(spec.fallback ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
      system: SYSTEM,
      output_config: { format: { type: "json_schema", schema: SCHEMA }, effort },
      messages: [{ role: "user", content: userPrompt(table, requirements) }],
    });
    const latencyMs = performance.now() - started;
    const inputTokens = response.usage.input_tokens + (response.usage.cache_creation_input_tokens ?? 0) + (response.usage.cache_read_input_tokens ?? 0);
    const outputTokens = response.usage.output_tokens;
    const costUsd = (inputTokens * spec.input + outputTokens * spec.output) / 1_000_000;
    const base = { inputTokens, outputTokens, costUsd, latencyMs, servedBy: response.model ?? null, stopReason: response.stop_reason ?? null };
    if (response.stop_reason === "refusal") return { ...base, judgements: new Map(), error: "refusal" };
    const text = response.content.find((block) => block.type === "text");
    if (!text || text.type !== "text") return { ...base, judgements: new Map(), error: "no text block" };
    let parsed: unknown;
    try {
      parsed = JSON.parse(text.text);
    } catch {
      return { ...base, judgements: new Map(), error: "invalid JSON" };
    }
    const list = (parsed as { judgements?: unknown }).judgements;
    if (!Array.isArray(list)) return { ...base, judgements: new Map(), error: "schema: no judgements" };
    const judgements: CallResult["judgements"] = new Map();
    for (const item of list) {
      const entry = item as { id?: unknown; verdict?: unknown; lines?: unknown; reason?: unknown };
      if (typeof entry.id !== "string" || typeof entry.verdict !== "string" || !VERDICTS.has(entry.verdict)) continue;
      judgements.set(entry.id, {
        verdict: entry.verdict as Verdict,
        lines: Array.isArray(entry.lines) ? entry.lines.filter((id): id is string => typeof id === "string") : [],
        reason: typeof entry.reason === "string" ? entry.reason : "",
      });
    }
    const missing = requirements.filter((requirement) => !judgements.has(requirement.id));
    return { ...base, judgements, error: missing.length ? `schema: ${missing.length} requirement(s) unanswered` : null };
  } catch (error) {
    return empty(error instanceof Error ? `${error.name}: ${error.message.slice(0, 160)}` : String(error));
  }
}
