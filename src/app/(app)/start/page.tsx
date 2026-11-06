import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Compass } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { listAnalyses, listApplications, recurringGaps } from "@/lib/db/store";
import { AppCard } from "@/components/ui/app-card";
import { PageHeader } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { startPlan, STAGE_OPTIONS, STAGE_QUESTION, type Stage } from "@/lib/start-path";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Where to start" };

/**
 * For the person who has applied to thirty jobs and heard nothing.
 *
 * The product answers one job at a time, well, and had nothing at all to
 * say to someone who does not yet know which question to ask. This is the
 * missing front door: one question, then a plan computed from what we
 * already hold rather than the same advice everyone gets.
 *
 * The question is a link rather than a form on purpose — the answer is in
 * the URL, so the plan is shareable, bookmarkable, server-rendered and
 * works before any JavaScript arrives.
 */
export default async function StartPage({
  searchParams,
}: {
  searchParams: Promise<{ stage?: string }>;
}) {
  const user = await requireUser();
  const { stage: raw } = await searchParams;
  const stage = STAGE_OPTIONS.find((o) => o.value === raw)?.value as Stage | undefined;

  const [analyses, applications, gaps] = await Promise.all([
    listAnalyses(user.id),
    listApplications(user.id),
    recurringGaps(user.id),
  ]);

  const plan = stage
    ? startPlan({ stage, cv: user.cv?.parsed ?? null, analyses, applications, gaps })
    : null;

  return (
    <div className="container stagger max-w-3xl py-6 sm:py-12 lg:py-16">
      <PageHeader
        eyebrow="Where to start"
        title="Not sure why this isn't working?"
        description="You don't need to know anything about CVs. Answer one question and we'll tell you what to do first, in order — including what to stop worrying about."
      />

      <AppCard icon={Compass} title={STAGE_QUESTION} className="mt-6 sm:mt-8">
        <ul className="grid gap-2">
          {STAGE_OPTIONS.map((option) => {
            const on = option.value === stage;
            return (
              <li key={option.value}>
                <Link
                  href={`/start?stage=${option.value}`}
                  className={cn(
                    "tile focus-ring flex items-center gap-3 px-4 py-3.5 transition-transform duration-[var(--dur-react)] ease-[var(--ease-snap)] hover:-translate-y-0.5",
                    on && "ring-2 ring-accent/40",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "size-4 shrink-0 rounded-full border-2",
                      on ? "border-accent bg-accent" : "border-line-strong",
                    )}
                  />
                  <span className="text-body font-medium text-ink-strong">{option.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </AppCard>

      {plan ? (
        <>
          <AppCard tint="sky" icon={Compass} title="What the numbers say" className="mt-5">
            <p className="text-lead leading-relaxed text-tint-sky-ink">{plan.verdict}</p>
          </AppCard>

          <AppCard
            icon={ArrowRight}
            title="Do this, in this order"
            description="Worked out from your own CV and the jobs you have already checked — not general advice."
            className="mt-5"
          >
            <ol className="grid gap-2">
              {plan.steps.map((step, i) => (
                <li key={step.key} className="tile px-4 py-4">
                  <div className="flex items-start gap-3">
                    <span
                      className={cn(
                        "tabular mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-caption font-semibold",
                        step.ignore ? "bg-raised text-ink-subtle" : "bg-accent-fill text-on-accent",
                      )}
                      aria-hidden
                    >
                      {step.ignore ? "—" : i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p
                        className={cn(
                          "text-body font-semibold",
                          step.ignore ? "text-ink-muted line-through decoration-ink/30" : "text-ink-strong",
                        )}
                      >
                        {step.title}
                      </p>
                      <p className="mt-1 text-body leading-relaxed text-ink-muted">{step.because}</p>
                      {step.href && step.cta ? (
                        <Button asChild size="sm" className="mt-3">
                          <Link href={step.href}>
                            {step.cta}
                            <ArrowRight />
                          </Link>
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </AppCard>
        </>
      ) : null}
    </div>
  );
}
