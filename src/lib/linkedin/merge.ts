import "server-only";
import { parseCv } from "@/lib/parsing/cv-parser";
import type {
  LinkedInPosition,
  LinkedInProfile,
  ParsedCv,
  ProfileDiff,
} from "@/lib/types";

/**
 * Comparing a LinkedIn export against the CV, and merging what the user picks.
 *
 * ## The comparison is the product, not the import
 *
 * Silently replacing the CV with LinkedIn's version would be the easy build and
 * the wrong one. People keep two different documents: the CV is edited for a
 * purpose and the profile accumulates. What is worth showing is where they
 * disagree — a role with dates the CV left out, a skill claimed on one and not
 * the other. That gap is exactly what the analysis engine scores, so surfacing
 * it is worth more than merging everything and saying nothing.
 *
 * ## Merging writes text, not structure
 *
 * The merge appends CV-shaped text to `user.cv.text` and re-parses the whole
 * thing. It does not hand-build `ParsedCv` objects.
 *
 * That is deliberate, and it is the same argument the extension makes for
 * reusing `parseJob`. The schema comment on `users.cv` says the raw text is
 * kept "so a parser improvement can be re-applied to people who uploaded before
 * it landed" — a merged profile assembled as structure would be exempt from
 * that forever, and would drift from what an upload produces. Going through the
 * parser means an imported role and a typed one are the same kind of object,
 * skill canonicalisation is free, and the next parser improvement reaches both.
 */

/* ------------------------------------------------------------- matching --- */

