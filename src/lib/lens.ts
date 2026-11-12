import { MATCH_LABEL, type AnalysisResult, type MatchStrength } from "@/lib/types";

/**
 * A job, as a lens on your CV.
 *
 * ## Why this exists
 *
 * The product used to be seven places. Each one held a different view of
 * the same two things — a CV and a job — and the reader's own document,
 * the only object in the product that is actually *theirs*, appeared in
 * none of them except as a file name.
 *
 * The lens turns that inside out. The CV is the page. A job is something
 * you look at it *through*: pick one, and every line that job cares about
 * lights up where it stands — proved here, only listed there, could say
 * more on this one — and whatever the job asks for that has no line at
 * all is set beside the page rather than hidden in a table.
 *
 * Nothing here is new analysis. The scoring engine already quotes the CV
 * line behind every verdict; this resolves each quote back to the place
 * it came from, which is what makes a verdict checkable by looking.
 *
 * Pure and synchronous, so it runs on the server and is trivially
 * testable. It never invents an anchor: a quote that no longer matches
 * the document (the CV changed since the job was checked) produces an
 * unanchored requirement, not a highlight on the wrong line.
 */

/* ------------------------------------------------------------- The page --- */

export type BlockKind =
  | "name"
  | "title"
  | "contact"
  | "heading"
  | "role"
  | "dates"
  | "bullet"
  | "text";

export interface CvBlock {
  id: number;
  kind: BlockKind;
  text: string;
}

const BULLET = /^\s*[-•*–]\s+/;
const DATES =
  /\b(19|20)\d{2}\b.*(-|–|—|\bto\b|present|now|current)|\b(present|current)\b/i;

function isHeading(line: string): boolean {
  const t = line.trim();
  if (t.length < 3 || t.length > 40) return false;
  if (!/[A-Z]/.test(t)) return false;
  if (/[a-z]/.test(t)) return false;
  return /^[A-Z][A-Z &/,-]+$/.test(t);
}

/**
 * Read a plain-text CV into the blocks a person would see.
 *
 * A CV arrives as lines, and lines are not the unit anyone reads: a bullet
 * wraps across two of them, a summary across three. Marking up physical
 * lines would highlight half a sentence. So wrapped lines are joined back
 * into the bullet or paragraph they belong to, and every block gets a
 * kind so the page can set a name like a name and a date like a date.
 *
 * The rules are deliberately loose. CVs are not a format, and anything
 * this does not recognise becomes plain text rather than an error — the
 * page must render every CV, including the ones that follow no rules.
 */
export function parseCvBlocks(text: string): CvBlock[] {
  const lines = text.replace(/\r/g, "").split("\n");
  const blocks: CvBlock[] = [];
  let sawHeading = false;
  let headerLines = 0;
  let open: { kind: BlockKind; parts: string[] } | null = null;

  const flush = () => {
    if (!open) return;
    blocks.push({
      id: blocks.length,
      kind: open.kind,
      text: open.parts.join(" ").replace(/\s+/g, " ").trim(),
    });
    open = null;
  };

  const nextNonBlank = (from: number) => {
    for (let j = from; j < lines.length; j += 1) if (lines[j].trim()) return lines[j];
    return null;
  };

  for (let i = 0; i < lines.length; i += 1) {
    const raw = lines[i];
    const line = raw.trim();

    if (!line) {
      flush();
      continue;
    }

    if (BULLET.test(raw)) {
      flush();
      open = { kind: "bullet", parts: [line.replace(BULLET, "")] };
      continue;
    }

    /* A wrapped bullet: indented, and a bullet is still open. */
    if (open?.kind === "bullet" && /^\s{2,}/.test(raw)) {
      open.parts.push(line);
      continue;
    }

    if (isHeading(line)) {
      flush();
      sawHeading = true;
      blocks.push({ id: blocks.length, kind: "heading", text: line });
      continue;
    }

    /* Above the first heading sits the letterhead: name, title, contact. */
    if (!sawHeading && headerLines < 4) {
      flush();
      const kind: BlockKind =
        headerLines === 0
          ? "name"
          : /@|\||\d{3}[\s.-]\d{3,4}|https?:|linkedin/i.test(line)
            ? "contact"
            : headerLines === 1
              ? "title"
              : "text";
      headerLines += 1;
      blocks.push({ id: blocks.length, kind, text: line });
      continue;
    }

    if (DATES.test(line) && line.length < 48) {
      flush();
      blocks.push({ id: blocks.length, kind: "dates", text: line });
      continue;
    }

    /* A job title is the line that sits directly above its dates. */
    const next = nextNonBlank(i + 1);
    if (next && DATES.test(next.trim()) && next.trim().length < 48 && !BULLET.test(next)) {
      flush();
      blocks.push({ id: blocks.length, kind: "role", text: line });
      continue;
    }

    /* Otherwise prose — and a wrapped paragraph is one block. */
    if (open?.kind === "text") open.parts.push(line);
    else {
      flush();
      open = { kind: "text", parts: [line] };
    }
  }
  flush();
  return blocks;
}

