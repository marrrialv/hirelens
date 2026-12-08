import type { AnalysisResult, CvRole, MatchStrength, ParsedCv, Seniority } from "@/lib/types";
import { CONCEPTS, conceptsIn, lineShows } from "@/lib/parsing/concepts";

/**
 * Career DNA: what a person's career shows, kept between job searches.
 *
 * Every X-Ray reads a CV against one listing and forgets it. This reads the
 * CV once for everything it proves — and every listing the person has checked
 * for what the market keeps asking of them — so the answer to "what am I,
 * on paper?" exists before the next listing does, and sharpens with each
 * check.
 *
 * Derived, never stored: a pure function of the CV and the analyses, so it
 * is in step with the CV the moment it changes and there is nothing to
 * migrate. Nothing here is inferred beyond what the engine already reads —
 * a capability is proven by a line the person wrote, quoted as written, using
 * the same concept matcher as the X-Ray, so a capability here means exactly
 * what it means in an X-Ray.
 */

export interface Proof {
  quote: string;
  /** "Senior Backend Engineer, Meridian Payments" — where the line sits. */
  where: string;
}

export interface Capability {
  key: string;
  label: string;
  kind: "skill" | "practice" | "credential";
  /** Proven in a role, or only named (skills list, summary). */
  state: "proven" | "listed";
  proof: Proof[];
  /** Months of the roles that show it. Zero when only listed. */
  months: number;
  /** Shown in the current role. */
  current: boolean;
  /** The last year a role showed it, when it is not current. */
  lastYear: number | null;
}

export interface DemandRow {
  key: string;
  label: string;
  /** Listings that asked for it. */
  asked: number;
  /** Of those, the ones that required it. */
  required: number;
  /** The verdict on the most recent listing that asked. */
  latest: MatchStrength;
  /** The most recent listing that asked, for the link. */
  analysisId: string;
  company: string;
}

export interface Achievement {
  quote: string;
  where: string;
  current: boolean;
}

export interface CareerDna {
  summary: {
    years: number;
    roles: number;
    current: { title: string; company: string } | null;
    seniority: Seniority | null;
    industries: string[];
  };
  /** Skills and practices a role shows. */
  proven: Capability[];
  /** Degrees, certificates, licences and cards: held, not shown. */
  credentials: Capability[];
  listed: Capability[];
  achievements: Achievement[];
  demand: {
    /** Listings read. */
    checked: number;
    /** Asked for, and shown. */
    strengths: DemandRow[];
    /** Asked for, and not in the CV — the gaps that recur. */
    gaps: DemandRow[];
    /** Asked for, named on the CV, shown in no role — the cheapest fixes. */
    quickFixes: DemandRow[];
  };
}

/* ------------------------------------------------------------- helpers --- */

const flat = (value: string) => value.replace(/\s+/g, " ").trim().toLowerCase();

/**
 * The role a line belongs to, and the full bullet it is part of.
 *
 * Skill evidence is read line by line from the raw text, so a bullet that
 * wraps in the CV arrives as a fragment — "…from a single Postgres instance
 * to a". Matching on equality filed every wrapped bullet as "not in a role",
 * and the demo CV's Postgres, Go and payments work read as skills merely
 * listed. A fragment of at least 20 characters inside a bullet is that
 * bullet, and the whole bullet is what gets quoted.
 */
/*
 * Projects count as proof, as they do in the X-Ray: the engine searches a
 * project's description alongside role bullets. Leaving them out put "Go" in
 * "named, not shown" on the same page that counted it as shown in two
 * X-Rays — two figures on one screen disagreeing. A project has no dates, so
 * it adds proof but no months.
 */
interface Placed {
  role: CvRole | null;
  quote: string;
  where: string;
}

function placeLine(cv: ParsedCv, line: string): Placed | null {
  const needle = flat(line);
  if (!needle) return null;
  const same = (text: string) => {
    const whole = flat(text);
    return whole === needle || (needle.length >= 20 && (whole.includes(needle) || needle.includes(whole)));
  };
  for (const role of cv.roles) {
    const heading = role.heading ?? `${role.title}, ${role.company}`;
    const where = `${role.title}, ${role.company}`;
    if (flat(heading) === needle) return { role, quote: heading.trim(), where };
    for (const bullet of role.bullets) {
      if (same(bullet)) return { role, quote: bullet.trim(), where };
    }
  }
  for (const project of cv.projects) {
    const text = `${project.name} ${project.description}`;
    if (same(text) || same(project.description)) {
      // "ledgerkit - an open-source ledger library…" is cited as "ledgerkit".
      const name = project.name.split(/\s[-–—:]\s/)[0].trim().slice(0, 40);
      return { role: null, quote: (project.description || project.name).trim(), where: `Project · ${name}` };
    }
  }
  return null;
}

