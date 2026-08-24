import { Check, Minus, TrendingUp } from "lucide-react";
import { Badge } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

/**
 * The hero artefact.
 *
 * A faithful, static rendering of the real results header — same type scale,
 * same colour semantics, same copy patterns. The point of the hero is to show
 * the output, so this is built from the same primitives as the product rather
 * than as an illustration of it.
 */
export function HeroMockup({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border border-line bg-surface shadow-pop",
        className,
      )}
      aria-label="Example analysis result"
      role="img"
    >
      {/* Result header */}
      <div className="bg-raised/50 px-6 pb-5 pt-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-body font-semibold text-ink">Stripe</span>
              <span className="text-ink-subtle">·</span>
              <span className="truncate text-body text-ink-muted">
                Senior Software Engineer
              </span>
            </div>
            <p className="mt-0.5 text-caption text-ink-subtle">
              New York / Remote
            </p>
          </div>
          <Badge tone="positive">Strong candidate</Badge>
        </div>

        <div className="mt-5 flex items-end justify-between gap-6">
          <div>
            <p className="eyebrow">Application competitiveness</p>
            <div className="mt-1.5 flex items-baseline gap-1.5">
              <span className="tabular display text-display leading-none text-positive">
                78
              </span>
              <span className="tabular text-h3 font-semibold text-ink-subtle">
                /100
              </span>
            </div>
          </div>

          <div className="hidden min-w-0 flex-1 sm:block">
            <p className="eyebrow mb-2">Candidate position</p>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-line">
              <div className="h-full w-[76%] rounded-full bg-positive" />
            </div>
            <p className="mt-2 text-caption text-ink-muted">
              Top <span className="font-semibold text-ink">24%</span> of modelled
              candidate profiles
            </p>
          </div>
        </div>
      </div>

      {/* Matches */}
      <div className="grid gap-px bg-line sm:grid-cols-2">
        <div className="bg-surface px-6 py-5">
          <p className="eyebrow mb-3">Strong matches</p>
          <ul className="space-y-2">
            {["Python", "AWS", "Backend systems"].map((skill) => (
              <li key={skill} className="flex items-center gap-2.5 text-body text-ink">
                <Check className="size-3.5 shrink-0 text-positive" strokeWidth={2.5} />
                {skill}
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-surface px-6 py-5">
          <p className="eyebrow mb-3">Needs attention</p>
          <ul className="space-y-2">
            {[
              { skill: "Kubernetes", note: "Listed, not demonstrated" },
              { skill: "System design", note: "No clear evidence" },
            ].map((item) => (
              <li key={item.skill} className="flex items-start gap-2.5">
                <Minus className="mt-0.5 size-3.5 shrink-0 text-caution" strokeWidth={2.5} />
                <span className="min-w-0">
                  <span className="text-body text-ink">{item.skill}</span>
                  <span className="block text-caption text-ink-subtle">
                    {item.note}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Top improvement */}
      <div className="flex items-center justify-between gap-4 bg-raised px-6 py-4">
        <div className="min-w-0">
          <p className="eyebrow mb-1">Highest-impact improvement</p>
          <p className="truncate text-body font-semibold text-ink">
            Add measurable impact to your current role
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 rounded-full bg-positive-soft px-2.5 py-1 text-positive">
          <TrendingUp className="size-3.5" strokeWidth={2.5} />
          <span className="tabular text-body font-semibold">+7</span>
        </div>
      </div>
    </div>
  );
}
