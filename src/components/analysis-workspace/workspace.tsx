"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useReducedMotion } from "@/components/motion/use-reduced-motion";
import {
  ArrowRight,
  BookmarkPlus,
  ChevronDown,
  CircleCheck,
  CircleDashed,
  CircleHelp,
  CircleMinus,
  Info,
  LayoutGrid,
  MessageSquare,
  PenLine,
  ScanSearch,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { CompanyMark } from "@/components/ui/company-logo";
import { MatchRing } from "@/components/ui/match-ring";
import { MarkedCv } from "@/components/desk/desk";
import { ScoreComposition } from "@/components/analysis/score-composition";
import { ImproveEditor } from "@/components/analysis-workspace/improve-editor";
import type { CompanyLogo } from "@/lib/company-logo";
import type { Lens } from "@/lib/lens";
import { INVOLVEMENT_LINE, type RowInvolvement } from "@/lib/analysis/involvement";
import { MATCH_LABEL, STAGE_LABEL, type DimensionScore, type MatchStrength, type Stage } from "@/lib/types";
import { cn } from "@/lib/utils";
import { TextReveal } from "@/components/motion/text-reveal";

/**
 * The CV analysis for one job, as one workspace.
 *
 *   Overview      how well the CV fits, and why — then the ranked priorities
 *   Improve CV    the line-by-line editor: accept, edit or dismiss each change
 *   Requirements  every requirement once, grouped by how the CV answers it
 *   Full CV       the CV itself, marked up
 *   Next steps    what to do once you have read it
 *
 * Everything shown is read from the stored check. Nothing here estimates a
 * figure the engine did not compute: a points figure appears only where the
 * scoring model attributed points, and where it could not read the ad well
 * the page says so before it says anything else.
 */

export interface Priority {
  id: string;
  rank: number;
  title: string;
  required: boolean;
  track: "rewrite" | "gap";
  points: number;
  cost: number;
  minutes: number | null;
  listing: string | null;
  cv: string | null;
  cvWhere: string | null;
  cvSummary: string | null;
  reading: string | null;
  fix: string;
  alsoCovers: string[];
  blockId: number | null;
  state: "missing" | "weak" | "claimed" | "partial";
  /** Whose work the CV line describes, when it is not the candidate's own finished work. */
  involvement?: RowInvolvement;
}

export interface RequirementItem {
  id: string;
  skill: string;
  required: boolean;
  match: MatchStrength;
  group: "demonstrated" | "mentioned" | "missing" | "nice";
  asked: string | null;
  assessment: string;
  gap: string | null;
  facets: string[];
  evidence: { quote: string; where: string; blockId: number | null }[];
}

export interface Suggestion {
  key: string;
  original: string;
  recommended: string;
  why: string;
  needsInput: boolean;
  inputNeeded: string;
  found: boolean;
  blockId: number | null;
}

export interface WorkspaceData {
  id: string;
  company: string;
  role: string;
  location: string | null;
  logo: CompanyLogo | null;
  score: number;
  band: string;
  bandSentence: string;
  verdict: { kind: string; headline: string; detail: string };
  counts: { demonstrated: number; partial: number; missing: number; nice: number; total: number };
  shortBy: number;
  recoverable: number;
  warnings: string[];
  lowConfidence: boolean;
  priorities: Priority[];
  requirements: RequirementItem[];
  suggestions: Suggestion[];
  additions: { id: string; skill: string; fix: string; required: boolean }[];
  roles: { blockId: number; label: string }[];
  source: { id: string; name: string; text: string; main: boolean; changedSinceCheck: boolean } | null;
  canRewrite: boolean;
  stage: Stage | null;
  dimensions: DimensionScore[];
  /**
   * The public example (/example): the same screen, but what needs an
   * account (saving a version, the interview view, the board) leads to the
   * interview questions on the page or to sign-up instead.
   */
  example?: boolean;
}

/** Where "prepare for the interview" goes: its own view, or on the example, down the page. */
const interviewHref = (data: WorkspaceData) => (data.example ? "#interview" : `/analysis/${data.id}/interview`);

const EASE = [0.23, 1, 0.32, 1] as const;

const pts = (n: number) => (n < 1 ? "under 1 point" : `${Math.round(n)} ${Math.round(n) === 1 ? "point" : "points"}`);

/** Open a line of the marked-up CV and bring it into view. */
export function revealInCv(blockId: number) {
  document.getElementById("full-cv")?.scrollIntoView({ block: "start" });
  window.dispatchEvent(new CustomEvent("hl:reveal-block", { detail: blockId }));
}

function SectionHeading({
  title,
  line,
  right,
}: {
  title: string;
  line?: React.ReactNode;
  right?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h2 className="text-[1.5rem] font-bold tracking-[-0.025em] text-ink-strong">{title}</h2>
        {line ? <p className="mt-1 max-w-[62ch] text-body text-ink-muted">{line}</p> : null}
      </div>
      {right}
    </div>
  );
}

export function AnalysisWorkspace({ data, lens }: { data: WorkspaceData; lens: Lens }) {
  return (
    <div className="pb-6">
      <section id="overview" className="scroll-mt-28">
        <Verdict data={data} />
        <Priorities data={data} />
      </section>

      <section id="improve" className="mt-14 scroll-mt-28">
        <SectionHeading
          title="Improve your CV"
          line={
            data.source
              ? `Each change is a line of ${data.source.name} said more clearly for this job. Accept the ones that are true, edit any you would word differently, and dismiss the rest.`
              : "Add a CV and the changes for this job appear here."
          }
        />
        <ImproveEditor data={data} />
      </section>

      <section id="requirements" className="mt-14 scroll-mt-28">
        <Requirements data={data} />
      </section>

      <section id="full-cv" className="mt-14 scroll-mt-28">
        <SectionHeading
          title="Your full CV"
          line={`Marked up the way ${data.company} would read it. Tap a highlighted line to see what it shows and what it could say.`}
          right={<MarkKey />}
        />
        {data.source?.changedSinceCheck ? (
          <p className="mb-4 flex items-start gap-2 rounded-xl bg-[hsl(38_100%_95%)] px-4 py-3 text-caption text-[hsl(30_80%_28%)]">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
            You changed this CV after the job was checked, so some marks may describe the older version.
            Check the job again for a fresh reading.
          </p>
        ) : null}
        <MarkedCv lens={lens} jobName={data.company} />
      </section>

      <NextSteps data={data} />
    </div>
  );
}

/* ------------------------------------------------------------ Verdict --- */

function Verdict({ data }: { data: WorkspaceData }) {
  const reduced = useReducedMotion();
  const { counts } = data;
  /*
   * The X-Ray's three kinds of evidence, named the way the report reads
   * them, each with what it means in plain words underneath.
   */
  const parts = [
    { key: "demonstrated", n: counts.demonstrated, label: "Strong evidence", sub: "Shown in a role on your CV", fill: "bg-[hsl(152_62%_42%)]" },
    { key: "partial", n: counts.partial, label: "Partial evidence", sub: "Mentioned, but not shown", fill: "bg-[hsl(38_95%_54%)]" },
    { key: "missing", n: counts.missing, label: "Missing", sub: "Not in your CV", fill: "bg-[hsl(4_80%_62%)]" },
    { key: "nice", n: counts.nice, label: counts.nice === 1 ? "Nice-to-have" : "Nice-to-haves", sub: "Asked for, not required", fill: "bg-[hsl(214_60%_80%)]" },
  ];
  return (
    <div className="app-card relative overflow-hidden">
      <span
        aria-hidden
        className="pointer-events-none absolute -right-24 -top-32 size-[28rem] rounded-full bg-[radial-gradient(circle,hsl(214_100%_94%),transparent_65%)]"
      />
      <div className="relative p-5 sm:p-8">
        <p className="mb-4 flex items-center gap-2 text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-accent">
          <ScanSearch className="size-3.5" aria-hidden />
          Application X-Ray
        </p>
        <div className="flex flex-wrap items-center gap-3.5">
          <CompanyMark name={data.company} logo={data.logo} size={44} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-body font-semibold text-ink-strong">{data.role}</p>
            <p className="truncate text-caption text-ink-muted">
              {data.company}
              {data.location ? ` · ${data.location}` : ""}
            </p>
          </div>
          {data.stage ? (
            <span className="rounded-lg bg-accent-soft px-2.5 py-1 text-caption font-semibold text-accent">
              {STAGE_LABEL[data.stage]}
            </span>
          ) : null}
        </div>

        {data.warnings.length || data.lowConfidence ? (
          <div className="mt-5 flex items-start gap-3 rounded-xl bg-[hsl(38_100%_95%)] px-4 py-3 text-caption text-[hsl(30_80%_28%)]">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            <div className="space-y-1">
              <p className="font-semibold">Read this with some care.</p>
              {data.warnings.map((w) => (
                <p key={w}>{w}</p>
              ))}
              {data.lowConfidence ? (
                <p>We could only read {counts.total} requirements from this ad, which is too few to rank with confidence.</p>
              ) : null}
            </div>
          </div>
        ) : null}

        <div className="mt-6 grid gap-6 md:grid-cols-[auto_minmax(0,1fr)] md:gap-10">
          <div className="flex items-center gap-4 md:flex-col md:items-start">
            <MatchRing score={data.score} size={124} stroke={7} label={`Evidence coverage ${data.score} out of 100`} />
            <div className="max-w-[13rem]">
              <p className="text-body font-semibold text-ink-strong">{data.band}</p>
              <p className="text-caption text-ink-muted">Evidence coverage</p>
              {/* What the number is, and what it is not, beside the number. */}
              <p className="mt-2 text-[0.75rem] leading-snug text-ink-subtle">
                How much of this job your CV shows. Not your chance of being hired.
              </p>
            </div>
          </div>
          <div className="min-w-0">
            <h1 className="text-balance text-[1.625rem] font-bold leading-[1.15] tracking-[-0.03em] text-ink-strong sm:text-[2rem]">
              <TextReveal text={data.verdict.headline} />
            </h1>
            <p className="mt-3 max-w-[64ch] text-body leading-relaxed text-ink-muted">{data.verdict.detail}</p>

            <div className="mt-6">
              <p className="text-caption font-semibold text-ink-strong">
                What this job asks for: {counts.total} {counts.total === 1 ? "thing" : "things"}
              </p>
              <div className="mt-2 flex h-3 overflow-hidden rounded-full bg-sunken" role="img" aria-label={parts.map((p) => `${p.n} ${p.label}`).join(", ")}>
                {parts.map((p, i) =>
                  p.n ? (
                    <motion.span
                      key={p.key}
                      className={cn("h-full origin-left first:rounded-l-full last:rounded-r-full", p.fill)}
                      style={{ width: `${(p.n / Math.max(counts.total, 1)) * 100}%` }}
                      initial={reduced ? false : { scaleX: 0 }}
                      whileInView={{ scaleX: 1 }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.7, ease: EASE, delay: 0.15 + i * 0.12 }}
                    />
                  ) : null,
                )}
              </div>
              <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
                {parts.map((p) => (
                  <li key={p.key} className="min-w-0">
                    <p className="flex items-center gap-2 text-caption font-semibold text-ink-strong">
                      <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full", p.fill)} />
                      <span className="tabular-nums">{p.n}</span>
                      <span className="truncate">{p.label}</span>
                    </p>
                    <p className="mt-0.5 pl-[18px] text-[0.75rem] leading-snug text-ink-subtle">{p.sub}</p>
                  </li>
                ))}
              </ul>
            </div>

            <p className="mt-5 max-w-[70ch] text-caption leading-relaxed text-ink-muted">
              You are {data.shortBy} points short of 100.{" "}
              {data.recoverable
                ? `Rewording could win back about ${data.recoverable}. The rest is experience this job asks for that your CV does not show, and how the CV reads as a whole.`
                : "None of that is in the wording: it is experience this job asks for that your CV does not show, and how the CV reads as a whole."}{" "}
              This measures your CV against this ad. It cannot see who else applied or what the employer will decide.
            </p>

            <details className="group mt-4">
              <summary className="focus-ring inline-flex cursor-pointer list-none items-center gap-1.5 rounded text-caption font-semibold text-accent">
                How the score is made
                <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <div className="mt-4">
                <ScoreComposition dimensions={data.dimensions} score={data.score} />
              </div>
            </details>
          </div>
        </div>
      </div>
    </div>
  );
}

