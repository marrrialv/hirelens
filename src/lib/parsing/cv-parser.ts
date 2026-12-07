import type {
  CvEducation,
  CvProject,
  CvRole,
  CvSkill,
  EvidenceQuality,
  ParsedCv,
  Seniority,
} from "@/lib/types";
import { detectSkills } from "./taxonomy";
import { joinWrappedLines as joinWrapped, normalisePastedText } from "./lines";
import { hasQuantity } from "./quantities";
import { INDUSTRY_HINTS } from "./industries";

/**
 * Structured CV extraction.
 *
 * This is deliberately a rules-based parser, not a "send the whole CV to a
 * model and hope" step. The output is auditable: every skill carries the exact
 * lines it came from, so the results page can show real evidence rather than a
 * paraphrase.
 */

const SECTION_PATTERNS: { key: SectionKey; re: RegExp }[] = [
  { key: "summary", re: /^(professional\s+)?(summary|profile|about|objective)\b/i },
  {
    key: "experience",
    /*
     * The prefix set was three words, and it was mandatory in practice: a CV
     * headed "Career History" or "Employment Record" fell through to no
     * experience section at all. Every qualifier is optional now, and the
     * heading nouns cover what CVs actually use.
     */
    re: /^(?:work|professional|relevant|career|previous|employment)?\s*(experience|employment|history|background|roles|positions|record)\b/i,
  },
  { key: "education", re: /^education\b/i },
  /*
   * "Languages" is a skills list in all but name, and the commonest extra
   * heading on a European CV. Unrecognised, its lines were filed under
   * whatever section came before — a role, often — and "Spanish (fluent)"
   * became a bullet of the last job.
   */
  { key: "skills", re: /^(technical\s+|key\s+)?(skills|technologies|tech\s+stack|competencies|languages)\b/i },
  { key: "projects", re: /^(selected\s+)?projects\b/i },
  /*
   * British spelling ("Licences") and the UK and EU habit of a
   * "Qualifications" or "Training" section for certificates, cards and
   * professional exams.
   */
  {
    key: "certifications",
    re: /^(certifications?|licen[cs]es?|awards?|(?:professional\s+)?qualifications?|training|courses)\b/i,
  },
];

type SectionKey =
  | "header"
  | "summary"
  | "experience"
  | "education"
  | "skills"
  | "projects"
  | "certifications";

const MONTHS =
  "jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec|january|february|march|april|june|july|august|september|october|november|december";

const DATE_RANGE = new RegExp(
  `((?:${MONTHS})?\\.?\\s*\\d{4})\\s*(?:–|—|-|to|until)\\s*((?:${MONTHS})?\\.?\\s*\\d{4}|present|current|now)`,
  "i",
);

const MONTH_INDEX: Record<string, number> = {
  jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2, apr: 3, april: 3,
  may: 4, jun: 5, june: 5, jul: 6, july: 6, aug: 7, august: 7, sep: 8, sept: 8,
  september: 8, oct: 9, october: 9, nov: 10, november: 10, dec: 11, december: 11,
};

const SENIORITY_PATTERNS: { re: RegExp; value: Seniority }[] = [
  { re: /\b(director|head of|vp of)\b/i, value: "director" },
  { re: /\b(principal|distinguished)\b/i, value: "principal" },
  { re: /\b(engineering manager|em\b|people manager)\b/i, value: "manager" },
  { re: /\b(staff|lead)\b/i, value: "staff" },
  { re: /\bsenior|sr\.?\b/i, value: "senior" },
  { re: /\b(junior|jr\.?|associate|entry[- ]level)\b/i, value: "junior" },
  { re: /\b(intern|internship|co-?op)\b/i, value: "intern" },
];

const LEADERSHIP_RE =
  /\b(led|leading|mentored|mentoring|managed|coached|owned|drove|spearheaded|founded|architected|coordinated|ran the|tech lead|team of \d+)\b/i;

