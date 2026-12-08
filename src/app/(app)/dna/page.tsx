import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Dna, FlaskConical, GraduationCap, ScanSearch, Sparkles, Tag, Trophy } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { listAnalyses } from "@/lib/db/store";
import { careerDnaFrom, type Capability, type DemandRow } from "@/lib/career-dna";
import { simulateGaps, type GapImpact } from "@/lib/gap-simulator";
import { parseCv } from "@/lib/parsing/cv-parser";
import { PageHeader } from "@/components/ui/primitives";
import { AppCard } from "@/components/ui/app-card";
import type { Seniority } from "@/lib/types";
import { cn } from "@/lib/utils";

const SENIORITY_LABEL: Record<Seniority, string> = {
  intern: "Intern",
  junior: "Junior",
  mid: "Mid",
  senior: "Senior",
  staff: "Staff",
  principal: "Principal",
  manager: "Manager",
  director: "Director",
};

export const metadata: Metadata = { title: "Career DNA" };

/** Capabilities listed before the rest fold away. */
const SHOWN_FIRST = 5;
/** Simulated gaps shown before the rest fold away: two rows on a laptop. */
const GAPS_FIRST = 4;

/**
 * Career DNA: what a person's career shows, and what their search asks for.
 *
 * Read-only by design. Everything is derived from the CV and the jobs already
 * checked (src/lib/career-dna.ts), so it can never disagree with an X-Ray, and
 * the way to change it is the honest one: change the CV.
 */