/* --------------------------------------------------------- Priorities --- */

const STATE_LINE: Record<Priority["state"], string> = {
  claimed: "It is in your skills list, but no role on your CV shows you doing it.",
  missing: "Your CV does not mention it.",
  weak: "Your CV shows something close, but not this itself.",
  partial: "It comes up once, without the detail that would show how much.",
};

function Priorities({ data }: { data: WorkspaceData }) {
  const [open, setOpen] = React.useState<string | null>(data.priorities[0]?.id ?? null);
  const [all, setAll] = React.useState(false);
  const shown = all ? data.priorities : data.priorities.slice(0, 6);

  return (
    <div className="mt-10">
      <SectionHeading
        title="Your priorities"
        line="What would help this application most, in order. Required things before nice-to-haves, and work you can do now before gaps only experience fills."
        right={
          data.priorities.length ? (
            <span className="rounded-lg bg-ink/[0.05] px-2.5 py-1 text-caption font-semibold text-ink-muted">
              {data.priorities.length} {data.priorities.length === 1 ? "finding" : "findings"}
            </span>
          ) : null
        }
      />
      {data.priorities.length ? (
        <ol className="space-y-2.5">
          {shown.map((p) => (
            <PriorityItem
              key={p.id}
              p={p}
              company={data.company}
              interview={interviewHref(data)}
              hasSuggestion={data.suggestions.some((s) => s.blockId !== null && s.blockId === p.blockId)}
              open={open === p.id}
              onToggle={() => setOpen((current) => (current === p.id ? null : p.id))}
            />
          ))}
        </ol>
      ) : (
        <p className="app-card flex items-center gap-3 p-5 text-body text-ink-muted">
          <CircleCheck className="size-5 text-[hsl(152_62%_38%)]" aria-hidden />
          Nothing is holding this application back on paper. Every requirement has something behind it.
        </p>
      )}
      {data.priorities.length > 6 ? (
        <button
          type="button"
          onClick={() => setAll((v) => !v)}
          className="focus-ring mt-3 rounded-lg px-1 text-caption font-semibold text-accent"
        >
          {all ? "Show fewer" : `Show all ${data.priorities.length}`}
        </button>
      ) : null}
    </div>
  );
}

