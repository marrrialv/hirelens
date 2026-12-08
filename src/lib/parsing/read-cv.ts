import type { ParsedCv, StoredCv } from "@/lib/types";
import { parseCv } from "@/lib/parsing/cv-parser";

/**
 * A stored CV, as the parser reads it today.
 *
 * `StoredCv.parsed` is frozen at upload, so a parser improvement never
 * reached anyone who uploaded before it — and it was worse than stale: the
 * analyse route scored new X-Rays on the frozen parse while the schema
 * rebuild, Career DNA and the gap simulator re-read the text. The same person
 * could see a simulator "before" that disagreed with the X-Ray it named.
 *
 * Every place that scores the main CV reads it through here, so they all read
 * the same CV. The stored parse is the fallback: an older reading, still a
 * true one, if the text cannot be parsed now.
 */
export function readCv(cv: StoredCv): ParsedCv {
  try {
    return parseCv(cv.text, cv.fileName);
  } catch (error) {
    console.warn("[hirelens] could not re-read a stored CV; using the parse from upload:", error);
    return cv.parsed;
  }
}