const SCALE_RE =
  /\b(\d[\d,.]*\s*(k|m|bn|b|million|billion|thousand)?\s*(users|customers|requests|rps|qps|transactions|events|records|rows|merchants|nodes|services|engineers|people)|\d+\s*(tb|gb|pb)|p9[59]|\d+\s*ms\b)/i;

/*
 * Quantity detection lives in `./quantities` and is shared with the interview
 * rubric. This file used to carry its own narrower copy, which missed number
 * words ("two Kafka incidents") and any noun that wasn't infrastructure
 * ("140 legacy SQL scripts") — under-reporting a real CV as 25% quantified when
 * the true figure was 50%, and then telling the candidate to add numbers to
 * bullets that already had them.
 */

const ACTION_VERBS =
  /^(built|designed|architected|led|shipped|launched|migrated|reduced|improved|increased|scaled|owned|created|developed|implemented|automated|refactored|optimi[sz]ed|delivered|drove|established|introduced|rewrote|maintained|debugged|mentored|partnered)/i;


function splitSections(lines: string[]) {
  const sections: Record<SectionKey, string[]> = {
    header: [],
    summary: [],
    experience: [],
    education: [],
    skills: [],
    projects: [],
    certifications: [],
  };

  let current: SectionKey = "header";
  for (const line of lines) {
    const trimmed = line.trim();
    // A heading is short, and matches a known section word.
    const isShort = trimmed.length > 0 && trimmed.length <= 42;
    const match = isShort
      ? SECTION_PATTERNS.find((pattern) => pattern.re.test(trimmed.replace(/[:•\-–—]+$/, "").trim()))
      : undefined;
    if (match) {
      current = match.key;
      continue;
    }
    sections[current].push(line);
  }
  return sections;
}

function parseMonthYear(value: string): { year: number; month: number } | null {
  const cleaned = value.trim().toLowerCase().replace(/\./g, "");
  if (/^(present|current|now)$/.test(cleaned)) {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  }
  const yearMatch = cleaned.match(/\d{4}/);
  if (!yearMatch) return null;
  const monthMatch = cleaned.match(new RegExp(`(${MONTHS})`, "i"));
  return {
    year: Number(yearMatch[0]),
    month: monthMatch ? (MONTH_INDEX[monthMatch[1].toLowerCase()] ?? 0) : 0,
  };
}

function monthsBetween(
  start: { year: number; month: number },
  end: { year: number; month: number },
) {
  return Math.max(0, (end.year - start.year) * 12 + (end.month - start.month));
}

/**
 * Unexplained breaks between dated roles.
 *
 * Only reported at six months or more — shorter breaks are normal notice
 * periods and job searches, and flagging them would be noise. This is used to
 * prepare the candidate for a likely question, never to penalise the score.
 */
function detectGaps(roles: CvRole[]): string[] {
  const dated = roles
    .map((role) => ({
      role,
      start: role.start ? parseMonthYear(role.start) : null,
      end: role.end ? parseMonthYear(role.end) : null,
    }))
    .filter(
      (entry): entry is { role: CvRole; start: { year: number; month: number }; end: { year: number; month: number } } =>
        Boolean(entry.start && entry.end),
    )
    // Oldest first so consecutive pairs are chronological.
    .sort((a, b) => a.start.year * 12 + a.start.month - (b.start.year * 12 + b.start.month));

  const gaps: string[] = [];
  for (let i = 0; i < dated.length - 1; i++) {
    const months = monthsBetween(dated[i].end, dated[i + 1].start);
    if (months >= 6) {
      gaps.push(
        `a ${months >= 12 ? `${Math.round((months / 12) * 10) / 10} year` : `${months} month`} break between ${dated[i].role.company} and ${dated[i + 1].role.company}`,
      );
    }
  }
  return gaps;
}

function detectSeniority(text: string): Seniority | null {
  for (const { re, value } of SENIORITY_PATTERNS) {
    if (re.test(text)) return value;
  }
  return null;
}

function isBullet(line: string) {
  return /^\s*([•▪◦*\-–—]|\d+\.)\s+/.test(line);
}

