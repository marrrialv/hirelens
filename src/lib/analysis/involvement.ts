/**
 * Words for a requirement row whose CV line is not plainly the candidate's
 * own finished work — they helped, their team did it, they saw or studied
 * it, it is not finished, it has expired, or someone else did it.
 *
 * The screens were written for five states and read a row's state alone, so
 * an expired certificate was introduced as "adjacent work" and a course as
 * "something close". These are rendered from the row at view time, so they
 * reach every stored analysis without a rebuild.
 */

import type { SkillMatchRow } from "@/lib/types";

export type RowInvolvement = NonNullable<SkillMatchRow["involvement"]>;

/** One line on what the CV is missing, for the priorities list. */
export const INVOLVEMENT_LINE: Record<RowInvolvement, string> = {
  contributed: "Your CV says you helped, but not which part was yours.",
  team: "Your CV says your team did it, but not which part was yours.",
  exposure: "Your CV shows you saw or studied it, not that you did it.",
  "in-progress": "Your CV says it is not finished yet.",
  lapsed: "Your CV says it has expired.",
  others: "Your CV says someone else did it.",
};

/** How the row is likely to read to someone screening the CV. */
export function involvementReading(involvement: RowInvolvement, object: string): string {
  switch (involvement) {
    case "contributed":
      return `The line says you helped with ${object}, so a reader cannot tell which part was yours.`;
    case "team":
      return `The line says your team did ${object}, so a reader cannot tell which part was yours.`;
    case "exposure":
      return `The line shows you saw or studied ${object}, not that you did it. A reader will not count it as experience.`;
    case "in-progress":
      return `The line says ${object} is not finished yet. A reader will not count it as held.`;
    case "lapsed":
      return `The line says ${object} has expired. A reader will not count it as current.`;
    case "others":
      return `The line says someone else did this work, so a reader will not count it as yours.`;
  }
}
