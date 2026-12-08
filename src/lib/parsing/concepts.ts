import { lemma } from "./requirements";

/**
 * Concepts: the work the skills taxonomy does not name, and the other words a
 * CV uses for it.
 *
 * The taxonomy recognises technologies by name. Most of what a listing asks
 * for is not a technology: managing a team, user research, accounts payable,
 * behaviour management. Those fell through to word overlap, which fails both
 * ways a checker can fail a person:
 *
 * - **Missed proof.** "Led a team of 8 support agents" against "Experience
 *   managing a team" shares no content word, so the X-Ray said the CV did not
 *   show it. The accuracy benchmark (tests/fixtures/benchmark.ts) measured
 *   39% recall on things a role plainly shows; paraphrase was the main cause.
 * - **False proof.** "Designed the firmware for a motion sensor" contains
 *   both words of "motion design", in the wrong order and with a different
 *   meaning, and was reported as proof of it.
 *
 * A concept fixes both at once. A requirement that names one is judged on the
 * concept, never on loose word overlap: the CV must contain one of its phrases
 * — the listing's own name for it, or a way a CV shows it — as a phrase, with
 * the words together and in order.
 *
 * ## What earns a place here
 *
 * A concept is added when the benchmark shows a real failure, with the phrases
 * that fix it and nothing speculative. Every `shownBy` phrase must be one that,
 * on a line of a role, a hiring manager would accept as evidence. Broad single
 * words ("team", "write", "care") are not phrases a CV can be held to.
 */

export interface Concept {
  key: string;
  label: string;
  /** How a listing names it. Any of these in a requirement selects the concept. */
  names: string[];
  /** Other ways a CV shows it. The names count as evidence too. */
  shownBy: string[];
  /** Phrases that, on the same line, mean the evidence is something else. */
  not?: string[];
}

