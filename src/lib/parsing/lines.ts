/**
 * Shared line normalisation for both parsers.
 *
 * PDF extraction and hand-written documents both wrap long bullets across
 * physical lines. Left alone, every downstream measure is wrong: a wrapped
 * bullet counts as two, the half carrying the number drags down the quantified
 * ratio, and any text quoted back to the candidate is truncated mid-sentence.
 */

const BULLET = /^\s*([•▪◦*\-–—]|\d+[.)])\s+/;

/** A date range signals a new section or role header, never a continuation. */
const DATE_LIKE =
  /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*\d{4}\b|\b\d{4}\s*(?:–|—|-|to)\s*(?:\d{4}|present|current|now)\b/i;

export function isBulletLine(line: string): boolean {
  return BULLET.test(line);
}

export function stripBulletMarker(line: string): string {
  return line.replace(BULLET, "").trim();
}

/**
 * Re-join wrapped continuation lines into the bullet they belong to.
 *
 * Conservative by design: a line only merges when it clearly cannot be the
 * start of something new. Over-merging would glue headings onto bullets, which
 * is worse than leaving a wrap in place.
 */
export function joinWrappedLines(text: string): string {
  const out: string[] = [];

  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    const previous = out[out.length - 1];

    if (
      trimmed &&
      previous &&
      isBulletLine(previous) &&
      !isBulletLine(trimmed) &&
      !DATE_LIKE.test(trimmed) &&
      // A wrapped fragment continues mid-sentence: it opens lowercase, or the
      // line above stopped without terminal punctuation.
      (/^[a-z(]/.test(trimmed) || !/[.:;!?]$/.test(previous))
    ) {
      out[out.length - 1] = `${previous} ${trimmed}`;
      continue;
    }

    out.push(line);
  }

  return out.join("\n");
}
