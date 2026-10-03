import type { SkillCategory } from "@/lib/types";

/**
 * Shared skill taxonomy.
 *
 * Both the CV parser and the job parser normalise through this table, so a CV
 * saying "Postgres" and a listing saying "PostgreSQL" resolve to the same
 * canonical key and can be compared honestly.
 */

export interface SkillDefinition {
  canonical: string;
  label: string;
  category: SkillCategory;
  aliases: string[];
  /** Canonical keys that partially satisfy this one (adjacent experience). */
  adjacent?: string[];
  /**
   * Phrases that veto a match on the same line — the term appears, but as part
   * of a longer phrase meaning something else entirely.
   *
   * A risk-management listing asked for "Value-at-Risk, stress testing,
   * liquidity modeling", and the matcher reported that the role required
   * **Testing**, then scored a risk analyst as missing it. Word boundaries were
   * never the problem: "testing" genuinely is in the line. It just isn't the
   * software practice, and telling a quant they lack QA experience is worse
   * than saying nothing.
   */
  not?: string[];
}

export const SKILLS: SkillDefinition[] = [
  // Languages
  { canonical: "python", label: "Python", category: "language", aliases: ["python3", "py"] },
  { canonical: "javascript", label: "JavaScript", category: "language", aliases: ["js", "es6", "ecmascript"] },
  { canonical: "typescript", label: "TypeScript", category: "language", aliases: ["ts"], adjacent: ["javascript"] },
  { canonical: "go", label: "Go", category: "language", aliases: ["golang"] },
  { canonical: "java", label: "Java", category: "language", aliases: [] },
  { canonical: "kotlin", label: "Kotlin", category: "language", aliases: [], adjacent: ["java"] },
  { canonical: "ruby", label: "Ruby", category: "language", aliases: ["ruby on rails", "rails"] },
  { canonical: "rust", label: "Rust", category: "language", aliases: [] },
  { canonical: "csharp", label: "C#", category: "language", aliases: ["c sharp", ".net", "dotnet"] },
  { canonical: "cpp", label: "C++", category: "language", aliases: ["c plus plus"] },
  { canonical: "scala", label: "Scala", category: "language", aliases: [], adjacent: ["java"] },
  { canonical: "php", label: "PHP", category: "language", aliases: [] },
  { canonical: "swift", label: "Swift", category: "language", aliases: [] },

  // Frameworks
  { canonical: "react", label: "React", category: "framework", aliases: ["react.js", "reactjs"] },
  { canonical: "nextjs", label: "Next.js", category: "framework", aliases: ["next js", "nextjs"], adjacent: ["react"] },
  { canonical: "node", label: "Node.js", category: "framework", aliases: ["node js", "nodejs", "node"] },
  { canonical: "django", label: "Django", category: "framework", aliases: [], adjacent: ["python"] },
  { canonical: "flask", label: "Flask", category: "framework", aliases: [], adjacent: ["python"] },
  { canonical: "fastapi", label: "FastAPI", category: "framework", aliases: [], adjacent: ["python"] },
  { canonical: "spring", label: "Spring", category: "framework", aliases: ["spring boot"], adjacent: ["java"] },
  { canonical: "graphql", label: "GraphQL", category: "framework", aliases: [] },
  { canonical: "grpc", label: "gRPC", category: "framework", aliases: [] },
  { canonical: "rest", label: "REST APIs", category: "framework", aliases: ["rest api", "rest apis", "restful", "http api", "rest services", "rest endpoints"] },

  // Cloud & infra
  { canonical: "aws", label: "AWS", category: "cloud", aliases: ["amazon web services", "ec2", "s3", "lambda"] },
  { canonical: "gcp", label: "GCP", category: "cloud", aliases: ["google cloud", "google cloud platform"] },
  { canonical: "azure", label: "Azure", category: "cloud", aliases: ["microsoft azure"] },
  { canonical: "kubernetes", label: "Kubernetes", category: "infrastructure", aliases: ["k8s", "eks", "gke"] },
  { canonical: "docker", label: "Docker", category: "infrastructure", aliases: ["containers", "containerization"] },
  { canonical: "terraform", label: "Terraform", category: "infrastructure", aliases: ["iac", "infrastructure as code"] },
  { canonical: "ci-cd", label: "CI/CD", category: "infrastructure", aliases: ["continuous integration", "continuous delivery", "github actions", "jenkins", "circleci"] },
  { canonical: "linux", label: "Linux", category: "infrastructure", aliases: ["unix"] },
  { canonical: "observability", label: "Observability", category: "infrastructure", aliases: ["monitoring", "datadog", "prometheus", "grafana", "opentelemetry"] },

  // Data
  { canonical: "sql", label: "SQL", category: "data", aliases: ["ansi sql"] },
  { canonical: "postgresql", label: "PostgreSQL", category: "data", aliases: ["postgres", "psql"], adjacent: ["sql"] },
  { canonical: "mysql", label: "MySQL", category: "data", aliases: [], adjacent: ["sql"] },
  { canonical: "mongodb", label: "MongoDB", category: "data", aliases: ["mongo", "nosql"] },
  { canonical: "redis", label: "Redis", category: "data", aliases: ["memcached", "caching layer"] },
  { canonical: "kafka", label: "Kafka", category: "data", aliases: ["event streaming", "pub/sub", "kinesis"] },
  { canonical: "spark", label: "Spark", category: "data", aliases: ["apache spark", "pyspark"] },
  { canonical: "airflow", label: "Airflow", category: "data", aliases: ["dagster", "data pipelines", "etl"] },
  { canonical: "snowflake", label: "Snowflake", category: "data", aliases: ["bigquery", "redshift", "data warehouse"] },
  { canonical: "ml", label: "Machine learning", category: "data", aliases: ["machine learning", "ml", "pytorch", "tensorflow", "scikit-learn"] },

  // Practices
  { canonical: "distributed-systems", label: "Distributed systems", category: "practice", aliases: ["distributed system", "microservices", "service oriented"] },
  { canonical: "system-design", label: "System design", category: "practice", aliases: ["architecture design", "systems architecture", "technical design"] },
  { canonical: "scalability", label: "Scalability", category: "practice", aliases: ["high throughput", "high availability", "load balancing", "horizontal scaling"] },
  { canonical: "testing", label: "Testing", category: "practice", aliases: ["unit tests", "integration tests", "test coverage", "tdd"], not: ["stress testing", "stress-testing", "backtesting", "back testing", "scenario testing", "user testing", "usability testing", "a/b testing", "drug testing"] },
  { canonical: "code-review", label: "Code review", category: "practice", aliases: ["peer review"] },
  { canonical: "agile", label: "Agile", category: "practice", aliases: ["scrum", "kanban", "sprint planning"] },
  { canonical: "mentorship", label: "Mentorship", category: "practice", aliases: ["mentoring", "coaching engineers", "onboarding engineers"] },
  { canonical: "technical-leadership", label: "Technical leadership", category: "practice", aliases: ["tech lead", "led a team", "team lead", "engineering lead"] },
  { canonical: "security", label: "Security", category: "practice", aliases: ["appsec", "secure coding", "threat modeling", "pci"] },
  { canonical: "performance", label: "Performance engineering", category: "practice", aliases: ["latency optimization", "latency optimisation", "performance tuning", "p99", "p95", "web performance", "time to interactive", "load time", "render performance", "throughput optimization", "bundle size", "core web vitals", "profiling"] },

  // Domains
  { canonical: "payments", label: "Payments", category: "domain", aliases: ["billing systems", "fintech", "transactions", "ledger"] },
  { canonical: "marketplace", label: "Marketplace", category: "domain", aliases: ["two-sided marketplace", "e-commerce", "ecommerce"] },
  { canonical: "healthcare", label: "Healthcare", category: "domain", aliases: ["hipaa", "clinical", "ehr"] },
  { canonical: "saas", label: "B2B SaaS", category: "domain", aliases: ["b2b saas", "saas", "enterprise software"] },
  { canonical: "developer-tools", label: "Developer tools", category: "domain", aliases: ["devtools", "developer platform", "internal platform"] },

  // Tooling
  { canonical: "git", label: "Git", category: "tooling", aliases: ["github", "gitlab", "version control"] },
  { canonical: "jira", label: "Jira", category: "tooling", aliases: ["linear", "issue tracking"] },
];

