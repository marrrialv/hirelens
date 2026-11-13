import type { SkillMatchRow } from "@/lib/types";

/** How many questions one spoken session asks. */
export const SESSION_LENGTH = 8;

/*
 * Requirements that are credentials or tenure rather than skills. A job's
 * requirement list carries both, and "Key skills: Bachelor's degree in
 * Computer Science" is not a skill anyone practises answering about.
 */
const NOT_A_SKILL =
  /\b(degree|bachelor'?s?|master'?s?|ph\.?d|mba|diploma|certificat(e|ion)|licen[cs]e|years?\b.*\bexperience|experience\b.*\byears?)\b/i;

/** The three things a job most insists on that are skills: required ones first. */
export function keySkills(rows: SkillMatchRow[], count = 3): string[] {
  return [...rows]
    .filter((row) => !NOT_A_SKILL.test(row.skill))
    .sort((x, y) => (x.importance === y.importance ? 0 : x.importance === "required" ? -1 : 1))
    .slice(0, count)
    .map((row) => row.skill);
}