export const CONCEPTS: Concept[] = [
  /* ------------------------------------------------------- people & teams */
  {
    key: "team-management",
    label: "Managing a team",
    names: ["managing a team", "manage a team", "team management", "people management", "line management", "managing people", "lead a team", "leading a team"],
    shownBy: ["led a team", "managed a team", "lead a team", "managed team", "line managed", "line manager", "direct reports", "supervised a team", "headed a team", "team of direct"],
  },
  {
    key: "mentoring",
    label: "Mentoring",
    names: ["mentoring", "mentor", "mentorship", "coaching junior", "coach junior"],
    shownBy: ["mentored", "coached", "mentoring", "mentor to", "coaching"],
    not: ["coach driver", "coach trip", "coach travel", "national express"],
  },
  {
    key: "recruitment",
    label: "Recruitment",
    names: ["recruitment", "recruiting", "talent acquisition", "full cycle recruiting", "end to end recruitment"],
    shownBy: ["hiring", "hired", "recruited", "recruitment", "recruiting", "interviewed candidates", "sourced candidates", "talent acquisition"],
  },
  {
    key: "stakeholder-management",
    label: "Stakeholder management",
    names: ["stakeholder management", "managing stakeholders", "stakeholder engagement", "stakeholder relationships"],
    shownBy: ["stakeholders", "stakeholder", "executive team", "senior leadership", "department heads", "heads of department", "leadership team"],
  },
  {
    key: "written-communication",
    label: "Written communication",
    names: ["written communication", "writing skills", "written english", "business writing"],
    shownBy: ["newsletter", "press release", "blog post", "copywriting", "wrote report", "drafted report", "wrote article", "written report", "proposals", "documentation"],
  },

  /* ---------------------------------------------------- research & design */
  {
    key: "user-research",
    label: "User research",
    names: ["user research", "ux research", "customer research", "design research"],
    shownBy: ["usability test", "usability testing", "user interviews", "customer interviews", "interviewed customers", "interviewed users", "user testing", "diary study", "user research"],
  },
  {
    key: "motion-design",
    label: "Motion design",
    names: ["motion design", "motion graphics", "motion designer"],
    shownBy: ["after effects", "animated", "animations", "animation", "motion graphics", "motion design"],
  },

  /* -------------------------------------------------- marketing & sales */
  {
    key: "seo",
    label: "SEO",
    names: ["seo", "search engine optimisation", "search engine optimization"],
    shownBy: ["organic search", "organic traffic", "keyword research", "target keywords", "search rankings", "search ranking", "seo"],
  },
  {
    key: "email-marketing",
    label: "Email marketing",
    names: ["email marketing", "email campaigns", "lifecycle marketing", "crm campaigns"],
    shownBy: ["email campaigns", "email campaign", "newsletter campaigns", "mailchimp", "klaviyo", "braze", "email marketing", "open rate", "email sequences"],
  },
  {
    key: "sales-pipeline",
    label: "Managing a sales pipeline",
    names: ["sales pipeline", "pipeline management", "managing a pipeline", "manage a pipeline"],
    shownBy: ["pipeline of", "sales pipeline", "deal pipeline", "owned a pipeline", "managed a pipeline", "pipeline worth", "built a pipeline"],
    not: ["data pipeline", "ci pipeline", "release pipeline", "build pipeline", "etl pipeline", "deployment pipeline"],
  },
  {
    key: "community-management",
    label: "Community management",
    names: ["community management", "community manager", "online community", "community building"],
    shownBy: ["community management", "community manager", "online community", "moderated", "community of", "discord community", "forum"],
  },

  /* ------------------------------------------------------------ support */
  {
    key: "ticketing",
    label: "Help desk ticketing",
    names: ["ticketing system", "ticketing tool", "help desk software", "helpdesk software", "zendesk", "freshdesk", "servicenow"],
    shownBy: ["zendesk", "freshdesk", "servicenow", "intercom", "jira service", "help scout", "tickets a day", "ticket queue", "resolved tickets"],
  },
  {
    key: "technical-support",
    label: "Technical support",
    names: ["technical support", "tech support", "it support", "desktop support"],
    shownBy: ["technical support", "tech support", "it support", "service desk", "help desk", "helpdesk", "troubleshot", "troubleshooting"],
  },
  {
    key: "social-care",
    label: "Social care",
    names: ["social care", "care setting", "care home", "domiciliary care", "residential care"],
    shownBy: ["social care", "care home", "care worker", "support worker", "domiciliary care", "residential care", "care assistant", "healthcare assistant"],
  },
  {
    key: "person-centred-care",
    label: "Person-centred care",
    names: ["person centred care", "person centered care", "patient centred care", "patient centered care"],
    shownBy: ["person centred", "person centered", "patient centred", "patient centered", "individual care", "care around", "care plans", "care planning"],
  },

  /* ------------------------------------------------- teaching */
  {
    key: "behaviour-management",
    label: "Behaviour management",
    names: ["behaviour management", "behavior management", "classroom management"],
    shownBy: ["behaviour management", "behavior management", "behaviour system", "behaviour policy", "behaviour plan", "behavior plan", "classroom management", "detentions"],
  },

  /* ------------------------------------------------- finance & operations */
  {
    key: "financial-forecasting",
    label: "Financial forecasting",
    names: ["financial forecasting", "financial forecast", "cash flow forecasting", "forecasting and budgeting", "budgeting and forecasting"],
    shownBy: ["cash forecast", "cash flow forecast", "revenue forecast", "budget forecast", "rolling forecast", "financial forecast", "financial forecasting", "p l forecast"],
  },
  {
    key: "accounts-payable",
    label: "Accounts payable",
    names: ["accounts payable", "purchase ledger"],
    shownBy: ["accounts payable", "purchase ledger", "supplier invoices", "supplier payments", "payment runs", "invoice processing"],
  },
  {
    key: "internal-audit",
    label: "Internal audit",
    names: ["internal audit", "internal auditing", "internal auditor"],
    shownBy: ["internal audit", "internal auditor", "internal audits", "audit committee"],
  },
  {
    key: "inventory-management",
    label: "Inventory management",
    names: ["inventory management", "managing inventory", "manage inventory", "warehouse inventory", "stock control", "inventory control", "stock management"],
    shownBy: ["stock levels", "stock control", "stock management", "managed stock", "stock takes", "stocktakes", "inventory"],
    not: ["stock market", "stock photos"],
  },
  {
    key: "supply-chain",
    label: "Supply chain",
    names: ["supply chain", "demand planning", "s op"],
    shownBy: ["supply chain", "demand planning", "procurement", "sourcing strategy", "s op"],
  },
  {
    key: "commercial-contracts",
    label: "Drafting contracts",
    names: ["commercial contracts", "drafting contracts", "contract drafting", "draft contracts", "drafting agreements"],
    shownBy: ["agreements", "contracts", "ndas", "terms and conditions", "heads of terms"],
  },
  {
    key: "subcontractor-management",
    label: "Managing subcontractors",
    names: ["managing subcontractors", "manage subcontractors", "subcontractor management", "managing sub contractors"],
    shownBy: ["managed subcontractors", "coordinated subcontractors", "supervised subcontractors", "led subcontractors", "subcontractor management", "managed sub contractors"],
  },

  /* ------------------------------------------------- data & tools */
  {
    /*
     * "Owned the on-call rotation for four services" did not show "owning an
     * on-call rotation for a system with real users": the requirement's other
     * words were not on the line. The rota is the thing asked for.
     */
    key: "on-call",
    label: "On-call",
    names: ["on call rotation", "on call rota", "on call duty", "on call duties", "on call responsibilities", "on call schedule", "being on call", "join the on call", "participate in on call"],
    shownBy: ["on call", "pagerduty", "pager duty"],
  },
  {
    key: "ab-testing",
    label: "A/B testing",
    names: ["a b testing", "ab testing", "split testing", "multivariate testing", "experimentation"],
    shownBy: ["split tests", "split test", "a b test", "a b tests", "ab tests", "experiments", "multivariate"],
  },
  {
    key: "pm-software",
    label: "Project management software",
    names: ["project management software", "project management tool", "project management tools", "jira", "asana", "trello", "monday com", "clickup", "ms project"],
    shownBy: ["jira", "asana", "trello", "monday com", "clickup", "ms project", "smartsheet", "basecamp", "linear"],
  },
  {
    key: "barista",
    label: "Barista",
    names: ["barista"],
    shownBy: ["barista", "espresso", "coffee", "latte art"],
  },
];

