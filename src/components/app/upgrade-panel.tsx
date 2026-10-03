import Link from "next/link";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PLAN_ORDER, planFor } from "@/lib/pricing";
import type { PlanId } from "@/lib/types";

/**
 * The door, stated honestly.
 *
 * Every locked feature used to explain itself in its own words and then say
 * "Activate Pro" — including the CV rewrite, which is Plus, and the extra
 * interview questions, which are also Plus. Naming the wrong plan at the
 * moment of payment is the worst possible place to be careless, and none of
 * them said what it cost, so the reader had to leave the page to find out.
 *
 * One panel, four facts: what is behind the door, which plan opens it, what
 * that plan costs, and — when the reader is already paying — that the step
 * up is from what they have, not from nothing.
 */
export function UpgradePanel({
  plan,
  needs,
  title,
  description,
  className,
}: {
  /** The reader's current plan. */
  plan: PlanId;
  /** The plan this feature needs. */
  needs: Exclude<PlanId, "free">;
  title: string;
  description: string;
  className?: string;
}) {
  const target = planFor(needs);
  const current = planFor(plan);
  /* "Upgrade to Plus" reads wrong to someone on Pro looking at a Plus feature. */
  const behind = PLAN_ORDER.indexOf(plan) < PLAN_ORDER.indexOf(needs);

  return (
    <section
      className={className ?? "panel p-5 sm:p-6"}
      aria-label={`${title} — included in ${target.name}`}
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft text-accent" aria-hidden>
          <Lock className="size-4" />
        </span>
        <div className="min-w-0">
          <p className="display text-h3 text-ink-strong">{title}</p>
          <p className="mt-1.5 max-w-lg text-body leading-relaxed text-ink-muted">{description}</p>

          {behind ? (
            <>
              <p className="mt-3 text-body text-ink">
                Included in{" "}
                <span className="font-semibold text-ink-strong">{target.name}</span> —{" "}
                <span className="tabular">${target.monthly}</span> a month, or{" "}
                <span className="tabular">${target.yearlyMonthly}</span> billed yearly.
                {plan === "free" ? "" : ` You are on ${current.name}.`}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button asChild>
                  <Link href="/settings#plan">Upgrade to {target.name}</Link>
                </Button>
                <Button asChild variant="secondary">
                  <Link href="/pricing">Compare the plans</Link>
                </Button>
              </div>
            </>
          ) : (
            <p className="mt-3 text-body text-ink-muted">
              Your {current.name} plan includes this. Reload the page if it has not appeared.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
