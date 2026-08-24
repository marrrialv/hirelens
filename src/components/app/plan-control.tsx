"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Card, Note } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { PRICING_PLANS } from "@/lib/pricing";
import { BRAND } from "@/lib/brand";
import type { PlanResult } from "@/app/(app)/settings/plan-actions";
import { cn } from "@/lib/utils";

/**
 * Switch between Free and Pro.
 *
 * With no payment processor connected, upgrading is not something the product
 * can honestly offer, so it does not offer it: the Pro card asks you to get in
 * touch instead of presenting a button that grants a $20/month plan for free.
 *
 * Downgrading stays available — someone on Pro must be able to leave it.
 *
 * `selfServe` only decides what is rendered. The rule is enforced in
 * `setPlan`, because a hidden button is still a callable server action.
 */
export function PlanControl({
  plan,
  action,
  selfServe,
}: {
  plan: "free" | "pro";
  action: (plan: "free" | "pro") => Promise<PlanResult>;
  selfServe: boolean;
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

              {!active && option.id === "pro" && !selfServe ? (
                <Button className="mt-5 w-full" variant="primary" asChild>
                  <a
                    href={`mailto:${BRAND.supportEmail}?subject=${encodeURIComponent("Pro access")}`}
                  >
                    Request Pro access
                  </a>
                </Button>
              ) : (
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
              )}
            </Card>
          );
        })}
      </div>

      <Note
        icon={<Info className="size-4" />}
        title={
          selfServe
            ? "Billing is not connected on this deployment."
            : "Pro isn't self-serve yet."
        }
      >
        {selfServe
          ? "Switching takes effect immediately and costs nothing. This is a development build — on the live site, Pro is arranged by getting in touch."
          : `We're still connecting payments, so Pro is arranged by hand for now. Write to ${BRAND.supportEmail} and we'll set your account up. You keep everything you've already analysed either way.`}
      </Note>
    </div>
  );
}
