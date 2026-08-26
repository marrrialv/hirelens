"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { updateUser } from "@/lib/db/store";

/**
 * Onboarding has one action, because it has one step.
 *
 * `saveProfile` used to live here, backing a five-field form nobody read. The
 * same fields are still editable on the profile page through its own action, so
 * nothing was lost by deleting this copy — and keeping a second, unreferenced
 * implementation of the same write is how two versions of a validation rule end
 * up disagreeing.
 */

/**
 * Completes onboarding. The CV is required — the product needs it to work.
 *
 * A missing CV used to redirect to `?step=cv&error=cv-required`, and the page
 * read only `step`. The parameter was never rendered, so someone who reached
 * this state watched the page reload and tell them nothing. There is now one
 * step and the button is disabled until a CV is present, so this is the
 * belt-and-braces case: it lands back on the same screen, which still shows the
 * upload and its own instruction.
 */
export async function completeOnboarding(): Promise<void> {
  const user = await requireUser();
  if (!user.cv) redirect("/onboarding");

  await updateUser(user.id, { onboarded: true });
  redirect("/analyze?welcome=1");
}
