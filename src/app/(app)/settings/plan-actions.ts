"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { updateUser } from "@/lib/db/store";
import type { PlanId } from "@/lib/types";
import { PLAN_ORDER, planFor } from "@/lib/pricing";

/**
 * Plan changes.
 *
 * ## What this used to do
 *
 * Set `plan` to whatever it was asked for. The pricing page advertises Pro as
 * a paid plan; this function granted it for nothing, to anyone who clicked. Every
 * paid feature — unlimited analyses, CV optimisation, the interview simulator —
 * was one request away, and every one of those analyses spends the API budget
 * of whoever owns the key.
 *
 * ## The rule now
 *
 * **Upgrades are not self-serve.** Until a payment processor is connected there
 * is no honest way for a user to acquire Pro through the product, so the server
 * refuses to grant it and says why. Downgrades are always allowed: someone who
 * has Pro must be able to leave it, and refusing that would be the worse
 * failure.
 *
 * The gate lives here rather than in the UI because the UI is not a security
 * boundary — a hidden button is still a callable server action.
 *
 * ## When billing arrives
 *
 * This is still the one function that changes. Stripe's webhook calls
 * `updateUser(id, { plan })` directly with the subscription's state, and
 * `setPlan` keeps refusing to grant Pro from a browser click. `HIRELENS_SELF_SERVE_PRO`
 * exists so Pro can be exercised in development without a processor; it is off
 * in production unless deliberately set, following the same convention as
 * `SESSION_SECRET` and `HIRELENS_DEMO`.
 */

export interface PlanResult {
  ok: boolean;
  plan: PlanId;
  error?: string;
}

/** Can a user grant themselves Pro on this deployment? */
function selfServeProEnabled(): boolean {
  if (process.env.HIRELENS_SELF_SERVE_PRO === "1") return true;
  if (process.env.HIRELENS_SELF_SERVE_PRO === "0") return false;
  return process.env.NODE_ENV !== "production";
}

export async function setPlan(plan: PlanId): Promise<PlanResult> {
  const user = await requireUser();

  if (!PLAN_ORDER.includes(plan)) {
    return { ok: false, plan: user.plan, error: "Unknown plan." };
  }

  // The whole point of this function. An upgrade has to be paid for, and
  // nothing here can take a payment.
  const upgrade = PLAN_ORDER.indexOf(plan) > PLAN_ORDER.indexOf(user.plan);
  if (upgrade && !selfServeProEnabled()) {
    return {
      ok: false,
      plan: user.plan,
      error: `${planFor(plan).name} isn't self-serve yet — get in touch and we'll set you up.`,
    };
  }

  const updated = await updateUser(user.id, { plan });
  if (!updated) {
    return { ok: false, plan: user.plan, error: "We couldn't update your plan." };
  }

  // Plan gates read `user.plan` on the server, so every gated surface needs to
  // re-render — not just the page the control was clicked on.
  for (const path of [
    "/settings",
    "/pricing",
    "/dashboard",
    "/analyze",
    "/applications",
    "/compare",
    "/interview",
  ]) {
    revalidatePath(path);
  }
  revalidatePath("/analysis/[id]", "layout");

  return { ok: true, plan };
}

/**
 * Is the upgrade path open, for rendering purposes?
 *
 * Exported so the settings page can show the right control without duplicating
 * the rule. The server action enforces it regardless of what the page renders.
 */
export async function proIsSelfServe(): Promise<boolean> {
  return selfServeProEnabled();
}
