import type {
  CompanyIntel,
  InterviewQuestion,
  ParsedCv,
  ParsedJob,
  QuestionCategory,
  SkillMatchRow,
} from "@/lib/types";
import { isCredential } from "@/lib/scoring/weights";
import { heldSkill } from "@/lib/scoring/engine";

/**
 * Interview question generation.
 *
 * Questions are derived from the intersection of the listing, the CV and what
 * we know about the company — never from a generic bank. Each carries:
 *   - why the candidate is likely to be asked it (traceable to the listing)
 *   - which of their own experiences is the strongest thing to talk about
 */

interface Seed {
  category: QuestionCategory;
  question: string;
  why: string;
  relevance: number;
  evidence?: string;
  followUps?: string[];
  /** The specific project or role to rehearse, when the seed knows it. */
  prepareWith?: string;
  /** The weakness this question is most likely to surface. */
  watchOut?: string;
}

/** Cut on a word boundary so quoted evidence never ends mid-word. */
function truncate(value: string, max: number): string {
  const trimmed = value.trim();
  if (trimmed.length <= max) return trimmed;
  const cut = trimmed.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[,.;:]$/, "")}…`;
}

/**
 * A quoted fragment sits inside a sentence of ours, so its own trailing
 * sentence punctuation has to go — otherwise it reads "…what you ship.'.".
 */
function fragment(value: string, max = 130): string {
  return truncate(value, max).replace(/[.;:,]+$/, "");
}

function strongestEvidenceFor(canonical: string, cv: ParsedCv): string | null {
  const skill = heldSkill(cv, canonical);
  if (!skill) return null;
  const proof = skill.evidence.find((line) => /\d/.test(line)) ?? skill.evidence[0];
  return proof ? truncate(proof, 200) : null;
}

/**
 * What this question is most likely to expose, named in advance.
 *
 * Derived from the same match verdict that produced the score, so it is never
 * a guess about the candidate's character — only a statement about what their
 * CV does and does not currently demonstrate.
 */
function watchOutFor(row: SkillMatchRow): string | null {
  switch (row.match) {
    case "missing":
      return `Your CV contains no ${row.skill} evidence at all. Decide now how you will say that — an interviewer will notice, and an honest "I haven't, here's the closest thing" lands far better than an improvised answer.`;
    case "needs-evidence":
      return `${row.skill} appears in your skills list but no role demonstrates it, so expect a follow-up asking for specifics. Have the system, the scale and your exact part in it ready.`;
    case "weak":
      return `You have adjacent experience rather than ${row.skill} itself. Be ready to name the difference before they do.`;
    case "partial":
      return `You have exactly one example of ${row.skill}. A second question on it will run out of material quickly, so prepare depth on that one rather than breadth.`;
    default:
      return null;
  }
}

function bestQuantifiedBullet(cv: ParsedCv): string | null {
  const bullets = cv.roles.flatMap((role) => role.bullets);
  const quantified = bullets.find((bullet) => /\d/.test(bullet) && bullet.length > 40);
  const chosen = quantified ?? bullets[0];
  return chosen ? truncate(chosen, 200) : null;
}

export function generateQuestions(
  job: ParsedJob,
  cv: ParsedCv,
  intel: CompanyIntel,
  skillRows: SkillMatchRow[],
): InterviewQuestion[] {
  const seeds: Seed[] = [];

  /* -- Technical: driven by required skills, hardest-first ---------------- */

  // Credentials are filtered out: the templates below name the requirement
  // inside a sentence, and a degree in one produces "How have you worked with
  // Bachelor's degree in Computer Science". A credential is held or not held —
  // there is no interview answer to give about it, and the analysis already
  // reports it as a gap where it is one.
  const requiredRows = skillRows.filter(
    (row) => row.importance === "required" && !isCredential(row.skill),
  );

  for (const row of requiredRows.slice(0, 5)) {
    const isWeak = row.match === "missing" || row.match === "weak" || row.match === "needs-evidence";
    seeds.push({
      category: "technical",
      /*
       * The requirement is quoted rather than inlined.
       *
       * Requirements are not all single nouns — "Demonstrated ownership of
       * production systems" and "cost optimisation at petabyte scale" are real
       * labels, and "a system you built using Demonstrated ownership of
       * production systems" is not a sentence. Quoting makes every phrase
       * grammatical without having to guess which ones are single words.
       */
      question: isWeak
        ? `This role asks for “${row.skill}”. What is the closest thing you have actually done, and where did it stop?`
        : `Walk me through where you have demonstrated “${row.skill}”. What were the hard parts?`,
      why: `“${row.skill}” is named as a required skill in this listing${
        row.evidence && row.match !== "missing" ? `, and your CV shows: ${row.evidence.toLowerCase()}` : ""
      }.`,
      // A required skill you cannot evidence is *more* likely to be probed.
      relevance: isWeak ? 96 : 88,
      evidence:
        strongestEvidenceFor(row.canonical, cv) ??
        (isWeak
          ? "You have no direct evidence for this in your CV. Prepare an honest framing: the closest thing you have done, and how you would close the gap."
          : undefined),
      followUps: isWeak
        ? [`What would you need to learn to be productive with “${row.skill}” in your first month?`]
        : [
            `What would you do differently if you rebuilt it today?`,
            `How did you know it was working?`,
          ],
      // Naming the specific soft spot beforehand is the difference between
      // being surprised by a follow-up and having an answer ready for it.
      watchOut: watchOutFor(row) ?? undefined,
    });
  }

  /* -- Role-specific: driven by the responsibilities section -------------- */

  for (const responsibility of job.responsibilities.slice(0, 3)) {
    seeds.push({
      category: "role-specific",
      // Single quotes: the UI wraps every question in double quotes, so an
      // embedded double quotation would nest confusingly.
      question: `This role involves ‘${fragment(responsibility)}’. When have you done something comparable?`,
      why: "This is taken word for word from the responsibilities section of the listing, so it is close to certain to come up in some form.",
      relevance: 90,
      evidence: bestQuantifiedBullet(cv) ?? undefined,
    });
  }

  /* -- Behavioural: calibrated to the level being hired for --------------- */

  const seniorityLevel = job.seniority ?? cv.seniority;
  const isSenior =
    seniorityLevel === "senior" ||
    seniorityLevel === "staff" ||
    seniorityLevel === "principal" ||
    seniorityLevel === "manager" ||
    seniorityLevel === "director";

  seeds.push({
    category: "behavioural",
    question: "Tell me about a time you had to make a difficult technical tradeoff.",
    why: "Effectively universal at this level, and it is where most candidates under-perform by describing the decision without describing the consequence.",
    relevance: 92,
    evidence: bestQuantifiedBullet(cv) ?? undefined,
    followUps: ["What did you give up?", "How did it turn out six months later?"],
  });

  if (isSenior) {
    seeds.push({
      category: "behavioural",
      question: "Describe a time you changed the direction of a project that was already underway.",
      why: `This listing is at ${seniorityLevel} level, where interviewers probe for judgement and influence rather than execution alone.`,
      relevance: 84,
      evidence:
        (cv.evidence.leadershipSignals[0]
          ? truncate(cv.evidence.leadershipSignals[0], 200)
          : null) ??
        "Your CV does not currently show ownership signals — pick an example where you decided, not one where you contributed.",
    });
  }

  seeds.push({
    category: "behavioural",
    question: "Tell me about something you shipped that did not work out.",
    why: "Standard, and specifically useful to interviewers because the answer is hard to rehearse convincingly.",
    relevance: 76,
  });

  /* -- Company-specific: only where we have real grounding ---------------- */

  if (intel.hasDeepResearch) {
    // "Why us" is close to universal, and the useful part is not the question
    // — it is knowing what this company actually rewards in the answer. So the
    // sourced claims go into the reasoning, and the question stays natural.
    const observed = intel.values.filter((value) => value.basis === "observed");
    if (observed.length) {
      seeds.push({
        category: "company",
        question: `Why ${intel.company}?`,
        why: `Near-universal, and usually answered badly. What ${intel.company} appears to value publicly: ${observed
          .slice(0, 2)
          .map((value) => value.text)
          .join(" ")}`,
        relevance: 82,
        evidence:
          "Answer with something specific to them that connects to work you have actually done — not their mission statement.",
      });
    }

    const themes = intel.interviewSignals.slice(0, 2);
    if (themes.length) {
      seeds.push({
        category: "company",
        question: `Walk me through how you would approach a design problem here.`,
        why: `Expected themes at ${intel.company}: ${themes.map((theme) => theme.text).join(" ")}${
          themes.every((theme) => theme.basis === "inferred")
            ? " (Inferred from the listing and public positioning — treat as a likely theme, not a certainty.)"
            : ""
        }`,
        relevance: 74,
      });
    }
  }

  if (job.industry) {
    seeds.push({
      category: "company",
      question: `What do you find interesting about ${job.industry.toLowerCase()} as a problem space?`,
      why: `The listing signals ${job.industry.toLowerCase()}. Domain motivation is a common screen, especially where the domain has real constraints.`,
      relevance: 70,
    });
  }

  /* -- Experience: probing the CV's own weak points ----------------------- */

  if (cv.evidence.quantifiedRatio < 0.5) {
    seeds.push({
      category: "experience",
      question: "What was the measurable impact of your most recent project?",
      why: "Your CV describes responsibilities more than outcomes, which reliably prompts interviewers to ask for numbers directly.",
      relevance: 86,
      evidence:
        "Prepare a number you can defend — latency, throughput, cost, revenue, or users affected — before the interview.",
    });
  }

  if (cv.gaps.length) {
    seeds.push({
      category: "experience",
      question: `Can you walk me through your timeline? I see ${cv.gaps[0]}.`,
      why: "Your CV has a gap between dated roles. Gaps are common and rarely disqualifying, but you should have a one-sentence answer ready.",
      relevance: 64,
    });
  }

  return seeds
    .sort((a, b) => b.relevance - a.relevance)
    .map((seed, index) => ({
      id: `q${index + 1}`,
      category: seed.category,
      question: seed.question,
      why: seed.why,
      relevance: seed.relevance >= 85 ? "high" : seed.relevance >= 70 ? "medium" : "low",
      relevanceScore: seed.relevance,
      yourEvidence: seed.evidence ?? null,
      followUps: seed.followUps ?? [],
      prepareWith: seed.prepareWith ?? locateAnswerMaterial(seed.evidence ?? null, cv),
      watchOut: seed.watchOut ?? null,
    }));
}

/**
 * Which of the candidate's own projects to build the answer from.
 *
 * "Prepare an example" is the kind of advice this product exists to avoid. If
 * the quoted evidence came from a specific role, name that role — the candidate
 * then knows exactly which story to rehearse rather than choosing under
 * pressure.
 */
function locateAnswerMaterial(evidence: string | null, cv: ParsedCv): string | null {
  if (!evidence) return null;
  const needle = evidence.replace(/…$/, "").trim().slice(0, 40);
  if (needle.length < 12) return null;

  for (const role of cv.roles) {
    if (role.bullets.some((bullet) => bullet.includes(needle))) {
      return `${role.title} at ${role.company}`;
    }
  }
  for (const project of cv.projects) {
    if (project.description.includes(needle)) return project.name;
  }
  return null;
}

/** Questions the candidate should ask, grounded in this specific listing. */
export function questionsToAsk(job: ParsedJob, intel: CompanyIntel): string[] {
  const out: string[] = [];

  if (job.responsibilities[0]) {
    out.push(
      `You describe this role as “${fragment(job.responsibilities[0], 110)}”. What does that look like in the first 90 days?`,
    );
  }
  out.push("What would make you look back in six months and say this hire went unusually well?");

  const required = job.requirements.filter((requirement) => requirement.importance === "required");
  if (required.length >= 2) {
    out.push(
      `The listing names both ${required[0].label} and ${required[1].label}. Which one does the team actually spend most of its time on?`,
    );
  }
  out.push(...intel.conversationTopics.slice(0, 2).map((topic) => topic.replace(/^Ask how/, "How")));
  out.push("What is the thing about this team that people only learn once they have joined?");

  return out.slice(0, 6);
}