/** Shown in a role or a project — the places the X-Ray accepts as proof. */
function isShown(cv: ParsedCv, line: string): boolean {
  return placeLine(cv, line) !== null;
}

function endYear(role: CvRole): number | null {
  if (role.current) return null;
  const year = (role.end ?? "").match(/\b(19|20)\d{2}\b/);
  return year ? Number(year[0]) : null;
}

function proofOf(cv: ParsedCv, lines: string[]): { proof: Proof[]; roles: CvRole[] } {
  const roles: CvRole[] = [];
  const proof: Proof[] = [];
  const seen = new Set<string>();
  for (const line of lines) {
    const placed = placeLine(cv, line);
    const quote = placed?.quote ?? line.trim();
    const key = flat(quote);
    if (seen.has(key)) continue;
    seen.add(key);
    if (placed?.role && !roles.includes(placed.role)) roles.push(placed.role);
    proof.push({ quote, where: placed?.where ?? "Your CV" });
  }
  return { proof: proof.slice(0, 3), roles };
}

function capabilityFrom(
  cv: ParsedCv,
  key: string,
  label: string,
  kind: Capability["kind"],
  roleLines: string[],
  listLines: string[],
): Capability | null {
  if (roleLines.length) {
    const { proof, roles } = proofOf(cv, roleLines);
    const current = roles.some((role) => role.current);
    const years = roles.map(endYear).filter((year): year is number => year !== null);
    return {
      key,
      label,
      kind,
      state: "proven",
      proof,
      months: roles.reduce((sum, role) => sum + role.months, 0),
      current,
      lastYear: current || !years.length ? null : Math.max(...years),
    };
  }
  if (listLines.length) {
    return {
      key,
      label,
      kind,
      state: "listed",
      proof: [{ quote: listLines[0].trim(), where: "Skills" }],
      months: 0,
      current: false,
      lastYear: null,
    };
  }
  return null;
}

/** A skills-section line is a comma-heavy list — a claim, not proof. */
const isList = (line: string) => (line.match(/[,•|]/g) ?? []).length >= 3 && line.length < 400;

/** A line that carries a measured outcome: a figure that is not a date. */
const MEASURED = /[£$€]\s?\d|\d+(?:[.,]\d+)?\s*(?:%|x\b|k\b|m\b|bn\b)|\b\d{2,}(?:,\d{3})*\b(?!\s*(?:-|–|to)\s*\d)/i;
const DATE_ONLY = /^(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\.?\s+)?(?:19|20)\d{2}$/i;

/* --------------------------------------------------------- capabilities --- */

