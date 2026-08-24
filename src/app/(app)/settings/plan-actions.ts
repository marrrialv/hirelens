"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { updateUser } from "@/lib/db/store";

/**
 * Plan changes.
 *
 * There is no payment processor wired up on this deployment, so switching to
 * Pro takes effect immediately and free of charge. That is stated plainly
 * everywhere the control appears rather than mocked up as a fake checkout —
 * a pretend payment form is the one thing here that would actually be
 * dishonest.
 *
 * When billing is added, this is the single function that changes: take the
 * subscription id from the processor's webhook and set `plan` from it.
 */

export interface PlanResult {
  ok: boolean;
  plan: "free" | "pro";
  error?: string;
}

export async function setPlan(plan: "free" | "pro"): Promise<PlanResult> {
  const user = await requireUser();

  if (plan !== "free" && plan !== "pro") {
    return { ok: false, plan: user.plan, error: "Unknown plan." };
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
