"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { updateUser } from "@/lib/db/store";

/**
 * Onboarding has one job: record that setup is done.
 *
 * `saveProfile` used to live here, backing a five-field form nobody read. The
 * same fields are still editable on the profile page through its own action, so
 * nothing was lost by deleting this copy — and keeping a second, unreferenced
 * implementation of the same write is how two versions of a validation rule end
 * up disagreeing.
 */

/**
 * Mark setup complete, without navigating.
 *
 * The redirecting version below cannot be used from the onboarding flow: a
 * server action that calls `redirect` navigates the moment it returns, so the
 * final step would leave the page before its analysis request had been made.
 * The flow needs the flag set *and* to stay put, because it drives the user to
 * the finished analysis itself rather than to a landing page.
 *
 * The flag matters before the navigation, not after: the signed-in layout sends
 * anyone still un-onboarded back here, so an analysis that completed would
 * bounce off its own result page.
 */
export async function markOnboarded(): Promise<{ ok: boolean }> {
  const user = await requireUser();
  if (!user.cv) return { ok: false };
  await updateUser(user.id, { onboarded: true });
  return { ok: true };
}

/**
 * Complete onboarding and go to the app.
 *
 * The escape hatch for anyone who has uploaded a CV but does not want to
 * analyse a job right now — and the safety net if the analysis step fails, so
 * nobody is trapped on a setup screen they have already satisfied.
 */
export async function completeOnboarding(): Promise<void> {
  const user = await requireUser();
  if (!user.cv) redirect("/onboarding");

  await updateUser(user.id, { onboarded: true });
  redirect("/analyze?welcome=1");
}
