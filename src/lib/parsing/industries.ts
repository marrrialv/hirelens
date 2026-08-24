/**
 * One industry taxonomy, used to read both sides.
 *
 * The CV parser and the job parser each carried their own list, and they had
 * drifted: the CV list knew Media/streaming and Gaming, the job list did not;
 * the job list knew "financial infrastructure" and "developer experience", the
 * CV list did not.
 *
 * The consequence is worse than a missing label. Industry match is scored by
 * comparing the two sides, so a term present in only one list can never match —
 * a candidate whose CV reads "Media" applying to a music-streaming role was
 * told the listing "does not signal a specific industry", and the dimension
 * fell back to a neutral 65 that was neither a match nor a miss. Reading both
 * sides with different vocabularies makes the comparison meaningless.
 */
export const INDUSTRY_HINTS: { re: RegExp; label: string }[] = [
  {
    re: /\b(payments?|fintech|banking|financial infrastructure|ledger|billing|card issuing)\b/i,
    label: "Fintech / payments",
  },
  {
    re: /\b(marketplace|e-?commerce|retail|checkout|merchants?)\b/i,
    label: "Marketplace / commerce",
  },
  { re: /\b(healthcare|clinical|patient|hipaa|ehr)\b/i, label: "Healthcare" },
  {
    re: /\b(b2b saas|enterprise software|crm|erp)\b/i,
    label: "B2B SaaS",
  },
  {
    re: /\b(developer (tools|platform|experience)|devtools|internal platform|infrastructure team|platform engineering)\b/i,
    label: "Developer tools / platform",
  },
  {
    re: /\b(media|streaming|publishing|music|video|podcast|content platform)\b/i,
    label: "Media / streaming",
  },
  {
    re: /\b(machine learning|recommendation|personalisation|personalization|data platform|analytics platform)\b/i,
    label: "Data / ML platform",
  },
  { re: /\b(gaming|game studio)\b/i, label: "Gaming" },
  {
    re: /\b(logistics|supply chain|fulfil?lment|last[- ]mile)\b/i,
    label: "Logistics",
  },
  {
    re: /\b(travel|hospitality|booking|stays)\b/i,
    label: "Travel & hospitality",
  },
  { re: /\b(security|cyber ?security|threat detection|siem)\b/i, label: "Security" },
];

/** The first industry this text signals, or null. */
export function detectIndustryLabel(text: string): string | null {
  return INDUSTRY_HINTS.find((hint) => hint.re.test(text))?.label ?? null;
}

/** Every industry this text signals — a CV usually spans more than one. */
export function detectIndustryLabels(text: string): string[] {
  return INDUSTRY_HINTS.filter((hint) => hint.re.test(text)).map((hint) => hint.label);
}
