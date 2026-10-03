import * as React from "react";
import Link from "next/link";
import { Check, Lock } from "lucide-react";
import type { Readiness } from "@/lib/readiness";
import { cn } from "@/lib/utils";

/**
 * Four dots and a phrase — "2 of 4 ready" — or, expanded, four rows.
 *
 * The compact form goes in a list row; the expanded form on the
 * application page, where each row is a link to the step and a locked one
 * says which plan opens it. Done steps are filled, the next one is
 * outlined in the accent so the eye finds it, locked ones carry a lock.
 */
export function ReadinessDots({ readiness, className }: { readiness: Readiness; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5", className)} aria-label={`${readiness.done} of ${readiness.total} steps ready`}>
      <span className="flex gap-1" aria-hidden>
        {readiness.steps.map((step) => (
          <span
            key={step.key}
            className={cn(
              "size-1.5 rounded-full",
              step.done ? "bg-positive-fill" : step === readiness.next ? "bg-accent-fill" : step.moot ? "border border-ink/20" : "bg-ink/15",
            )}
          />
        ))}
      </span>
      <span className="tabular text-caption text-ink-subtle">
        {readiness.done}/{readiness.total} ready
      </span>
    </span>
  );
}

export function ReadinessList({ readiness }: { readiness: Readiness }) {
  return (
    <ol className="grid gap-2">
      {readiness.steps.map((step) => {
        const next = step === readiness.next;
        return (
          <li key={step.key}>
            <Link
              href={step.locked ? "/settings#plan" : step.href}
              className={cn(
                "tile focus-ring flex items-center gap-3 px-4 py-3 transition-transform duration-[var(--dur-react)] ease-[var(--ease-snap)] hover:-translate-y-0.5",
                next && "ring-2 ring-accent/40",
                step.moot && "opacity-70",
              )}
            >
              <span
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-full",
                  step.done ? "bg-positive-fill text-ink-inverted" : step.locked ? "bg-raised text-ink-subtle" : step.moot ? "border border-dashed border-line-strong" : "border-2 border-line-strong",
                  next && !step.done && !step.locked && "border-accent",
                )}
                aria-hidden
              >
                {step.done ? <Check className="size-3.5" strokeWidth={3} /> : step.locked ? <Lock className="size-3" /> : null}
              </span>
              <span className="min-w-0 flex-1">
                <span className={cn("block text-body font-semibold", step.done ? "text-ink-muted line-through decoration-ink/30" : step.moot ? "text-ink-muted" : "text-ink-strong")}>
                  {step.label}
                </span>
                {step.note ? <span className="block text-caption text-ink-subtle">{step.note}</span> : null}
              </span>
              {step.locked ? (
                <span className="rounded-pill bg-accent-soft px-2 py-0.5 text-caption font-semibold text-accent">
                  {step.locked === "plus" ? "Plus" : "Pro"}
                </span>
              ) : next ? (
                <span className="text-caption font-semibold text-accent">Next</span>
              ) : null}
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