function capabilities(cv: ParsedCv): Capability[] {
  const out: Capability[] = [];
  const roleLines = [
    ...cv.roles.flatMap((role) => [role.heading ?? `${role.title}, ${role.company}`, ...role.bullets]),
    ...cv.projects.map((project) => project.description).filter(Boolean),
  ];
  const listLines = [...(cv.skillLines ?? []), ...(cv.headline ? [cv.headline] : [])];

  /* Named skills the taxonomy recognises, with the lines that mention them. */
  for (const skill of cv.skills) {
    const inRoles = skill.evidence.filter((line) => !isList(line) && isShown(cv, line));
    const listed = skill.evidence.filter((line) => isList(line) || !isShown(cv, line));
    const capability = capabilityFrom(cv, `skill:${skill.canonical}`, skill.label, "skill", inRoles, listed);
    if (capability) out.push(capability);
  }

  /* Practices: the concepts the X-Ray reads, found the same way. */
  for (const concept of CONCEPTS) {
    const inRoles = roleLines.filter((line) => lineShows(concept, line));
    const listed = listLines.filter((line) => lineShows(concept, line));
    const capability = capabilityFrom(cv, `concept:${concept.key}`, concept.label, "practice", inRoles, listed);
    if (capability) out.push(capability);
  }

  /* Credentials: held, as written. */
  for (const entry of cv.education) {
    const line = (entry.line ?? entry.credential).trim();
    if (!line) continue;
    out.push({
      key: `credential:${flat(line)}`,
      label: entry.credential.trim() || line,
      kind: "credential",
      state: "proven",
      proof: [{ quote: line, where: "Education" }],
      months: 0,
      current: false,
      lastYear: entry.year ? Number(entry.year.match(/\d{4}/)?.[0] ?? 0) || null : null,
    });
  }
  for (const certification of cv.certifications) {
    const line = certification.trim();
    if (!line) continue;
    out.push({
      key: `credential:${flat(line)}`,
      label: line.replace(/[,(–—-].*$/, "").trim() || line,
      kind: "credential",
      state: "proven",
      proof: [{ quote: line, where: "Certifications" }],
      months: 0,
      current: false,
      lastYear: Number(line.match(/\b(19|20)\d{2}\b/)?.[0] ?? 0) || null,
    });
  }

  /* One entry per key; the first found wins. */
  const seen = new Set<string>();
  return out.filter((capability) => (seen.has(capability.key) ? false : (seen.add(capability.key), true)));
}

/* -------------------------------------------------------- achievements --- */

function achievements(cv: ParsedCv): Achievement[] {
  const found: Achievement[] = [];
  for (const role of cv.roles) {
    for (const bullet of role.bullets) {
      const text = bullet.trim();
      if (text.length < 30 || DATE_ONLY.test(text)) continue;
      if (!MEASURED.test(text)) continue;
      found.push({ quote: text, where: `${role.title}, ${role.company}`, current: role.current });
    }
  }
  return found.slice(0, 8);
}

/* -------------------------------------------------------------- demand --- */

/**
 * What the listings someone has checked keep asking for.
 *
 * Requirements are keyed so that the same thing asked in different words is
 * counted once: by concept where one applies ("managing a team", "line
 * management"), otherwise by the engine's own canonical. The verdict shown is
 * the most recent listing's, because that is the CV as it stands now.
 */
/**
 * One key per requirement, however a listing worded it: the concept when one
 * applies, otherwise the engine's own canonical. Shared with the gap
 * simulator, so both count the same requirement as the same thing.
 */
export function demandKey(label: string, canonical: string): string {
  const concept = conceptsIn(label)[0];
  return concept ? `concept:${concept.key}` : canonical || flat(label);
}

function demandFrom(analyses: AnalysisResult[]): CareerDna["demand"] {
  const recentFirst = [...analyses].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const rows = new Map<string, DemandRow>();

  for (const analysis of recentFirst) {
    const seenHere = new Set<string>();
    for (const row of analysis.skillRows) {
      const concept = conceptsIn(row.skill)[0];
      const key = demandKey(row.skill, row.canonical);
      if (seenHere.has(key)) continue;
      seenHere.add(key);
      const existing = rows.get(key);
      if (existing) {
        existing.asked += 1;
        if (row.importance === "required") existing.required += 1;
        continue;
      }
      rows.set(key, {
        key,
        label: concept ? concept.label : row.skill.charAt(0).toUpperCase() + row.skill.slice(1),
        asked: 1,
        required: row.importance === "required" ? 1 : 0,
        latest: row.match,
        analysisId: analysis.id,
        company: analysis.job.company,
      });
    }
  }

  const all = [...rows.values()].sort((a, b) => b.asked - a.asked || b.required - a.required);
  return {
    checked: analyses.length,
    strengths: all.filter((row) => row.latest === "strong" || row.latest === "partial").slice(0, 8),
    gaps: all.filter((row) => row.latest === "missing" || row.latest === "weak").slice(0, 8),
    quickFixes: all.filter((row) => row.latest === "needs-evidence").slice(0, 6),
  };
}

/* -------------------------------------------------------------- public --- */

export function careerDnaFrom(cv: ParsedCv, analyses: AnalysisResult[]): CareerDna {
  const all = capabilities(cv);
  const byWeight = (a: Capability, b: Capability) =>
    Number(b.current) - Number(a.current) || b.months - a.months || a.label.localeCompare(b.label);
  const current = cv.roles.find((role) => role.current) ?? null;

  return {
    summary: {
      years: cv.totalYears,
      roles: cv.roles.length,
      current: current ? { title: current.title, company: current.company } : null,
      seniority: cv.seniority,
      industries: cv.industries,
    },
    proven: all.filter((capability) => capability.state === "proven" && capability.kind !== "credential").sort(byWeight),
    credentials: all.filter((capability) => capability.kind === "credential"),
    listed: all.filter((capability) => capability.state === "listed").sort((a, b) => a.label.localeCompare(b.label)),
    achievements: achievements(cv),
    demand: demandFrom(analyses),
  };
}