/** Loose enough to survive "Acme Inc." against "Acme", strict enough to mean it. */
function normalise(value: string): string {
  return value
    .toLowerCase()
    .replace(/\b(inc|ltd|limited|llc|gmbh|plc|corp|corporation|co|sa|bv|ab)\b\.?/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function sameCompany(a: string, b: string): boolean {
  const left = normalise(a);
  const right = normalise(b);
  if (!left || !right) return false;
  return left === right || left.includes(right) || right.includes(left);
}

/**
 * Months between two LinkedIn dates.
 *
 * LinkedIn writes "Jan 2021", sometimes bare "2021", and leaves the end empty
 * for a current role. A bare year is read as January, which is the convention
 * the CV parser already uses for the same ambiguity — being consistently
 * approximate beats being differently approximate.
 */
function monthsBetween(startedOn: string | null, finishedOn: string | null): number {
  const parseDate = (value: string | null): Date | null => {
    if (!value) return null;
    const bareYear = /^\s*(\d{4})\s*$/.exec(value);
    if (bareYear) return new Date(Number(bareYear[1]), 0, 1);
    const parsed = new Date(`1 ${value}`);
    if (!Number.isNaN(parsed.getTime())) return parsed;
    const fallback = new Date(value);
    return Number.isNaN(fallback.getTime()) ? null : fallback;
  };

  const start = parseDate(startedOn);
  if (!start) return 0;
  const end = parseDate(finishedOn) ?? new Date();
  const months =
    (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth());
  return Math.max(0, months);
}

export function positionMonths(position: LinkedInPosition): number {
  return monthsBetween(position.startedOn, position.finishedOn);
}

/* ----------------------------------------------------------------- diff --- */

export function diffProfile(profile: LinkedInProfile, cv: ParsedCv | null): ProfileDiff {
  const cvRoles = cv?.roles ?? [];
  const cvSkills = cv?.skills ?? [];

  const newRoles: LinkedInPosition[] = [];
  const matched: ProfileDiff["matched"] = [];
  const claimedCvRoles = new Set<number>();

  for (const position of profile.positions) {
    const index = cvRoles.findIndex(
      (role, at) =>
        !claimedCvRoles.has(at) &&
        sameCompany(role.company, position.company) &&
        /*
         * Company alone is not enough: two roles at the same employer is a
         * promotion, and treating them as one would hide the more senior title
         * — which is usually the one worth having in the CV.
         */
        (normalise(role.title) === normalise(position.title) ||
          normalise(role.title).includes(normalise(position.title)) ||
          normalise(position.title).includes(normalise(role.title))),
    );

    if (index === -1) {
      newRoles.push(position);
      continue;
    }

    claimedCvRoles.add(index);
    matched.push({
      company: position.company,
      title: position.title,
      cvMonths: cvRoles[index].months,
      linkedInMonths: positionMonths(position),
    });
  }

  const cvOnlyRoles = cvRoles
    .map((role, at) => ({ role, at }))
    .filter(({ at }) => !claimedCvRoles.has(at))
    .map(({ role }) => ({ company: role.company, title: role.title }));

  /*
   * Skills compare on the CV's canonical key where the taxonomy knows the
   * phrase, and on the plain label where it does not. Comparing raw labels
   * alone would report "Postgres" and "PostgreSQL" as a difference.
   */
  const cvSkillKeys = new Set(
    cvSkills.flatMap((skill) => [skill.canonical.toLowerCase(), skill.label.toLowerCase()]),
  );
  const probe = parseCv(`SKILLS\n${profile.skills.join(", ")}`, null);
  const linkedInCanonical = new Map<string, string>();
  for (const skill of probe.skills) {
    linkedInCanonical.set(skill.label.toLowerCase(), skill.canonical.toLowerCase());
  }

  const newSkills = profile.skills.filter((name) => {
    const lower = name.toLowerCase();
    const canonical = linkedInCanonical.get(lower);
    return !cvSkillKeys.has(lower) && !(canonical && cvSkillKeys.has(canonical));
  });

  const linkedInKeys = new Set(
    profile.skills.flatMap((name) => {
      const lower = name.toLowerCase();
      const canonical = linkedInCanonical.get(lower);
      return canonical ? [lower, canonical] : [lower];
    }),
  );
  const cvOnlySkills = cvSkills
    .filter(
      (skill) =>
        !linkedInKeys.has(skill.label.toLowerCase()) &&
        !linkedInKeys.has(skill.canonical.toLowerCase()),
    )
    .map((skill) => skill.label);

  const linkedInMonths = profile.positions.reduce(
    (total, position) => total + positionMonths(position),
    0,
  );

  return {
    newRoles,
    cvOnlyRoles,
    matched,
    newSkills,
    cvOnlySkills,
    cvYears: cv ? Math.round((cv.totalMonths / 12) * 10) / 10 : 0,
    linkedInYears: Math.round((linkedInMonths / 12) * 10) / 10,
  };
}

/* ---------------------------------------------------------------- merge --- */

/** A position rendered the way the CV parser reads roles. */
function positionAsCvText(position: LinkedInPosition): string {
  const dates = position.startedOn
    ? ` — ${position.startedOn} to ${position.finishedOn ?? "present"}`
    : "";
  const lines = [`${position.title}, ${position.company}${dates}`];

  if (position.description) {
    /*
     * LinkedIn descriptions are free text, sometimes already bulleted with a
     * variety of marks. Normalising to "- " gives the parser the shape it reads
     * achievements from; leaving a paragraph would import the role with no
     * evidence under it, which scores as a claim rather than a demonstration.
     */
    for (const raw of position.description.split(/\n+/)) {
      const line = raw.replace(/^\s*[-•*·—–]\s*/, "").trim();
      if (line) lines.push(`- ${line}`);
    }
  }

  return lines.join("\n");
}

export interface MergeSelection {
  /** Indices into `diff.newRoles`. */
  roles: number[];
  /** Skill names from `diff.newSkills`. */
  skills: string[];
}

/**
 * Fold the chosen additions into the CV's text and re-parse.
 *
 * Appended under headings the parser recognises rather than woven into the
 * existing sections, because rewriting somebody's CV in place would be a much
 * bigger promise than this can keep — and because a clearly marked block is one
 * the person can find and edit afterwards.
 */
export function mergeIntoCv(
  cvText: string,
  profile: LinkedInProfile,
  diff: ProfileDiff,
  selection: MergeSelection,
): { text: string; parsed: ParsedCv; addedRoles: number; addedSkills: number } {
  const roles = selection.roles
    .filter((index) => index >= 0 && index < diff.newRoles.length)
    .map((index) => diff.newRoles[index]);

  const skills = selection.skills.filter((name) => diff.newSkills.includes(name));

  const blocks: string[] = [cvText.trimEnd()];

  if (roles.length) {
    blocks.push("", "EXPERIENCE", "", roles.map(positionAsCvText).join("\n\n"));
  }
  if (skills.length) {
    blocks.push("", "SKILLS", skills.join(", "));
  }

  const text = blocks.join("\n");
  return {
    text,
    parsed: parseCv(text, null),
    addedRoles: roles.length,
    addedSkills: skills.length,
  };
}