function Tag({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "accent" | "warm" | "good" }) {
  return (
    <span
      className={cn(
        "rounded-md px-2 py-0.5 text-[0.75rem] font-semibold",
        tone === "accent" && "bg-accent-soft text-accent",
        tone === "warm" && "bg-[hsl(30_100%_95%)] text-[hsl(26_75%_34%)]",
        tone === "good" && "bg-[hsl(152_60%_94%)] text-[hsl(156_70%_26%)]",
        tone === "neutral" && "bg-ink/[0.05] text-ink-muted",
      )}
    >
      {children}
    </span>
  );
}

function PriorityItem({
  p,
  company,
  interview,
  hasSuggestion,
  open,
  onToggle,
}: {
  p: Priority;
  company: string;
  interview: string;
  hasSuggestion: boolean;
  open: boolean;
  onToggle: () => void;
}) {
  const reduced = useReducedMotion();
  const body = `priority-${p.id}`;
  const why = p.required
    ? `${company} lists this as a requirement. Right now it costs you about ${pts(p.cost)} of your score.`
    : `A nice-to-have for ${company}: it adds to the score, but on its own it costs you about ${pts(p.cost)}.`;

  return (
    <li className={cn("rounded-2xl border bg-surface transition-[border-color,box-shadow] duration-200", open ? "border-accent/25 shadow-card" : "border-line")}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={body}
        onClick={onToggle}
        className="focus-ring flex w-full items-start gap-4 rounded-2xl p-4 text-left sm:items-center sm:p-5"
      >
        <span
          className={cn(
            "grid size-8 shrink-0 place-items-center rounded-full text-caption font-bold",
            p.rank <= 3 ? "app-gradient text-on-accent" : "bg-ink/[0.06] text-ink-muted",
          )}
        >
          {p.rank}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-body font-semibold text-ink-strong">{p.title}</span>
          <span className="mt-1.5 flex flex-wrap gap-1.5">
            <Tag tone={p.required ? "accent" : "neutral"}>{p.required ? "Required" : "Nice to have"}</Tag>
            <Tag tone={p.track === "rewrite" ? "good" : "warm"}>
              {p.track === "rewrite" ? "Fix with wording" : "Needs experience"}
            </Tag>
          </span>
        </span>
        <span className="hidden shrink-0 text-right sm:block">
          <span className="block text-caption font-semibold text-ink-strong">
            {p.track === "rewrite" && p.points > 0 ? `+${pts(p.points)}` : `Costs ${pts(p.cost)}`}
          </span>
          <span className="block text-[0.75rem] text-ink-subtle">
            {p.track === "rewrite"
              ? p.minutes
                ? `About ${p.minutes} min`
                : "A short edit"
              : "No rewrite fixes this"}
          </span>
        </span>
        <ChevronDown
          className={cn("mt-1 size-5 shrink-0 text-ink-subtle transition-transform duration-200 sm:mt-0", open && "rotate-180")}
          aria-hidden
        />
      </button>

      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            id={body}
            initial={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={reduced ? { opacity: 1 } : { height: "auto", opacity: 1 }}
            exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ duration: 0.28, ease: EASE }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-5 sm:px-5 sm:pl-[4.25rem]">
              <div className="grid gap-5 md:grid-cols-2">
                <Field label="What the job says">
                  {p.listing ? (
                    <Quote>{p.listing}</Quote>
                  ) : (
                    <p className="text-caption text-ink-muted">
                      We could not find the exact line in the ad, so treat this one with some care.
                    </p>
                  )}
                </Field>
                <Field label="What your CV says">
                  {p.cv ? (
                    <Quote where={p.cvWhere}>{p.cv}</Quote>
                  ) : (
                    <p className="text-caption text-ink-muted">{p.cvSummary ?? "Nothing in your CV mentions this."}</p>
                  )}
                </Field>
                <Field label="Why it matters">
                  <p className="text-caption leading-relaxed text-ink">{why}</p>
                  {p.alsoCovers.length ? (
                    <p className="mt-1.5 text-caption text-ink-muted">
                      The same line of the ad also asks for {p.alsoCovers.join(", ")}.
                    </p>
                  ) : null}
                </Field>
                <Field label="What is missing">
                  <p className="text-caption leading-relaxed text-ink">
                    {p.involvement ? INVOLVEMENT_LINE[p.involvement] : STATE_LINE[p.state]}
                  </p>
                  {p.reading ? <p className="mt-1.5 text-caption text-ink-muted">{p.reading}</p> : null}
                </Field>
              </div>

              <div className="mt-5 rounded-xl bg-accent-soft/60 px-4 py-3.5">
                <p className="text-caption font-semibold text-accent">What to do</p>
                <p className="mt-1 text-body leading-relaxed text-ink-strong">{p.fix}</p>
                {p.track === "gap" ? (
                  <p className="mt-1.5 text-caption text-ink-muted">
                    If you have done this and left it out, add it. If you have not, no wording will change
                    that, and it is worth knowing before you spend an evening on this application.
                  </p>
                ) : null}
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {p.blockId !== null ? (
                  <button
                    type="button"
                    onClick={() => revealInCv(p.blockId!)}
                    className="focus-ring pressable inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-caption font-semibold text-ink-strong"
                  >
                    <ScanSearch className="size-3.5" aria-hidden />
                    See it in your CV
                  </button>
                ) : null}
                {hasSuggestion ? (
                  <button
                    type="button"
                    onClick={() => {
                      document.getElementById("improve")?.scrollIntoView({ block: "start" });
                      window.dispatchEvent(new CustomEvent("hl:focus-block", { detail: p.blockId }));
                    }}
                    className="focus-ring pressable inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-caption font-semibold text-ink-strong"
                  >
                    <PenLine className="size-3.5" aria-hidden />
                    Rewrite this line
                  </button>
                ) : null}
                <Link
                  href={interview}
                  className="focus-ring pressable inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-caption font-semibold text-ink-strong"
                >
                  <MessageSquare className="size-3.5" aria-hidden />
                  Prepare to talk about it
                </Link>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </li>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="mb-1.5 text-[0.75rem] font-semibold uppercase tracking-[0.06em] text-ink-subtle">{label}</p>
      {children}
    </div>
  );
}