/* ------------------------------------------------------------ The marks --- */

/**
 * What a highlight means, in the order a reader should feel good about it.
 *
 *   proven   a line in a job shows this
 *   once     shown, but only in one place
 *   similar  something close, not the thing itself
 *   listed   named in the skills list, shown in no job
 *   rewrite  true, but worded so it earns less than it should
 */
export type MarkKind = "proven" | "once" | "similar" | "listed" | "rewrite";

export interface LensMark {
  id: string;
  kind: MarkKind;
  blockId: number;
  /** For a mark on a single word: its character range in the block. */
  range?: [number, number];
  /** The requirement this answers. Absent for a rewrite. */
  skill?: string;
  /** The job's own sentence asking for it. */
  asked?: string;
  /** One sentence, said the way a person would say it. */
  note: string;
  /** What to do about it, when there is something to do. */
  fix?: string | null;
  rewrite?: { recommended: string; why: string; needs: string | null };
  /** Whole points this could still add. Zero when there is nothing to gain. */
  points: number;
  minutes: number;
}

export interface LensRequirement {
  id: string;
  skill: string;
  required: boolean;
  state: MatchStrength;
  label: string;
  /** The highlight that answers it, or null when nothing on the page does. */
  markId: string | null;
  asked: string;
  note: string;
  fix: string | null;
  points: number;
}

