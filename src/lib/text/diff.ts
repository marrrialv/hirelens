/**
 * A word-level diff, for showing what a rewrite actually changed.
 *
 * The CV page shows an original line and a recommended replacement. Side by
 * side they are two paragraphs of similar-looking prose, and finding the
 * difference is the reader's job — which is exactly the work the product should
 * be doing. Marking the changed words turns "here is a new sentence" into "here
 * is what moved", and that is the difference between a suggestion someone
 * evaluates and one they skim past.
 *
 * Word-level rather than character-level on purpose. A character diff on
 * "delivered" → "shipped" marks a scatter of letters inside two words and reads
 * as noise; marking whole words says the thing that changed.
 *
 * Deterministic and local: this is a plain LCS, no model involved. CV bullets
 * are short, so the O(n·m) table costs nothing at these sizes.
 */

export type DiffKind = "same" | "added" | "removed";

export interface DiffToken {
  text: string;
  kind: DiffKind;
}

/**
 * Split into words while keeping the whitespace attached, so the tokens can be
 * concatenated back into the original string without guessing where spaces go.
 */
function tokenize(input: string): string[] {
  return input.match(/\S+\s*/g) ?? [];
}

/** Compare ignoring case and edge punctuation — "Owned" and "owned," are the same word. */
function normalise(token: string): string {
  return token.trim().toLowerCase().replace(/^[^\w]+|[^\w%]+$/g, "");
}

/**
 * Longest common subsequence over words.
 *
 * Returns, for each side, the tokens tagged as kept or changed. The `same`
 * tokens are shared between both outputs, which is what lets the two columns
 * line up visually even though they are rendered independently.
 */
export function diffWords(
  before: string,
  after: string,
): { before: DiffToken[]; after: DiffToken[]; changed: boolean } {
  const a = tokenize(before);
  const b = tokenize(after);
  const na = a.map(normalise);
  const nb = b.map(normalise);

  // table[i][j] = LCS length of a[i..] and b[j..]
  const table: number[][] = Array.from({ length: a.length + 1 }, () =>
    new Array<number>(b.length + 1).fill(0),
  );
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      table[i][j] =
        na[i] === nb[j]
          ? table[i + 1][j + 1] + 1
          : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }

  const beforeTokens: DiffToken[] = [];
  const afterTokens: DiffToken[] = [];
  let i = 0;
  let j = 0;

  while (i < a.length && j < b.length) {
    if (na[i] === nb[j]) {
      beforeTokens.push({ text: a[i], kind: "same" });
      afterTokens.push({ text: b[j], kind: "same" });
      i++;
      j++;
    } else if (table[i + 1][j] >= table[i][j + 1]) {
      beforeTokens.push({ text: a[i], kind: "removed" });
      i++;
    } else {
      afterTokens.push({ text: b[j], kind: "added" });
      j++;
    }
  }
  while (i < a.length) beforeTokens.push({ text: a[i++], kind: "removed" });
  while (j < b.length) afterTokens.push({ text: b[j++], kind: "added" });

  return {
    before: beforeTokens,
    after: afterTokens,
    changed:
      beforeTokens.some((t) => t.kind !== "same") ||
      afterTokens.some((t) => t.kind !== "same"),
  };
}
