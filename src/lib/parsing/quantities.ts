/**
 * Does this line state a figure a reviewer can calibrate against?
 *
 * One definition, used by both the CV parser and the interview rubric. They had
 * separate copies, and only the interview one was ever fixed to understand
 * spoken number-words — so the same sentence counted as quantified when spoken
 * aloud and unquantified when written on a CV.
 *
 * The cost of missing one is high and asymmetric. `quantifiedRatio` drives the
 * Evidence dimension *and* the "put a number on this" recommendation, so an
 * undercount tells a candidate to add figures to a bullet that already has
 * them. That is the single most credibility-destroying thing this product can
 * do: it proves it did not read the line it is commenting on.
 *
 * Measured against a real CV, the previous version missed "migrated 140 legacy
 * SQL scripts" and "after two Kafka incidents" — reporting 25% quantified where
 * the true figure was 50%.
 */

/** Spoken and written magnitudes. People write "two incidents", not "2 incidents". */
const NUMBER_WORD =
  "(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion|dozen|half|double|triple)";

/**
 * Units worth counting.
 *
 * Deliberately broad on *countable engineering nouns* — the old list stopped at
 * infrastructure words (users, requests, nodes) and so ignored the things
 * engineers most often count: scripts, pipelines, jobs, models, incidents,
 * repos, tables. A number attached to any of them is evidence of scale.
 */
const UNIT =
  "(?:%|percent|x|ms|millisecond|second|sec|min|minute|hour|day|week|month|quarter|year|" +
  "k|m|bn|gb|tb|pb|qps|rps|dau|mau|" +
  "user|customer|merchant|client|engineer|developer|person|people|team|report|" +
  "request|transaction|event|record|row|table|query|job|task|script|pipeline|model|" +
  "dataset|repo|repositor|service|endpoint|node|instance|cluster|shard|region|" +
  "incident|outage|ticket|alert|deploy|release|test|bug|feature|experiment)s?";

/**
 * Matches: `38%`, `$1.2m`, `900 million events`, `140 legacy SQL scripts`,
 * `two Kafka incidents`, `from 6 hours to 95 minutes`, `p99`, `reduced by 40`.
 *
 * `\w+(?:\s+\w+){0,2}\s+` before the unit lets a couple of adjectives sit
 * between the number and the noun — "140 **legacy SQL** scripts" is the common
 * shape and the strict version missed all of them.
 */
export const QUANTITY_RE = new RegExp(
  [
    String.raw`\d[\d,.]*\s*%`,
    String.raw`[$£€]\s*\d`,
    String.raw`\d[\d,.]*\s*(?:k|m|bn|million|billion|thousand|x)\b`,
    String.raw`\b\d[\d,.]*\s+(?:\w+\s+){0,2}${UNIT}\b`,
    String.raw`\b\d[\d,.]*\s*${UNIT}\b`,
    String.raw`\b${NUMBER_WORD}\s+(?:\w+\s+){0,2}${UNIT}\b`,
    String.raw`\bfrom\s+[\w.$]+\s*(?:\w+\s+)?to\s+[\w.$]+`,
    String.raw`\bp9[59]\b`,
    String.raw`\b(?:by|to|over|under|above|below)\s+\d[\d,.]*`,
  ].join("|"),
  "i",
);

/** True when the line states at least one calibratable figure. */
export function hasQuantity(line: string): boolean {
  return QUANTITY_RE.test(line);
}

/** Every figure in the line, for quoting back as evidence. */
export function findQuantities(line: string): string[] {
  const global = new RegExp(QUANTITY_RE.source, "gi");
  return (line.match(global) ?? []).map((match) => match.trim());
}