/* --------------------------------------------------------- normalising --- */

/** Every word of a text, lowercased, reduced, in order — stopwords kept. */
export function phraseTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[’']s\b/g, "")
    .replace(/[^a-z0-9+#]+/g, " ")
    .split(" ")
    .filter(Boolean)
    .map(lemma);
}

/**
 * Does `hay` contain `seq` as a phrase? The words must come in order, and at
 * most `gap` other words may sit between two consecutive ones — enough for "a",
 * "the" or a number ("coordinated 12 subcontractors"), not enough for the
 * words of a phrase to drift across a sentence.
 */
export function containsPhrase(hay: string[], seq: string[], gap = 2): boolean {
  if (!seq.length) return false;
  for (let start = 0; start < hay.length; start++) {
    if (hay[start] !== seq[0]) continue;
    let at = start;
    let ok = true;
    for (let k = 1; k < seq.length; k++) {
      let found = -1;
      for (let j = at + 1; j <= Math.min(hay.length - 1, at + 1 + gap); j++) {
        if (hay[j] === seq[k]) {
          found = j;
          break;
        }
      }
      if (found < 0) {
        ok = false;
        break;
      }
      at = found;
    }
    if (ok) return true;
  }
  return false;
}

interface Compiled {
  concept: Concept;
  names: string[][];
  evidence: string[][];
  not: string[][];
}

const COMPILED: Compiled[] = CONCEPTS.map((concept) => ({
  concept,
  names: concept.names.map(phraseTokens),
  evidence: [...concept.names, ...concept.shownBy].map(phraseTokens),
  not: (concept.not ?? []).map(phraseTokens),
}));

/** The concepts a requirement names. Exact phrases only, no gaps. */
export function conceptsIn(requirement: string): Concept[] {
  const tokens = phraseTokens(requirement);
  return COMPILED.filter((entry) => entry.names.some((name) => containsPhrase(tokens, name, 0))).map(
    (entry) => entry.concept,
  );
}

/** Does this CV line show the concept? */
export function lineShows(concept: Concept, line: string): boolean {
  const compiled = COMPILED.find((entry) => entry.concept.key === concept.key);
  if (!compiled) return false;
  const tokens = phraseTokens(line);
  if (compiled.not.some((veto) => containsPhrase(tokens, veto, 0))) return false;
  return compiled.evidence.some((phrase) => containsPhrase(tokens, phrase));
}
