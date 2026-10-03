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
 *
 * ## Breadth
 *
 * The list was eleven software sectors. A nursing post, a teaching post and a
 * construction listing all came back with no industry, and a satellite
 * operator came back as **Security** because one responsibility bullet said
 * "work with security on compliance". The sectors below cover the listings
 * the parser is actually given, and the ranking in `rankIndustries` decides
 * between them by where the words sit rather than by list order.
 */
export const INDUSTRY_HINTS: { re: RegExp; label: string }[] = [
  {
    re: /\b(payments?|fintech|banking|financial infrastructure|ledger|billing|card issuing|neobank|lending|wealth management|asset management|hedge fund|investment bank\w*|trading desk|capital markets)\b/i,
    label: "Fintech / payments",
  },
  {
    re: /\b(insurance|insurer|underwriting|actuarial|claims handling|insurtech)\b/i,
    label: "Insurance",
  },
  {
    re: /\b(marketplace|e-?commerce|retail|checkout|merchants?|online store|storefront)\b/i,
    label: "Marketplace / commerce",
  },
  {
    re: /\b(healthcare|clinical|patients?|hipaa|ehr|nhs|hospital|nursing|medical|pharma\w*|biotech\w*|life sciences|clinicians?|care home|gp practice)\b/i,
    label: "Healthcare",
  },
  {
    re: /\b(b2b saas|enterprise software|crm|erp)\b/i,
    label: "B2B SaaS",
  },
  {
    re: /\b(developer (tools|platform|experience)|devtools|internal platform|infrastructure team|platform engineering)\b/i,
    label: "Developer tools / platform",
  },
  {
    re: /\b(media|video streaming|music streaming|streaming (?:service|platform)|publishing|music|video|podcast|content platform|broadcast\w*|newsroom)\b/i,
    label: "Media / streaming",
  },
  {
    re: /\b(machine learning|recommendation|personalisation|personalization|data platform|analytics platform|data engineering|data pipelines?|data warehouse|streaming data|data scien\w+|forecasting|predictive model\w*)\b/i,
    label: "Data / ML platform",
  },
  { re: /\b(gaming|game studio|video games?)\b/i, label: "Gaming" },
  {
    re: /\b(logistics|supply chain|fulfil?lment|last[- ]mile|warehouse|warehousing|freight|haulage|shipping)\b/i,
    label: "Logistics",
  },
  {
    re: /\b(travel|hospitality|booking|stays|hotel|restaurant|catering|airline|caf[eé]|barista|bar staff|front of house|kitchen|chef)\b/i,
    label: "Travel & hospitality",
  },
  {
    re: /\b(cyber ?security|information security|infosec|threat detection|siem|penetration test\w*|security operations|soc analyst)\b/i,
    label: "Security",
  },
  {
    re: /\b(robotics|robots?|autonomous (?:vehicles?|systems?|warehouse)|hardware|embedded systems?|iot|drones?|fleet[- ]control)\b/i,
    label: "Robotics & hardware",
  },
  {
    re: /\b(aerospace|satellites?|spacecraft|space (?:industry|sector|systems)|defence|defense|avionics|ground[- ]station|launch vehicle)\b/i,
    label: "Aerospace & defence",
  },
  {
    re: /\b(public sector|civil service|local authority|council|government|ministry|department for|police|fire service)\b/i,
    label: "Public sector",
  },
  {
    re: /\b(school|teaching|teacher|pupils?|students?|curriculum|classroom|university|academic|higher education|edtech|ofsted|qts|sixth form)\b/i,
    label: "Education",
  },
  {
    re: /\b(law firm|solicitors?|barristers?|legal (?:practice|services)|litigation|conveyancing|paralegal|chambers)\b/i,
    label: "Legal",
  },
  {
    re: /\b(construction|civil engineering|site manager|contractor|building services|surveying|quantity surveyor|architecture practice|cscs)\b/i,
    label: "Construction & engineering",
  },
  {
    re: /\b(manufacturing|factory|production line|assembly line|plant|cnc|lean manufacturing|fabrication|forklift|warehouse operative)\b/i,
    label: "Manufacturing & operations",
  },
  {
    re: /\b(energy|utilities|utility|renewables?|solar|wind farm|oil and gas|oil & gas|power grid|national grid|nuclear)\b/i,
    label: "Energy & utilities",
  },
  {
    re: /\b(telecoms?|telecommunications|mobile network|broadband|5g|fibre|carrier)\b/i,
    label: "Telecoms",
  },
  {
    re: /\b(automotive|vehicles?|oem|electric vehicles?|ev charging|motorsport)\b/i,
    label: "Automotive",
  },
  {
    re: /\b(consultancy|consulting firm|management consulting|professional services|advisory)\b/i,
    label: "Consulting & professional services",
  },
  {
    re: /\b(charity|non-?profit|ngo|foundation|social enterprise|fundraising)\b/i,
    label: "Charity & non-profit",
  },
  {
    re: /\b(marketing agency|advertising|ad agency|creative agency|brand agency|digital agency|paid media|seo agency)\b/i,
    label: "Marketing & advertising",
  },
  {
    re: /\b(recruitment|staffing|talent acquisition|hr software|people operations)\b/i,
    label: "Recruitment & HR",
  },
  {
    re: /\b(real estate|property management|estate agency|lettings|proptech|landlord)\b/i,
    label: "Real estate",
  },
];

/**
 * Every industry this text signals, strongest first.
 *
 * A mention in the title, the header or the "about" block is worth far more
 * than one in a responsibilities bullet: the first says what the company is,
 * the second says what the job touches. Each hint is scored by how many times
 * it appears, with early lines weighted up, and the ranking decides — so a
 * satellite operator whose bullets mention security is Aerospace, not
 * Security. Ties fall back to list order, as before.
 */
export function rankIndustries(
  text: string,
  lines: string[] = text.split(/\r?\n/),
): { label: string; score: number; evidence: string | null }[] {
  const head = lines.slice(0, 8);
  const ranked = INDUSTRY_HINTS.map((hint) => {
    const global = new RegExp(hint.re.source, "gi");
    const total = text.match(global)?.length ?? 0;
    if (!total) return null;
    const early = head.reduce((count, line) => count + (line.match(global)?.length ?? 0), 0);
    const evidence =
      lines
        .map((entry) => entry.trim())
        .find((entry) => entry.length > 20 && entry.length < 240 && hint.re.test(entry)) ?? null;
    return { label: hint.label, score: total + early * 3, evidence };
  }).filter((entry): entry is { label: string; score: number; evidence: string | null } => entry !== null);
  return ranked.sort((a, b) => b.score - a.score);
}

/** The industry this text signals most strongly, or null. */
export function detectIndustryLabel(text: string): string | null {
  return rankIndustries(text)[0]?.label ?? null;
}

/** Every industry this text signals — a CV usually spans more than one. */
export function detectIndustryLabels(text: string): string[] {
  return rankIndustries(text).map((entry) => entry.label);
}
