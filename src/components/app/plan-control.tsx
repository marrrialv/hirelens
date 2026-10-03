"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Card, Note } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { PLAN_ORDER, PRICING_PLANS, planFor } from "@/lib/pricing";
import type { PlanId } from "@/lib/types";
import { BRAND } from "@/lib/brand";
import type { PlanResult } from "@/app/(app)/settings/plan-actions";
import { cn } from "@/lib/utils";

/**
 * Switch between Free, Plus and Pro.
 *
 * With no payment processor connected, upgrading is not something the product
 * can honestly offer, so it does not offer it: a paid card asks you to get in
 * touch instead of presenting a button that grants a paid plan for free.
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
  plan: PlanId;
  action: (plan: PlanId) => Promise<PlanResult>;
  selfServe: boolean;
}) {
  const [pending, setPending] = React.useState<PlanId | null>(null);
  const { toast } = useToast();
  const router = useRouter();
  const rank = (id: PlanId) => PLAN_ORDER.indexOf(id);

  async function change(next: PlanId) {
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
      title: next === "free" ? "Switched to Free" : `${planFor(next).name} is active`,
      description:
        next === "pro"
          ? "The interview simulator and unlimited analyses are unlocked."
          : next === "plus"
            ? "Ten analyses a month and the CV rewrite are unlocked."
            : "You keep everything you've already analysed.",
    });
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        {/* Three narrow columns: caption-size lists, or every line wraps. */}
        {PRICING_PLANS.map((option) => {
          const active = plan === option.id;
          const upgrade = rank(option.id) > rank(plan);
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

              <p className="mt-1 text-caption leading-snug text-ink-muted">{option.tagline}</p>

              <p className="mt-4 flex items-baseline gap-1.5">
                <span className="tabular display text-h2 leading-none text-ink-strong">
                  ${option.monthly}
                </span>
                <span className="text-caption text-ink-muted">/month</span>
              </p>

              {/* The deciding quantity, the way the pricing page shows it. */}
              <p className="mt-3 rounded-xl bg-raised px-3 py-2 text-caption text-ink-muted">
                <span className="tabular font-semibold text-ink-strong">{option.highlight.value}</span> {option.highlight.unit}
              </p>

              <ul className="mt-4 flex-1 space-y-2">
                {option.features.map((feature) => (
                  <li
                    key={feature}
                    className="flex items-start gap-2 text-caption leading-snug text-ink"
                  >
                    <Check
                      className="mt-0.5 size-3.5 shrink-0 text-positive"
                      strokeWidth={2.5}
                    />
                    {feature}
                  </li>
                ))}
              </ul>

              {upgrade && !selfServe ? (
                <Button className="mt-5 w-full" variant="primary" asChild>
                  <a
                    href={`mailto:${BRAND.supportEmail}?subject=${encodeURIComponent(`${option.name} access`)}`}
                  >
                    Request {option.name} access
                  </a>
                </Button>
              ) : (
                <Button
                  className="mt-5 w-full"
                  variant={!active && upgrade ? "primary" : "outline"}
                  loading={pending === option.id}
                  disabled={active || pending !== null}
                  onClick={() => change(option.id)}
                >
                  {active
                    ? "Your current plan"
                    : upgrade
                      ? `Activate ${option.name}`
                      : `Switch to ${option.name}`}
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
          ? "Switching takes effect immediately and costs nothing. This is a development build — on the live site, Plus and Pro are arranged by getting in touch."
          : `We're still connecting payments, so Pro is arranged by hand for now. Write to ${BRAND.supportEmail} and we'll set your account up. You keep everything you've already analysed either way.`}
      </Note>
    </div>
  );
}