const LOOKUP = new Map<string, SkillDefinition>();
for (const skill of SKILLS) {
  LOOKUP.set(skill.canonical, skill);
  LOOKUP.set(skill.label.toLowerCase(), skill);
  for (const alias of skill.aliases) LOOKUP.set(alias.toLowerCase(), skill);
}

export function getSkill(canonical: string): SkillDefinition | undefined {
  return LOOKUP.get(canonical.toLowerCase());
}

/** Every searchable phrase, longest first so "system design" beats "design". */
/*
 * Canonical keys that are ordinary English words are not detection phrases.
 *
 * The canonical is an identifier — "performance" for Performance engineering,
 * "security" for Security — and it was being matched as text, so "query
 * performance" and "work with security on compliance" each produced a
 * recognised requirement the listing never asked for. A canonical is used for
 * matching only when it is also the label or an alias, or is not a plain word.
 */
const GENERIC_WORD = /^[a-z]+$/;
const PHRASES: { phrase: string; skill: SkillDefinition }[] = [];
for (const skill of SKILLS) {
  const named = new Set([skill.label.toLowerCase(), ...skill.aliases.map((alias) => alias.toLowerCase())]);
  const all = [...named];
  if (!GENERIC_WORD.test(skill.canonical) || named.has(skill.canonical)) all.push(skill.canonical);
  for (const phrase of new Set(all)) {
    PHRASES.push({ phrase, skill });
  }
}
PHRASES.sort((a, b) => b.phrase.length - a.phrase.length);

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Find every taxonomy skill mentioned in a block of text, with the line that
 * mentioned it. Matching is word-boundary aware so "go" does not match "going".
 */
export function detectSkills(
  text: string,
): Map<string, { skill: SkillDefinition; lines: Set<string> }> {
  const found = new Map<string, { skill: SkillDefinition; lines: Set<string> }>();
  const lines = text
    .split(/\r?\n/)
    // Drop the bullet glyph so evidence reads as a sentence when quoted back.
    .map((line) => line.replace(/^\s*([•▪◦*\-–—]|\d+[.)])\s+/, "").trim())
    .filter(Boolean);

  for (const line of lines) {
    const haystack = line.toLowerCase();
    for (const { phrase, skill } of PHRASES) {
      // C++ / C# contain regex-special characters; escape then bound.
      const pattern = new RegExp(`(^|[^a-z0-9+#.])${escapeRegex(phrase)}($|[^a-z0-9+#])`, "i");
      if (!pattern.test(haystack)) continue;
      // The term is here, but a longer phrase on this line changes what it means.
      if (skill.not?.some((veto) => haystack.includes(veto))) continue;
      const entry = found.get(skill.canonical) ?? { skill, lines: new Set<string>() };
      entry.lines.add(line);
      found.set(skill.canonical, entry);
    }
  }
  return found;
}
