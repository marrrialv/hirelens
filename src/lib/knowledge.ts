import type { ParsedCv } from "@/lib/types";

/**
 * Everything the product knows about a person, and what it does not.
 *
 * ## Why this exists
 *
 * HireLens reads a CV once and then measures every job against what it
 * understood. That understanding was invisible: the profile page listed a
 * few parsed fields under "What we read from it", and nothing anywhere
 * said *where* a fact came from, how sure it was, or — the useful half —
 * **what was missing**.
 *
 * So when a score felt wrong there was nowhere to look. "The advice is not
 * valuable" is usually not a problem with the advice: it is a problem with
 * what the advice was computed from, and the person could not see it.
 *
 * Every entry here is derived from the parsed CV. Nothing is invented, and
 * nothing asks the person to confirm something the parser already knows.
 */

export type Confidence = "high" | "medium" | "low";

export interface KnownFact {
  key: string;
  /** What we know, in a short phrase. */
  label: string;
  value: string;
  /** Where in the CV it came from, as a person would describe it. */
  source: string;
  confidence: Confidence;
}

export interface UnknownFact {
  key: string;
  /** What is missing. */
  label: string;
  /** What it costs, concretely, on every job rather than in the abstract. */
  cost: string;
  /** What to do, when there is something to do. */
  fix?: string;
}

export interface Knowledge {
  known: KnownFact[];
  unknown: UnknownFact[];
  /** Known facts we would not bet the score on. */
  shaky: number;
}

/** A tenth of a point of precision helps nobody; whole percentages do. */
const pct = (ratio: number) => `${Math.round(ratio * 100)}%`;

export function knowledgeFrom(cv: ParsedCv): Knowledge {
  const known: KnownFact[] = [];
  const unknown: UnknownFact[] = [];

  const dated = cv.roles.filter((r) => r.start || r.current);
  const undated = cv.roles.filter((r) => !r.start && !r.current);

  /* ---------------------------------------------------------- Experience --- */
  if (cv.roles.length) {
    known.push({
      key: "experience",
      label: "Experience",
      value: `${cv.totalYears} years across ${cv.roles.length} ${cv.roles.length === 1 ? "job" : "jobs"}`,
      source: dated.length
        ? `Counted from ${dated.length} ${dated.length === 1 ? "job" : "jobs"} with dates`
        : "Estimated — no job in your CV has dates",
      confidence: undated.length ? "low" : "high",
    });
  } else {
    unknown.push({
      key: "experience",
      label: "How long you have worked",
      cost: "Every job that asks for a number of years scores you as if you had none.",
      fix: "Add your jobs with a date range on each, like “Jan 2019 – Present”.",
    });
  }

  if (undated.length) {
    unknown.push({
      key: "undated",
      label: `${undated.length} ${undated.length === 1 ? "job has" : "jobs have"} no dates`,
      cost: `Those years do not count toward any job you apply for. ${undated.map((r) => r.title || r.company).filter(Boolean).slice(0, 2).join(", ")}${undated.length > 2 ? ` and ${undated.length - 2} more` : ""}.`,
      fix: "Add a date range to each one and re-run your analyses.",
    });
  }

  /* -------------------------------------------------------------- Level --- */
  if (cv.seniority) {
    known.push({
      key: "seniority",
      label: "Your level",
      value: cv.seniority,
      source: "Read from your job titles",
      confidence: "medium",
    });
  } else {
    unknown.push({
      key: "seniority",
      label: "What level you are",
      cost: "We cannot tell you whether a job is a step up, a match, or a step down.",
      fix: "Make sure your job titles are in your CV as written.",
    });
  }

  /* ----------------------------------------------------------- Industry --- */
  if (cv.industries.length) {
    known.push({
      key: "industry",
      label: "Your industry",
      value: cv.industries.join(", "),
      source: "Read from the words in your jobs",
      confidence: cv.industries.length > 1 ? "medium" : "high",
    });
  } else {
    unknown.push({
      key: "industry",
      label: "What industry you work in",
      cost: "Jobs that want someone from their field score you as an outsider.",
    });
  }

  /* ---------------------------------------------------------- Education --- */
  if (cv.education.length) {
    const first = cv.education[0];
    known.push({
      key: "education",
      label: "Education",
      value: [first.credential, first.institution].filter(Boolean).join(", ") || "Found",
      source: cv.education.length > 1 ? `${cv.education.length} entries found` : "Found in your CV",
      confidence: first.year ? "high" : "medium",
    });
  } else {
    unknown.push({
      key: "education",
      label: "Your education",
      cost: "Any job that requires a degree or a licence counts it as missing.",
      fix: "Add an education section, with the place and the year.",
    });
  }

  /* ------------------------------------------------------------- Skills --- */
  if (cv.skills.length) {
    const proved = cv.skills.filter((s) => s.evidence.length > 0).length;
    known.push({
      key: "skills",
      label: "Skills",
      value: `${cv.skills.length} found, ${proved} proved inside a job`,
      source: proved < cv.skills.length
        ? `${cv.skills.length - proved} appear only in a list`
        : "Every one appears inside a job",
      confidence: proved >= cv.skills.length / 2 ? "high" : "low",
    });
    if (proved < cv.skills.length) {
      unknown.push({
        key: "skills-unproved",
        label: `${cv.skills.length - proved} skills we cannot prove`,
        cost: "They sit in a list with no job behind them, so they read as a claim rather than experience.",
        fix: "Move each one into the job where you actually used it.",
      });
    }
  }

  /* --------------------------------------------------- How it is written --- */
  if (cv.evidence.bulletCount) {
    known.push({
      key: "writing",
      label: "How your CV is written",
      value: `${pct(cv.evidence.quantifiedRatio)} of your lines contain a number`,
      source: `${cv.evidence.bulletCount} lines read`,
      confidence: "high",
    });
    if (cv.evidence.quantifiedRatio < 0.5) {
      const without = cv.evidence.bulletCount - cv.evidence.quantifiedCount;
      unknown.push({
        key: "numbers",
        label: `${without} of your ${cv.evidence.bulletCount} lines have no number`,
        cost: "A reader cannot tell how big the work was, and it costs you points on every single job.",
        fix: "Add the figure to each one: how many, how much, how long, how often.",
      });
    }
  }

  /* --------------------------------------------- Gaps the parser flagged --- */
  for (const [i, gap] of cv.gaps.entries()) {
    unknown.push({
      key: `gap-${i}`,
      label: "A gap between jobs",
      cost: gap,
      fix: "If you were working, studying or caring during it, say so in one line.",
    });
  }

  /* -------------------------------------------- What we target jobs with --- */
  unknown.push({
    key: "target",
    label: "What jobs you actually want",
    cost: "We score every job you paste, but we cannot tell you which ones are worth your evening.",
    fix: "Analyse a few jobs you would genuinely take, and the pattern becomes visible.",
  });

  return {
    known,
    unknown,
    shaky: known.filter((k) => k.confidence !== "high").length,
  };
}