/**
 * Re-join achievement lines that were wrapped across physical lines.
 *
 * Both PDF extraction and hand-written CVs wrap long bullets. Left alone, every
 * downstream measure is wrong: a wrapped bullet counts as two, the half without
 * the number drags down the quantified ratio, and quoted evidence is truncated
 * mid-sentence. Continuations are conservative — a line only merges when it
 * clearly cannot be the start of something new.
 */
const joinWrappedLines = joinWrapped;

function stripBullet(line: string) {
  return line.replace(/^\s*([•▪◦*\-–—]|\d+\.)\s+/, "").trim();
}

function looksLikeName(line: string) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.length > 48) return false;
  if (/[@\d]/.test(trimmed)) return false;
  const words = trimmed.split(/\s+/);
  if (words.length < 2 || words.length > 4) return false;
  return words.every((word) => /^[A-Z][a-zA-Z'’.-]*$/.test(word));
}

function parseRoles(lines: string[]): CvRole[] {
  const roles: CvRole[] = [];
  let currentBullets: string[] = [];
  let pending: Omit<CvRole, "bullets"> | null = null;

  const flush = () => {
    if (pending) roles.push({ ...pending, bullets: currentBullets });
    pending = null;
    currentBullets = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed) continue;

    if (isBullet(trimmed)) {
      if (pending) currentBullets.push(stripBullet(trimmed));
      continue;
    }

    const dateMatch = trimmed.match(DATE_RANGE);
    // A header line either carries a date range, or the next line does.
    const nextLine = lines[i + 1]?.trim() ?? "";
    const nextDateMatch = !dateMatch && !isBullet(nextLine) ? nextLine.match(DATE_RANGE) : null;
    if (!dateMatch && !nextDateMatch) continue;

    flush();

    const effectiveDate = dateMatch ?? nextDateMatch!;
    /*
     * Removing the date range leaves its punctuation behind.
     *
     * "Senior Data Engineer — Zalando (Mar 2022 – Present)" loses the dates and
     * becomes "Senior Data Engineer — Zalando ()", so the company parsed as
     * "Zalando ()" and every quoted locator in the product read
     * "Zalando () · bullet 2". A stray bracket in a line the product is using
     * to prove it read your CV undoes exactly the credibility that quoting was
     * meant to buy.
     */
    const headerText = trimmed
      .replace(DATE_RANGE, "")
      .replace(/\(\s*\)|\[\s*\]/g, "")
      .replace(/[|·•,\-–—\s]+$/, "")
      .trim();
    const parts = headerText
      .split(/\s+[|·•–—]\s+|\s+(?:at|@)\s+|,\s+/)
      .map((part) => part.replace(/\(\s*\)/g, "").trim())
      .filter(Boolean);

    const titlePart = parts[0] ?? headerText;
    const companyPart = parts[1] ?? (nextDateMatch ? "" : parts[0] ?? "");

    const start = parseMonthYear(effectiveDate[1]);
    const end = parseMonthYear(effectiveDate[2]);
    const current = /present|current|now/i.test(effectiveDate[2]);

    pending = {
      title: titlePart || "Role",
      company: companyPart || "—",
      heading: nextDateMatch ? `${trimmed} ${nextLine}` : trimmed,
      start: effectiveDate[1].trim(),
      end: effectiveDate[2].trim(),
      current,
      months: start && end ? monthsBetween(start, end) : 0,
      seniority: detectSeniority(titlePart),
      industry:
        INDUSTRY_HINTS.find((hint) => hint.re.test(`${headerText}`))?.label ?? null,
    };

    if (nextDateMatch) i += 1;
  }
  flush();
  return roles;
}

