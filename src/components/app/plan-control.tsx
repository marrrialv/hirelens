"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Card, Note } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { PRICING_PLANS } from "@/lib/pricing";
import type { PlanResult } from "@/app/(app)/settings/plan-actions";
import { cn } from "@/lib/utils";

/**
 * Switch between Free and Pro.
 *
 * Billing is not connected on this deployment, so the switch is immediate and
 * free — and says so, rather than staging a fake checkout.
 */
export function PlanControl({
  plan,
  action,
}: {
  plan: "free" | "pro";
  action: (plan: "free" | "pro") => Promise<PlanResult>;
}) {
  const [pending, setPending] = React.useState<"free" | "pro" | null>(null);
  const { toast } = useToast();
  const router = useRouter();

  async function change(next: "free" | "pro") {
    setPending(next);
    const result = await action(next);
    setPending(null);

    if (!result.ok) {
      toast({
        title: "Plan didn't change",
        description: result.error ?? "Try again in a moment.",
        tone: "error",
      });
      return;
    }

    toast({
      title: next === "pro" ? "Pro is active" : "Switched to Free",
      description:
        next === "pro"
          ? "CV optimisation, the interview simulator and unlimited analyses are unlocked."
          : "You keep everything you've already analysed.",
    });
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {PRICING_PLANS.map((option) => {
          const active = plan === option.id;
          return (
            <Card
              key={option.id}
              className={cn(
                "flex flex-col p-6 transition-colors",
                active && "border-accent ring-1 ring-accent/30",
              )}
            >
              <div className="flex items-center justify-between gap-3">
                <p className="display text-h3 text-ink-strong">{option.name}</p>
                {active ? (
                  <Badge tone="accent">
                    <Check className="size-3" strokeWidth={3} />
                    Current
                  </Badge>
                ) : null}
              </div>

              <p className="mt-1 text-body text-ink-muted">{option.tagline}</p>

              <p className="mt-4 flex items-baseline gap-1.5">
                <span className="tabular display text-h2 leading-none text-ink-strong">
                  {option.monthly === 0 ? "Free" : `$${option.monthly}`}
                </span>
                {option.monthly > 0 ? (
                  <span className="text-body text-ink-muted">/month</span>
                ) : null}
              </p>

              <ul className="mt-4 flex-1 space-y-2">
                {option.features.map((feature) => (
                  <li
                    key={feature}
                    className="flex items-start gap-2 text-body text-ink"
                  >
                    <Check
                      className="mt-0.5 size-3.5 shrink-0 text-positive"
                      strokeWidth={2.5}
                    />
                    {feature}
                  </li>
                ))}
              </ul>

              <Button
                className="mt-5 w-full"
                variant={active ? "outline" : option.id === "pro" ? "primary" : "outline"}
                loading={pending === option.id}
                disabled={active || pending !== null}
                onClick={() => change(option.id)}
              >
                {active
                  ? "Your current plan"
                  : option.id === "pro"
                    ? "Activate Pro"
                    : "Switch to Free"}
              </Button>
            </Card>
          );
        })}
      </div>

      <Note
        icon={<Info className="size-4" />}
        title="No payment is set up on this deployment."
      >
        Switching to Pro takes effect immediately and costs nothing, so you can
        use every feature. Connecting a payment provider is the only change
        needed to make this real.
      </Note>
    </div>
  );
}