function Quote({ children, where }: { children: React.ReactNode; where?: string | null }) {
  return (
    <figure className="border-l-2 border-accent/30 pl-3">
      <blockquote className="text-caption leading-relaxed text-ink-strong">“{children}”</blockquote>
      {where ? <figcaption className="mt-1 text-[0.75rem] text-ink-subtle">{where}</figcaption> : null}
    </figure>
  );
}

/* ------------------------------------------------------- Requirements --- */

const GROUPS: { key: RequirementItem["group"]; label: string; icon: React.ComponentType<{ className?: string }>; tone: string; line: string }[] = [
  {
    key: "demonstrated",
    label: "Shown in experience",
    icon: CircleCheck,
    tone: "text-[hsl(152_62%_36%)]",
    line: "Required things a role on your CV shows you doing.",
  },
  {
    key: "mentioned",
    label: "Mentioned, not shown",
    icon: CircleMinus,
    tone: "text-[hsl(36_95%_44%)]",
    line: "Required things your CV names, or comes close to, without a role that shows them.",
  },
  {
    key: "missing",
    label: "Not in your CV",
    icon: CircleDashed,
    tone: "text-[hsl(4_75%_52%)]",
    line: "Required things your CV does not mention. That is not the same as not having them.",
  },
  {
    key: "nice",
    label: "Nice to have",
    icon: CircleHelp,
    tone: "text-ink-muted",
    line: "Things the ad prefers but does not require. They add to the score; their absence costs little.",
  },
];