function parseEducation(lines: string[]): CvEducation[] {
  const out: CvEducation[] = [];
  for (const raw of lines) {
    const line = stripBullet(raw).trim();
    if (!line || line.length < 6) continue;
    const yearMatch = line.match(/(19|20)\d{2}/);
    const credentialMatch = line.match(
      /\b(b\.?s\.?c?|b\.?a\.?|m\.?s\.?c?|m\.?a\.?|mba|ph\.?d\.?|bachelor(?:'s)?|master(?:'s)?|doctorate|associate)\b[^,|·]*/i,
    );
    if (!credentialMatch && !/university|college|institute|school|academy/i.test(line)) continue;
    const institution =
      line
        .split(/[,|·–—]/)
        .map((part) => part.trim())
        .find((part) => /university|college|institute|school|academy/i.test(part)) ?? line;
    const fieldMatch = line.match(/\b(?:in|of)\s+([A-Z][A-Za-z &]+)/);
    out.push({
      institution,
      credential: credentialMatch?.[0].trim() ?? "Degree",
      field: fieldMatch?.[1]?.trim() ?? null,
      year: yearMatch?.[0] ?? null,
      line,
    });
  }
  return out;
}

function parseProjects(lines: string[]): CvProject[] {
  const out: CvProject[] = [];
  for (const raw of lines) {
    const line = stripBullet(raw).trim();
    if (line.length < 12) continue;
    const [head, ...rest] = line.split(/\s*[—–:|]\s*/);
    out.push({
      name: head.slice(0, 80),
      description: rest.join(" — ").trim() || line,
    });
  }
  return out.slice(0, 8);
}

function assessEvidence(bullets: string[]): EvidenceQuality {
  const quantified = bullets.filter((bullet) => hasQuantity(bullet));
  const actionLed = bullets.filter((bullet) => ACTION_VERBS.test(bullet));
  const leadership = bullets.filter((bullet) => LEADERSHIP_RE.test(bullet));
  const scale = bullets.filter((bullet) => SCALE_RE.test(bullet));
  return {
    bulletCount: bullets.length,
    quantifiedCount: quantified.length,
    quantifiedRatio: bullets.length ? quantified.length / bullets.length : 0,
    actionVerbRatio: bullets.length ? actionLed.length / bullets.length : 0,
    leadershipSignals: leadership.slice(0, 6),
    scaleSignals: scale.slice(0, 6),
  };
}

/** Sum role durations, treating overlapping roles as concurrent, not additive. */
function totalExperienceMonths(roles: CvRole[]): number {
  const spans = roles
    .map((role) => {
      const start = role.start ? parseMonthYear(role.start) : null;
      const end = role.end ? parseMonthYear(role.end) : null;
      if (!start || !end) return null;
      return {
        start: start.year * 12 + start.month,
        end: end.year * 12 + end.month,
      };
    })
    .filter((span): span is { start: number; end: number } => span !== null && span.end > span.start)
    .sort((a, b) => a.start - b.start);

  if (!spans.length) return 0;

  let total = 0;
  let cursorStart = spans[0].start;
  let cursorEnd = spans[0].end;
  for (const span of spans.slice(1)) {
    if (span.start <= cursorEnd) {
      cursorEnd = Math.max(cursorEnd, span.end);
    } else {
      total += cursorEnd - cursorStart;
      cursorStart = span.start;
      cursorEnd = span.end;
    }
  }
  total += cursorEnd - cursorStart;
  return total;
}

function skillYearsFromContext(lines: string[]): number | null {
  for (const line of lines) {
    const match = line.match(/(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)/i);
    if (match) return Number(match[1]);
  }
  return null;
}

