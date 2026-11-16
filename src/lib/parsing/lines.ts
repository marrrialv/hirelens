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

/* ------------------------------------------------------------ Pasting --- */

/*
 * Section headings a listing or a CV is built around, for finding them again
 * in text that lost its line breaks. Matched case-insensitively, but a match
 * only counts when the text itself capitalised the heading.
 */
const SECTION_HEADINGS = [
  String.raw`(?:essential|key|core|minimum|basic|required|preferred|desirable|technical)\s+(?:requirements|qualifications|skills|criteria|responsibilities)`,
  "requirements",
  "qualifications",
  "responsibilities",
  String.raw`skills\s*(?:and|&)\s*experience`,
  String.raw`what\s+you(?:'|’)ll\s+(?:need|do|bring|be\s+doing)`,
  String.raw`what\s+we(?:'|’)re\s+looking\s+for`,
  String.raw`what\s+you\s+(?:bring|need)`,
  String.raw`about\s+you`,
  String.raw`who\s+you\s+are`,
  String.raw`nice[\s-]to[\s-]haves?`,
  String.raw`(?:good|great)\s+to\s+have`,
  String.raw`bonus(?:\s+points)?`,
  "preferred",
  "desirable",
  "essential",
  String.raw`about\s+the\s+(?:role|job|team|company)`,
  String.raw`about\s+us`,
  String.raw`the\s+role`,
  String.raw`role\s+overview`,
  "benefits",
  String.raw`what\s+we\s+offer`,
  "perks",
  "experience",
  "education",
  "skills",
  "summary",
  "projects",
  "certifications",
];
const HEADING = `(?:${SECTION_HEADINGS.join("|")})`;
/* A heading run into its content: "… Requirements: 5+ years" or "… Requirements - Strong". */
const HEADING_THEN_CONTENT = new RegExp(
  String.raw`(^|[.!?;]\s+|\s)(${HEADING})\s*(?::\s*|(?=\s+[-–—•▪◦●‣]\s)|(?=\s+[A-Z0-9]))`,
  "gi",
);
/* A heading left at the end of a line once the bullets after it were split off. */
const HEADING_AT_END = new RegExp(String.raw`^(.*\S)\s+(${HEADING})\s*:?\s*$`, "i");
/* Dashes used as bullets inside one line: " - Strong …", " – 2+ years". */
const INLINE_DASH = /\s[-–—]\s+(?=[A-Z0-9])/g;
const INLINE_GLYPH = /\s*[•▪◦●‣]\s*/g;

/**
 * Is this match of HEADING_THEN_CONTENT a real heading? The pattern is
 * case-insensitive (headings come in any case), so the checks that need
 * case are made here: the text capitalised the heading, what follows starts
 * like content (a capital, a digit, a bullet) or the heading took a colon,
 * and it is not simply the first word of a bullet ("- Experience leading…").
 */
function isRunInHeading(full: string, match: string, lead: string, heading: string, offset: number): boolean {
  if (!/^[A-Z]/.test(heading)) return false;
  const before = full.slice(0, offset) + lead;
  if (/(^|\n)\s*[-–—•]\s*$/.test(before)) return false;
  if (match.trimEnd().endsWith(":")) return true;
  return /^\s*(?:[A-Z0-9]|[-–—•▪◦●‣]\s)/.test(full.slice(offset + match.length));
}

/**
 * Text as a phone pastes it, made into text the parsers can read.
 *
 * Pasting on a phone does three things a desktop rarely does, and each one
 * quietly cost requirements — a listing that parsed to seven lost five, and
 * shorter ones lost all of them and were refused with "We couldn't find any
 * requirements in that text":
 *
 *   1. Line breaks arrive as U+2028 / U+2029 (iOS), or U+0085, which no
 *      `split("\n")` sees: the whole document became one line.
 *   2. Spaces arrive as no-break or narrow spaces, and zero-width characters
 *      ride along, splitting words and breaking headings.
 *   3. Some apps flatten the copy entirely: headings, bullets and sentences
 *      run together in one paragraph.
 *
 * (1) and (2) are normalised outright. (3) is repaired only on a line that
 * shows it was flattened — two or more bullets inside it, or a heading run
 * into its content — so a well-formed document passes through unchanged:
 * bullets go back on their own lines, headings ("Requirements",
 * "Preferred") get their own line, and prose under a heading becomes one
 * bullet per sentence, which is what it was before the paste flattened it.
 */
export function normalisePastedText(text: string): string {
  const cleaned = text
    .replace(/\r\n?/g, "\n")
    // A paragraph separator is a blank line; the others are line breaks.
    .replace(/\u2029/g, "\n\n")
    .replace(/[\u2028\u0085\u000B\u000C]/g, "\n")
    .replace(/[\u00A0\u2000-\u200A\u202F\u205F\u3000]/g, " ")
    .replace(/[\u200B-\u200D\u2060\uFEFF\u00AD]/g, "");

  return cleaned
    .split("\n")
    .map((line) => (looksFlattened(line) ? restoreFlattenedLine(line) : line))
    .join("\n");
}

function looksFlattened(line: string): boolean {
  if (line.length < 120) return false;
  const inlineBullets =
    (line.match(INLINE_GLYPH) ?? []).length + (line.slice(2).match(INLINE_DASH) ?? []).length;
  if (inlineBullets >= 2) return true;
  if (line.length > 360) return true;
  for (const match of line.matchAll(HEADING_THEN_CONTENT)) {
    if (match.index > 0 && isRunInHeading(line, match[0], match[1], match[2], match.index)) return true;
  }
  return false;
}

function restoreFlattenedLine(line: string): string {
  // Bullets back on their own lines.
  let text = line.replace(INLINE_GLYPH, "\n• ");
  const dashes = (text.match(INLINE_DASH) ?? []).length;
  if (dashes >= 2) text = text.replace(INLINE_DASH, "\n- ");

  // Headings back on their own lines — only where the text capitalised them,
  // so "relevant experience in sales" stays one sentence.
  text = text.replace(HEADING_THEN_CONTENT, (match, lead: string, heading: string, offset: number, full: string) => {
    if (offset === 0 && !lead) return match;
    if (!isRunInHeading(full, match, lead, heading, offset)) return match;
    return `${lead.trimEnd()}\n\n${heading}:\n`;
  });

  return text
    .split("\n")
    .flatMap((part) => {
      // "… or operations Preferred" — a heading left behind at a line's end.
      const tail = part.match(HEADING_AT_END);
      if (tail && /^[A-Z]/.test(tail[2]) && tail[1].length > 3) return [tail[1], "", `${tail[2]}:`];
      return [part];
    })
    .map((part) => {
      // What is still long is prose: one sentence per line, as bullets.
      if (part.length <= 180 || /^\s*[•\-]/.test(part)) return part;
      return part
        .split(/(?<=[a-z0-9)%][.!?])\s+(?=[A-Z0-9])/)
        .map((sentence) => `- ${sentence.trim()}`)
        .join("\n");
    })
    .join("\n")
    .replace(/\n{3,}/g, "\n\n");
}