export default async function CareerDnaPage() {
  const user = await requireUser();
  /*
   * Read the CV again rather than trusting the parse stored at upload: that
   * one is frozen, so a parser improvement would never reach anyone who
   * uploaded before it. The analysis rebuild does the same.
   */
  let cv = user.cv?.parsed ?? null;
  if (user.cv) {
    try {
      cv = parseCv(user.cv.text, user.cv.fileName);
    } catch {
      // The stored parse is still a true reading, only an older one.
    }
  }

  if (!cv) {
    return (
      <div className="container max-w-5xl py-6 sm:py-12 lg:py-16">
        <PageHeader eyebrow="Career DNA" title="What your career shows" description="Built from your CV and every job you check." />
        <AppCard icon={Dna} title="Add your CV to begin" description="Career DNA reads your CV for everything it proves. Nothing is typed in by hand.">
          <Link href="/cv" className="focus-ring app-gradient pressable mt-2 inline-flex h-11 items-center gap-2 rounded-xl px-5 text-caption font-semibold text-on-accent">
            Add your CV
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </AppCard>
      </div>
    );
  }

  const analyses = await listAnalyses(user.id);
  const dna = careerDnaFrom(cv, analyses);
  const { summary, demand } = dna;
  const simulation = simulateGaps(cv, analyses, demand);

  return (
    <div className="container max-w-5xl py-6 sm:py-12 lg:py-16">
      <PageHeader
        eyebrow="Career DNA"
        title="What your career shows"
        description="Built from your CV and every job you check, and updated when either changes. Every line below is one you wrote."
      />

      <div className="stagger space-y-5">
        {/* ------------------------------------------------- At a glance --- */}
        <section aria-label="At a glance" className="app-card p-5 sm:p-6">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-4">
            <Stat label="Experience" value={`${summary.years} yrs`} />
            <Stat label="Roles" value={String(summary.roles)} />
            <Stat label="Proven capabilities" value={String(dna.proven.length)} />
            <Stat label="Jobs checked" value={String(demand.checked)} />
          </dl>
          {summary.current || summary.seniority || summary.industries.length ? (
            <p className="mt-5 border-t border-line pt-4 text-caption text-ink-muted">
              {summary.current ? (
                <>
                  Now <span className="font-semibold text-ink-strong">{summary.current.title}</span> at {summary.current.company}
                </>
              ) : null}
              {summary.seniority ? <>{summary.current ? " · " : ""}{SENIORITY_LABEL[summary.seniority]} level</> : null}
              {summary.industries.length ? <>{summary.current || summary.seniority ? " · " : ""}{summary.industries.slice(0, 3).join(", ")}</> : null}
            </p>
          ) : null}
        </section>

        {/* -------------------------------------------- What you can show --- */}
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <AppCard
            icon={Dna}
            title="What your roles prove"
            note={`${dna.proven.length}`}
            description="Each one is shown by a line in a job or project on your CV. The most recent come first."
          >
            {dna.proven.length ? (
              <>
                <ul className="-mx-1 mt-1 divide-y divide-line">
                  {dna.proven.slice(0, SHOWN_FIRST).map((capability) => (
                    <CapabilityRow key={capability.key} capability={capability} />
                  ))}
                </ul>
                {/* The rest fold away, so the page stays readable on a phone. */}
                {dna.proven.length > SHOWN_FIRST ? (
                  <details className="group">
                    <summary className="focus-ring mt-1 inline-flex cursor-pointer list-none items-center gap-1 rounded text-caption font-semibold text-accent [&::-webkit-details-marker]:hidden">
                      <span className="group-open:hidden">Show {dna.proven.length - SHOWN_FIRST} more</span>
                      <span className="hidden group-open:inline">Show fewer</span>
                    </summary>
                    <ul className="-mx-1 divide-y divide-line border-t border-line">
                      {dna.proven.slice(SHOWN_FIRST).map((capability) => (
                        <CapabilityRow key={capability.key} capability={capability} />
                      ))}
                    </ul>
                  </details>
                ) : null}
              </>
            ) : (
              <p className="text-caption text-ink-muted">
                No job on your CV shows a skill we can read yet. Add bullets that say what you did in each role.
              </p>
            )}
          </AppCard>

          <div className="space-y-5">
            <AppCard
              icon={Trophy}
              title="Your measurable wins"
              description="Lines with a number in them carry the most weight with a reader. Keep them on every version of your CV."
            >
              {dna.achievements.length ? (
                <ul className="mt-1 space-y-3">
                  {dna.achievements.map((achievement) => (
                    <li key={achievement.quote} className="text-caption leading-relaxed">
                      <p className="text-ink-strong">“{achievement.quote}”</p>
                      <p className="mt-0.5 text-[0.75rem] text-ink-subtle">{achievement.where}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-caption text-ink-muted">
                  None of your bullets has a figure in it yet. One number — a count, a percentage, a time saved — makes a line far stronger.
                </p>
              )}
            </AppCard>

            {dna.credentials.length ? (
              <AppCard
                icon={GraduationCap}
                title="Qualifications"
                note={`${dna.credentials.length}`}
                description="Degrees, certificates and licences, as your CV states them. A listing that asks for one is checked against these."
              >
                <ul className="mt-1 space-y-2.5">
                  {dna.credentials.map((credential) => (
                    <li key={credential.key} className="min-w-0">
                      <p className="text-caption font-semibold text-ink-strong">{credential.label}</p>
                      <p className="mt-0.5 truncate text-[0.75rem] text-ink-subtle">
                        {credential.proof[0]?.where}
                        {credential.lastYear ? ` · ${credential.lastYear}` : ""}
                      </p>
                    </li>
                  ))}
                </ul>
              </AppCard>
            ) : null}

            {dna.listed.length ? (
              <AppCard
                icon={Tag}
                title="Named, not shown"
                note={`${dna.listed.length}`}
                description="In your skills list, but no job on your CV shows you doing them. If you have, a bullet that says where turns each into proof."
              >
                <ul className="mt-1 flex flex-wrap gap-1.5">
                  {dna.listed.map((capability) => (
                    <li key={capability.key} className="rounded-lg bg-[hsl(38_100%_94%)] px-2 py-1 text-[0.75rem] font-medium text-[hsl(30_80%_26%)]">
                      {capability.label}
                    </li>
                  ))}
                </ul>
                <Link href="/cv" className="focus-ring mt-4 inline-flex items-center gap-1.5 rounded text-caption font-semibold text-accent">
                  Edit your CV
                  <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              </AppCard>
            ) : null}
          </div>
        </div>

        {/* -------------------------------------- What your search asks for --- */}
        <AppCard
          icon={ScanSearch}
          title="What your search keeps asking for"
          description={
            demand.checked
              ? `Across the ${demand.checked} ${demand.checked === 1 ? "job" : "jobs"} you have checked, counted once however each listing worded it.`
              : "Check a job and this fills in: what employers ask of you, what your CV shows, and the gaps that keep coming back."
          }
        >
          {demand.checked ? (
            <div className="mt-1 grid gap-6 md:grid-cols-3">
              <DemandGroup
                title="Asked, and you show it"
                tone="good"
                rows={demand.strengths}
                total={demand.checked}
                empty="Nothing asked for yet that your CV shows."
              />
              <DemandGroup
                title="Asked, and not on your CV"
                tone="gap"
                rows={demand.gaps}
                total={demand.checked}
                empty="No gap has come up in the jobs you checked."
                linkToXray
              />
              <DemandGroup
                title="On your CV, shown in no role"
                tone="fix"
                rows={demand.quickFixes}
                total={demand.checked}
                empty="Everything asked that you list, a role also shows."
                linkToXray
              />
            </div>
          ) : (
            <Link href="/analyze" className="focus-ring app-gradient pressable mt-1 inline-flex h-11 items-center gap-2 rounded-xl px-5 text-caption font-semibold text-on-accent">
              <Sparkles className="size-4" aria-hidden />
              Check a job
            </Link>
          )}
        </AppCard>

        {/* ---------------------------------------------- Gap simulator --- */}
        {simulation.gaps.length ? (
          <AppCard
            icon={FlaskConical}
            title="What closing a gap would change"
            description={`Each job you checked, scored again as if your CV showed it in a role. A simulation: nothing on your CV or in your X-Rays changes.`}
          >
            {simulation.together ? (
              <div className="mb-6 rounded-2xl bg-accent-soft px-4 py-4 sm:flex sm:items-center sm:justify-between sm:gap-6 sm:px-5">
                <p className="text-caption leading-relaxed text-ink">
                  Close <span className="font-semibold text-ink-strong">{listOf(simulation.together.labels)}</span>, and your average
                  coverage across the {simulation.simulated} {simulation.simulated === 1 ? "job" : "jobs"} you checked moves:
                </p>
                <p className="mt-2 flex shrink-0 items-baseline gap-2 sm:mt-0" aria-label={`From ${simulation.together.before} to ${simulation.together.after}`}>
                  <span className="text-[1.5rem] font-semibold tabular-nums tracking-[-0.03em] text-ink-muted">{simulation.together.before}</span>
                  <ArrowRight className="size-4 text-accent" aria-hidden />
                  <span className="text-[1.75rem] font-semibold tabular-nums tracking-[-0.03em] text-ink-strong">{simulation.together.after}</span>
                </p>
              </div>
            ) : null}
            <ul className="grid gap-3 md:grid-cols-2">
              {simulation.gaps.slice(0, GAPS_FIRST).map((gap) => (
                <GapCard key={gap.key} gap={gap} />
              ))}
            </ul>
            {simulation.gaps.length > GAPS_FIRST ? (
              <details className="group">
                <summary className="focus-ring mt-3 inline-flex cursor-pointer list-none items-center gap-1 rounded text-caption font-semibold text-accent [&::-webkit-details-marker]:hidden">
                  <span className="group-open:hidden">Show {simulation.gaps.length - GAPS_FIRST} more</span>
                  <span className="hidden group-open:inline">Show fewer</span>
                </summary>
                <ul className="mt-3 grid gap-3 md:grid-cols-2">
                  {simulation.gaps.slice(GAPS_FIRST).map((gap) => (
                    <GapCard key={gap.key} gap={gap} />
                  ))}
                </ul>
              </details>
            ) : null}
          </AppCard>
        ) : null}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="truncate text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-ink-subtle">{label}</dt>
      <dd className="mt-1 text-[1.75rem] font-semibold leading-none tracking-[-0.04em] text-ink-strong">{value}</dd>
    </div>
  );
}

const KIND_LABEL: Record<Capability["kind"], string> = { skill: "Skill", practice: "Practice", credential: "Credential" };

function duration(months: number): string | null {
  if (months < 1) return null;
  if (months < 12) return `${months} mo`;
  const years = Math.round(months / 12);
  return `${years} ${years === 1 ? "yr" : "yrs"}`;
}

function CapabilityRow({ capability }: { capability: Capability }) {
  const [first, ...more] = capability.proof;
  const when = capability.current ? "Now" : capability.lastYear ? `Until ${capability.lastYear}` : null;
  const length = duration(capability.months);
  return (
    <li className="px-1 py-3">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <p className="text-body font-semibold text-ink-strong">{capability.label}</p>
        <span className="rounded-md bg-ink/[0.05] px-1.5 py-0.5 text-[0.6875rem] font-medium text-ink-muted">{KIND_LABEL[capability.kind]}</span>
        {when ? (
          <span
            className={cn(
              "rounded-md px-1.5 py-0.5 text-[0.6875rem] font-semibold",
              capability.current ? "bg-[hsl(152_60%_93%)] text-[hsl(156_70%_24%)]" : "bg-ink/[0.05] text-ink-muted",
            )}
          >
            {when}
          </span>
        ) : null}
        {length ? <span className="text-[0.75rem] text-ink-subtle">{length}</span> : null}
      </div>
      {first ? (
        <p className="mt-1 text-caption leading-relaxed text-ink-muted">
          “{first.quote}” <span className="text-[0.75rem] text-ink-subtle">— {first.where}</span>
        </p>
      ) : null}
      {more.length ? (
        <details className="group mt-1">
          <summary className="focus-ring inline-flex cursor-pointer list-none items-center rounded text-[0.75rem] font-semibold text-accent [&::-webkit-details-marker]:hidden">
            {more.length} more {more.length === 1 ? "line" : "lines"}
          </summary>
          <ul className="mt-1 space-y-1">
            {more.map((proof) => (
              <li key={proof.quote} className="text-caption leading-relaxed text-ink-muted">
                “{proof.quote}” <span className="text-[0.75rem] text-ink-subtle">— {proof.where}</span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </li>
  );
}

const TONE = {
  good: { dot: "bg-[hsl(152_62%_42%)]" },
  gap: { dot: "bg-[hsl(4_80%_60%)]" },
  fix: { dot: "bg-[hsl(38_95%_54%)]" },
} as const;

function DemandGroup({
  title,
  tone,
  rows,
  total,
  empty,
  linkToXray = false,
}: {
  title: string;
  tone: keyof typeof TONE;
  rows: DemandRow[];
  total: number;
  empty: string;
  linkToXray?: boolean;
}) {
  return (
    <div className="min-w-0">
      <h3 className="flex items-center gap-2 text-caption font-semibold text-ink-strong">
        <span aria-hidden className={cn("size-2 rounded-full", TONE[tone].dot)} />
        {title}
      </h3>
      {rows.length ? (
        <ul className="mt-3 space-y-2.5">
          {rows.map((row) => (
            <li key={row.key} className="min-w-0">
              <div className="flex items-baseline justify-between gap-3">
                <p className="min-w-0 truncate text-caption font-medium text-ink-strong">{row.label}</p>
                <p className="shrink-0 text-[0.75rem] tabular-nums text-ink-subtle">
                  {row.asked} of {total}
                </p>
              </div>
              <div className="mt-1 h-1 overflow-hidden rounded-full bg-ink/[0.06]" aria-hidden>
                <span className={cn("block h-full rounded-full", TONE[tone].dot)} style={{ width: `${Math.round((row.asked / total) * 100)}%` }} />
              </div>
              {linkToXray ? (
                <Link
                  href={`/analysis/${row.analysisId}#requirements`}
                  className="focus-ring mt-1 inline-flex rounded text-[0.75rem] font-medium text-accent"
                >
                  See it in the {row.company} X-Ray
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-caption text-ink-muted">{empty}</p>
      )}
    </div>
  );
}

function listOf(items: string[]): string {
  if (items.length < 2) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

function GapCard({ gap }: { gap: GapImpact }) {
  const shown = gap.jobs.slice(0, 3);
  return (
    <li className="flex min-w-0 flex-col rounded-2xl bg-surface p-4 ring-1 ring-ink/[0.06]">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <p className="min-w-0 text-body font-semibold text-ink-strong">{gap.label}</p>
        <span
          className={cn(
            "shrink-0 rounded-md px-1.5 py-0.5 text-[0.6875rem] font-semibold",
            gap.kind === "missing" ? "bg-[hsl(4_90%_95%)] text-[hsl(4_70%_38%)]" : "bg-[hsl(38_100%_92%)] text-[hsl(30_80%_28%)]",
          )}
        >
          {gap.kind === "missing" ? "Not on your CV" : "On your CV, not shown"}
        </span>
      </div>
      <p className="mt-1 text-caption text-ink-muted">
        <span className="font-semibold text-[hsl(156_70%_24%)]">+{gap.averageGain}</span>
        {gap.jobs.length === 1
          ? " in the one job that asks for it"
          : ` on average across the ${gap.jobs.length} jobs that ask for it`}
      </p>
      <ul className="mt-3 space-y-1.5">
        {shown.map((job) => (
          <li key={job.analysisId} className="flex items-baseline justify-between gap-3 text-[0.75rem]">
            <Link href={`/analysis/${job.analysisId}#requirements`} className="focus-ring min-w-0 truncate rounded text-ink hover:text-accent">
              {job.company} · {job.title}
            </Link>
            <span className="shrink-0 tabular-nums text-ink-muted">
              {job.before} → <span className="font-semibold text-ink-strong">{job.after}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 border-t border-line pt-3 text-[0.75rem] leading-relaxed text-ink-muted">
        {gap.kind === "listed"
          ? "It is on your CV already. A bullet in the role where you did it turns it into proof."
          : "If you have done this, add a line to the role where you did. If you have not, this is the gap worth building toward."}
      </p>
      <Link
        href={gap.kind === "listed" ? "/cv" : `/analysis/${gap.jobs[0].analysisId}#requirements`}
        className="focus-ring mt-2 inline-flex items-center gap-1 self-start rounded text-caption font-semibold text-accent"
      >
        {gap.kind === "listed" ? "Edit your CV" : "See where it is asked"}
        <ArrowRight className="size-3.5" aria-hidden />
      </Link>
    </li>
  );
}
