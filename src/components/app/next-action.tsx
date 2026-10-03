import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { NextAction } from "@/lib/next-action";
import { cn } from "@/lib/utils";

/**
 * One primary action, its reason, and the alternatives kept quiet.
 *
 * The hierarchy is the whole component. Two buttons of equal weight ask the
 * user a question; this answers it and then leaves the other doors visible but
 * plainly secondary — links, not buttons, because a link reads as "you may"
 * and a button reads as "you should", and only one thing here is "you should".
 *
 * `because` is not decoration. A recommendation a reader cannot interrogate is
 * indistinguishable from a button that happens to be there, and this product
 * has spent the preceding screen showing its working — it should not stop at
 * the one place where it tells someone what to do.
 */
export function NextActionPanel({
  action,
  eyebrow = "What to do now",
  className,
  size = "lg",
}: {
  action: NextAction;
  eyebrow?: string;
  className?: string;
  size?: "lg" | "md";
}) {
  return (
    /* On the dashboard this is the lime card's body; elsewhere it is still a
       panel of its own, so the card ground is the caller's to set. */
    <div className={cn("rounded-2xl", className)}>
      {eyebrow ? <p className="microlabel">{eyebrow}</p> : null}

      <p className={cn("text-lead leading-relaxed text-ink", eyebrow && "mt-2")}>{action.because}</p>

      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
        <Button asChild size={size}>
          <Link href={action.href}>
            {action.label}
            <ArrowRight />
          </Link>
        </Button>

        {/*
          Links, deliberately — and never more than two, which the type
          enforces at the call sites rather than here. A third option turns
          advice back into a menu.
        */}
        {action.alternatives.slice(0, 2).map((alternative) => (
          <Link
            key={alternative.href + alternative.label}
            href={alternative.href}
            className="focus-ring inline-flex min-h-11 items-center rounded text-body text-ink-muted underline-offset-4 transition-colors hover:text-ink hover:underline sm:min-h-0"
          >
            {alternative.label}
          </Link>
        ))}
      </div>
    </div>
  );
}

/**
 * The same recommendation where a panel would be too much furniture.
 *
 * Used inside surfaces that already have a heading and a border — the analysis
 * verdict, a result card — where wrapping it again would be a box inside a box.
 */
export function NextActionInline({
  action,
  size = "lg",
}: {
  action: NextAction;
  size?: "lg" | "md";
}) {
  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <Button asChild size={size}>
          <Link href={action.href}>
            {action.label}
            <ArrowRight />
          </Link>
        </Button>
        {action.alternatives.slice(0, 2).map((alternative) => (
          <Link
            key={alternative.href + alternative.label}
            href={alternative.href}
            className="focus-ring inline-flex min-h-11 items-center rounded text-body text-ink-muted underline-offset-4 transition-colors hover:text-ink hover:underline sm:min-h-0"
          >
            {alternative.label}
          </Link>
        ))}
      </div>
      <p className="mt-3 max-w-2xl text-body leading-relaxed text-ink-muted">
        {action.because}
      </p>
    </div>
  );
}