export interface Lens {
  blocks: CvBlock[];
  marks: LensMark[];
  requirements: LensRequirement[];
  counts: {
    total: number;
    /** Shown in a job — proven or shown once. */
    shown: number;
    similar: number;
    listed: number;
    missing: number;
    rewrites: number;
  };
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(BULLET, "")
    .replace(/[“”"']/g, "")
    .replace(/\s+/g, " ")
    .trim();

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** The block a quote came from, or null — never a guess. */
function blockForQuote(blocks: CvBlock[], quote: string): CvBlock | null {
  const q = norm(quote).replace(/…$/, "").trim();
  if (q.length < 8) return null;
  const whole = blocks.find((b) => norm(b.text).includes(q));
  if (whole) return whole;
  /* Evidence is sometimes clipped; the first 48 characters still identify a line. */
  const head = q.slice(0, 48);
  const byHead = blocks.find((b) => norm(b.text).includes(head));
  if (byHead) return byHead;
  /*
   * The quote may carry more than the line does ("Senior Engineer, Acme"
   * plus its dates). Several blocks can sit inside it — the letterhead's
   * "Senior Engineer" as well as the job's own line — so take the longest,
   * which is the most specific thing the quote could have come from.
   */
  const inside = blocks
    .filter((b) => b.text.length > 20 && q.includes(norm(b.text)))
    .sort((a, b) => b.text.length - a.text.length);
  return inside[0] ?? null;
}

/**
 * The id of the block a quote came from, or null — never a guess. For
 * linking a finding to the line of the CV it is about.
 */
export function blockIdForQuote(blocks: CvBlock[], quote: string | null | undefined): number | null {
  if (!quote) return null;
  return blockForQuote(blocks, quote)?.id ?? null;
}

/** Where a skill is named in the skills list, as a character range. */
function wordInSkills(
  blocks: CvBlock[],
  skill: string,
): { block: CvBlock; range: [number, number] } | null {
  const headingAt = blocks.findIndex(
    (b) => b.kind === "heading" && /skill|technolog|tools|stack/i.test(b.text),
  );
  const candidates =
    headingAt >= 0
      ? blocks.slice(headingAt + 1).filter((b, i, all) => {
          /* Everything up to the next heading belongs to the skills section. */
          const nextHeading = all.findIndex((x) => x.kind === "heading");
          return nextHeading === -1 || i < nextHeading;
        })
      : [];

  const needle = skill.toLowerCase();
  for (const block of candidates) {
    const hay = block.text.toLowerCase();
    /*
     * Every occurrence, not just the first. In "Python, Django, Go, Google
     * Cloud" the first "go" is the tail of "Django" — rejecting it and
     * moving to the next *block* meant the real "Go", two words later, was
     * never found and the skill went unmarked.
     */
    for (let at = hay.indexOf(needle); at !== -1; at = hay.indexOf(needle, at + 1)) {
      const before = at === 0 ? " " : block.text[at - 1];
      const after = block.text[at + needle.length] ?? " ";
      /* "Go" must not light up inside "Django" or "Google". */
      if (/[a-z0-9]/i.test(before) || /[a-z0-9]/i.test(after)) continue;
      return { block, range: [at, at + needle.length] };
    }
  }
  return null;
}

/**
 * Lay one job over one CV.
 *
 * Every requirement the job has lands in exactly one of four places, so
 * the counts always add up to the total: shown in a job, close but not
 * quite, listed without being shown, or not on the page at all.
 */
export function buildLens(cvText: string, analysis: AnalysisResult): Lens {
  const blocks = parseCvBlocks(cvText);
  const marks: LensMark[] = [];
  const requirements: LensRequirement[] = [];

  analysis.skillRows.forEach((row, index) => {
    const id = `req-${index}`;
    const skill = cap(row.skill);
    const points = Math.round(row.pointsAvailable);
    let markId: string | null = null;
    let note: string;

    if (row.match === "strong" || row.match === "partial") {
      const quote = row.candidateEvidence[0]?.quote;
      const block = quote ? blockForQuote(blocks, quote) : null;
      note =
        row.match === "strong"
          ? "This line proves it. Nothing to change here."
          : "You show this once, here. One more example in another job would make it stronger.";
      if (block) {
        markId = `mark-${id}`;
        marks.push({
          id: markId,
          kind: row.match === "strong" ? "proven" : "once",
          blockId: block.id,
          skill,
          asked: row.requirement.quote,
          note,
          fix: row.match === "partial" ? row.gap : null,
          points,
          minutes: row.effortMinutes ?? 0,
        });
      }
    } else if (row.match === "weak") {
      const quote = row.relatedEvidence[0]?.quote ?? row.candidateEvidence[0]?.quote;
      const block = quote ? blockForQuote(blocks, quote) : null;
      note = "This is close, but it does not say it directly.";
      if (block) {
        markId = `mark-${id}`;
        marks.push({
          id: markId,
          kind: "similar",
          blockId: block.id,
          skill,
          asked: row.requirement.quote,
          note,
          fix: row.gap,
          points,
          minutes: row.effortMinutes ?? 0,
        });
      }
    } else if (row.match === "needs-evidence") {
      const found = wordInSkills(blocks, row.skill);
      note = "You list this, but none of your jobs show you using it.";
      if (found) {
        markId = `mark-${id}`;
        marks.push({
          id: markId,
          kind: "listed",
          blockId: found.block.id,
          range: found.range,
          skill,
          asked: row.requirement.quote,
          note,
          fix: row.gap,
          points,
          minutes: row.effortMinutes ?? 0,
        });
      }
    } else {
      note =
        "Nothing in your CV mentions this. If you have done it, add it. If you have not, no rewrite will fix it.";
    }

    requirements.push({
      id,
      skill,
      required: row.importance === "required",
      state: row.match,
      label: MATCH_LABEL[row.match],
      markId,
      asked: row.requirement.quote,
      note,
      fix: row.match === "missing" ? null : row.gap,
      points,
    });
  });

  /* Lines that are true but worded so they earn less than they should. */
  analysis.cvSuggestions.forEach((suggestion, index) => {
    const block = blockForQuote(blocks, suggestion.original);
    if (!block) return;
    marks.push({
      id: `rewrite-${index}`,
      kind: "rewrite",
      blockId: block.id,
      note: "This line could say more.",
      rewrite: {
        recommended: suggestion.recommended,
        why: suggestion.why,
        needs: suggestion.needsInput ? (suggestion.inputNeeded ?? null) : null,
      },
      points: 0,
      minutes: 0,
    });
  });

  const count = (...states: MatchStrength[]) =>
    requirements.filter((r) => states.includes(r.state)).length;

  return {
    blocks,
    marks,
    requirements,
    counts: {
      total: requirements.length,
      shown: count("strong", "partial"),
      similar: count("weak"),
      listed: count("needs-evidence"),
      missing: count("missing"),
      rewrites: marks.filter((m) => m.kind === "rewrite").length,
    },
  };
}