export function parseCv(text: string, fileName: string | null = null): ParsedCv {
  const normalised = normalisePastedText(text);
  const lines = joinWrappedLines(normalised).split("\n");
  const sections = splitSections(lines);
  const warnings: string[] = [];

  const email = normalised.match(/[\w.+-]+@[\w-]+\.[\w.]+/)?.[0] ?? null;
  const phone =
    normalised.match(/(\+?\d{1,2}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/)?.[0] ?? null;

  const headerLines = sections.header.map((line) => line.trim()).filter(Boolean);
  const name = headerLines.find(looksLikeName) ?? null;
  if (!name) warnings.push("Could not confidently detect a name at the top of the document.");

  const location =
    headerLines
      .find((line) => /^[A-Z][A-Za-z .'-]+,\s*[A-Z]{2}\b|^[A-Z][A-Za-z .'-]+,\s*[A-Z][a-z]+$/.test(line))
      ?.trim() ?? null;

  const headline =
    headerLines.find(
      (line) =>
        line !== name &&
        line.length > 8 &&
        line.length < 90 &&
        !/[@]/.test(line) &&
        /engineer|developer|manager|designer|scientist|analyst|architect|lead/i.test(line),
    ) ??
    sections.summary.map((line) => line.trim()).find(Boolean) ??
    null;

  /*
   * Roles are self-identifying, so a missing heading must not cost the reader
   * their entire work history.
   *
   * `parseRoles` requires a date range on the title line or the one under it,
   * which is a strong enough signal to run without a section heading at all.
   * Without this fallback a CV that simply lists its jobs — no "EXPERIENCE"
   * banner, or one worded in a way the pattern above misses — parsed to **zero
   * roles and zero years**, and every requirement was then scored as missing.
   * The candidate got a confident, catastrophic score built on nothing, which
   * is precisely the failure `/api/analyze` refuses to serve.
   *
   * Education, skills and certifications are excluded: they carry date ranges
   * too, and a degree is not a job.
   */
  let roles = parseRoles(sections.experience);
  if (!roles.length) {
    roles = parseRoles([...sections.header, ...sections.summary, ...sections.projects]);
  }
  if (!roles.length) {
    warnings.push(
      "No dated roles were detected. Experience scoring will fall back to whole-document signals.",
    );
  }

  const allBullets = roles.flatMap((role) => role.bullets);
  const looseBullets = lines.filter(isBullet).map(stripBullet);
  const bulletsForEvidence = allBullets.length ? allBullets : looseBullets;

  const detected = detectSkills(normalised);
  const skills: CvSkill[] = [...detected.values()].map(({ skill, lines: hits }) => {
    const evidence = [...hits].slice(0, 4);
    return {
      label: skill.label,
      canonical: skill.canonical,
      category: skill.category,
      years: skillYearsFromContext(evidence),
      evidence,
    };
  });

  const totalMonths = totalExperienceMonths(roles);
  /*
   * Industry is read from the work, not the whole document.
   *
   * Read from the full text, every CV with a degree carried "Education" as an
   * industry — "University of Edinburgh" in the credentials section was
   * enough — and the industry dimension then told a platform engineer their
   * background was "fintech / payments, education". The roles, the headline
   * and the summary are what say which sectors someone has worked in.
   */
  const workText = [
    headline ?? "",
    ...sections.summary,
    ...roles.flatMap((role) => [role.heading ?? `${role.title} ${role.company}`, ...role.bullets]),
  ].join("\n");
  const industries = [
    ...new Set(
      INDUSTRY_HINTS.filter((hint) => hint.re.test(workText || normalised)).map((hint) => hint.label),
    ),
  ];

  const mostRecent = roles[0];
  const seniority =
    mostRecent?.seniority ??
    detectSeniority(headline ?? "") ??
    detectSeniority(roles.map((role) => role.title).join(" ")) ??
    null;

  return {
    raw: normalised,
    fileName,
    name,
    email,
    phone,
    location,
    headline,
    skills: skills.sort((a, b) => b.evidence.length - a.evidence.length),
    skillLines: sections.skills
      .map((line) => stripBullet(line).trim())
      .filter((line) => line.length > 1)
      .slice(0, 40),
    roles,
    education: parseEducation(sections.education),
    certifications: sections.certifications
      .map((line) => stripBullet(line).trim())
      .filter((line) => line.length > 3)
      .slice(0, 10),
    projects: parseProjects(sections.projects),
    industries,
    totalMonths,
    totalYears: Math.round((totalMonths / 12) * 10) / 10,
    seniority,
    evidence: assessEvidence(bulletsForEvidence),
    gaps: detectGaps(roles),
    warnings,
  };
}