const MATCH_TONE: Record<MatchStrength, string> = {
  strong: "bg-[hsl(152_60%_94%)] text-[hsl(156_70%_26%)]",
  partial: "bg-[hsl(38_100%_93%)] text-[hsl(30_80%_30%)]",
  "needs-evidence": "bg-[hsl(38_100%_93%)] text-[hsl(30_80%_30%)]",
  weak: "bg-[hsl(38_100%_93%)] text-[hsl(30_80%_30%)]",
  missing: "bg-[hsl(4_90%_95%)] text-[hsl(4_70%_40%)]",
};

function Requirements({ data }: { data: WorkspaceData }) {
  const reduced = useReducedMotion();
  const firstWithItems = GROUPS.find((g) => data.requirements.some((r) => r.group === g.key))?.key ?? "demonstrated";
  const [group, setGroup] = React.useState<RequirementItem["group"]>(firstWithItems);
  const [open, setOpen] = React.useState<string | null>(null);
  const items = data.requirements.filter((r) => r.group === group);
  const meta = GROUPS.find((g) => g.key === group)!;

  return (
    <>
      <SectionHeading
        title="Evidence map"
        line={`Everything the ad asks for, each read once against your CV, with the line of your CV that shows it, or a note that none does. ${data.requirements.length} in all.`}
      />
      <div role="tablist" aria-label="Requirement groups" className="flex gap-1 overflow-x-auto rounded-2xl bg-surface/70 p-1 ring-1 ring-line [scrollbar-width:none]">
        {GROUPS.map((g) => {
          const on = g.key === group;
          const count = data.requirements.filter((r) => r.group === g.key).length;
          const Icon = g.icon;
          return (
            <button
              key={g.key}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => {
                setGroup(g.key);
                setOpen(null);
              }}
              className={cn(
                "focus-ring relative flex h-11 shrink-0 items-center gap-2 rounded-xl px-3.5 text-caption transition-colors sm:text-body",
                on ? "font-semibold text-ink-strong" : "text-ink-muted hover:text-ink-strong",
              )}
            >
              {on ? (
                <motion.span
                  layoutId="req-group-pill"
                  className="absolute inset-0 rounded-xl bg-surface shadow-card ring-1 ring-line"
                  transition={reduced ? { duration: 0 } : { type: "spring", duration: 0.36, bounce: 0 }}
                />
              ) : null}
              <Icon className={cn("relative size-4", g.tone)} aria-hidden />
              <span className="relative whitespace-nowrap">{g.label}</span>
              <span className="relative rounded-md bg-ink/[0.05] px-1.5 text-[0.75rem] tabular">{count}</span>
            </button>
          );
        })}
      </div>

      <p className="mt-4 text-caption text-ink-muted">{meta.line}</p>

      {items.length ? (
        <ul className="mt-3 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
          {items.map((r) => (
            <RequirementRow key={r.id} r={r} open={open === r.id} onToggle={() => setOpen((c) => (c === r.id ? null : r.id))} />
          ))}
        </ul>
      ) : (
        <p className="mt-3 rounded-2xl border-2 border-dashed border-line px-6 py-8 text-center text-caption text-ink-muted">
          Nothing in this group.
        </p>
      )}

      {group === "missing" && items.length ? (
        <p className="mt-3 flex items-start gap-2 text-caption text-ink-muted">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          “Not in your CV” means the CV does not show it, not that you cannot do it. If you have done it,
          add a line about where and how. If you have not, it is a real gap for this job.
        </p>
      ) : null}
    </>
  );
}

function RequirementRow({ r, open, onToggle }: { r: RequirementItem; open: boolean; onToggle: () => void }) {
  const reduced = useReducedMotion();
  const meta = GROUPS.find((g) => g.key === r.group)!;
  const Icon = meta.icon;
  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="focus-ring flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-ink/[0.02] sm:px-5"
      >
        <Icon className={cn("size-[18px] shrink-0", meta.tone)} aria-hidden />
        <span className="min-w-0 flex-1 truncate text-body font-medium text-ink-strong">{r.skill}</span>
        <span className={cn("hidden shrink-0 rounded-md px-2 py-0.5 text-[0.75rem] font-semibold sm:inline", MATCH_TONE[r.match])}>
          {MATCH_LABEL[r.match]}
        </span>
        <ChevronDown className={cn("size-4 shrink-0 text-ink-subtle transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            initial={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={reduced ? { opacity: 1 } : { height: "auto", opacity: 1 }}
            exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: EASE }}
            className="overflow-hidden"
          >
            <div className="grid gap-4 bg-[hsl(220_33%_99%)] px-4 pb-5 pt-1 dark:bg-surface sm:grid-cols-2 sm:px-5 sm:pl-12">
              <Field label="The job says">
                {r.asked ? <Quote>{r.asked}</Quote> : <p className="text-caption text-ink-muted">Read from the ad as a whole.</p>}
                {r.facets.length ? (
                  <p className="mt-1.5 text-caption text-ink-muted">Including {r.facets.join(", ")}.</p>
                ) : null}
              </Field>
              <Field label="Why it matters">
                <p className="text-caption leading-relaxed text-ink">
                  {r.required
                    ? "It is a requirement, so it weighs more in the score than a nice-to-have, and a screener will look for it."
                    : "A nice-to-have: it can lift the score, and leaving it out costs little."}
                </p>
              </Field>
              <Field label="Your CV">
                {r.evidence.length ? (
                  <ul className="space-y-2.5">
                    {r.evidence.slice(0, 3).map((e) => (
                      <li key={e.quote}>
                        <Quote where={e.where}>{e.quote}</Quote>
                        {e.blockId !== null ? (
                          <button
                            type="button"
                            onClick={() => revealInCv(e.blockId!)}
                            className="focus-ring mt-1 rounded pl-3 text-[0.75rem] font-semibold text-accent hover:underline"
                          >
                            See it in your CV
                          </button>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-caption text-ink-muted">Nothing on your CV speaks to this.</p>
                )}
              </Field>
              <Field label="Why it is classified this way">
                <p className="text-caption leading-relaxed text-ink">{r.assessment}</p>
              </Field>
              <div className="sm:col-span-2">
                <Field label="To strengthen it">
                  <p className="text-caption leading-relaxed text-ink-strong">
                    {r.gap ?? (r.match === "strong" ? "Nothing to do: a role on your CV shows this." : "Name it in the role where you did it, with what it involved.")}
                  </p>
                </Field>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </li>
  );
}

/* ------------------------------------------------------------- Key --- */

function MarkKey() {
  const items = [
    ["hl-proven", "Proven in a job"],
    ["hl-once", "Mentioned once"],
    ["hl-similar", "Something similar"],
    ["hl-listed", "Listed, not shown"],
  ] as const;
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
      {items.map(([cls, label]) => (
        <li key={cls} className="flex items-center gap-1.5 text-caption text-ink-muted">
          <span aria-hidden className={cn("hl-word inline-block h-3 w-5 rounded-sm", cls)} />
          {label}
        </li>
      ))}
    </ul>
  );
}

/* --------------------------------------------------------- Next steps --- */

function NextSteps({ data }: { data: WorkspaceData }) {
  const steps = [
    {
      href: "#improve",
      icon: Sparkles,
      title: "Improve the top findings",
      line: data.suggestions.length
        ? `${data.suggestions.length} ${data.suggestions.length === 1 ? "line" : "lines"} to review, most useful first.`
        : "Work through the priorities above.",
      primary: true,
    },
    {
      href: "#improve",
      icon: BookmarkPlus,
      title: "Save a version for this job",
      line: "Keep the accepted changes as their own CV in My CVs. Your original stays as it is.",
    },
    {
      href: interviewHref(data),
      icon: MessageSquare,
      title: "Prepare for the interview",
      line: "Questions drawn from the gaps above, and how to answer them honestly.",
    },
    data.example
      ? {
          href: "/signup",
          icon: LayoutGrid,
          title: "Run this on your CV",
          line: "Check a job you want against your own CV, free. Every application then sits on one board.",
        }
      : {
          href: "/applications",
          icon: LayoutGrid,
          title: "Back to your applications",
          line: data.stage ? `This job is at “${STAGE_LABEL[data.stage]}”.` : "See where this job sits among the others.",
        },
  ];
  return (
    <section aria-labelledby="next-steps" className="mt-14">
      <h2 id="next-steps" className="mb-4 text-[1.5rem] font-bold tracking-[-0.025em] text-ink-strong">
        Next steps
      </h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((step) => {
          const Icon = step.icon;
          const inner = (
            <>
              <span
                className={cn(
                  "grid size-10 place-items-center rounded-xl",
                  step.primary ? "bg-white/20 text-on-accent" : "bg-accent-soft text-accent",
                )}
              >
                <Icon className="size-5" aria-hidden />
              </span>
              <span className={cn("mt-4 block text-body font-semibold", step.primary ? "text-on-accent" : "text-ink-strong")}>
                {step.title}
              </span>
              <span className={cn("mt-1 block text-caption", step.primary ? "text-on-accent/90" : "text-ink-muted")}>
                {step.line}
              </span>
              <ArrowRight
                className={cn(
                  "mt-4 size-4 transition-transform duration-200 group-hover:translate-x-1",
                  step.primary ? "text-on-accent" : "text-accent",
                )}
                aria-hidden
              />
            </>
          );
          const cls = cn(
            "group focus-ring pressable block rounded-[1.25rem] p-5 transition-shadow duration-200",
            step.primary ? "app-gradient shadow-float" : "app-card hover:shadow-float",
          );
          return step.href.startsWith("#") ? (
            <a
              key={step.title}
              href={step.href}
              onClick={(e) => {
                e.preventDefault();
                document.getElementById(step.href.slice(1))?.scrollIntoView({ block: "start", behavior: "smooth" });
                if (step.icon === BookmarkPlus) window.dispatchEvent(new CustomEvent("hl:open-review"));
              }}
              className={cls}
            >
              {inner}
            </a>
          ) : (
            <Link key={step.title} href={step.href} className={cls}>
              {inner}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
