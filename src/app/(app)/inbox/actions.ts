"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { deleteLead, updateLead } from "@/lib/db/store";

/**
 * What the inbox can do to a captured job, other than analyse it.
 *
 * Analysing happens on `/analyze`, not here — it is the existing flow with the
 * text pre-filled, so a captured job and a pasted one run down exactly the same
 * path. Duplicating it as an action would have created a second way to produce
 * an analysis, and two ways to produce the same object is two things to keep in
 * step.
 *
 * Every action is scoped to the signed-in user by the store call itself, so an
 * id belonging to someone else resolves to nothing rather than to an error that
 * confirms it exists.
 */

export async function dismissLead(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  if (!id) return;

  await updateLead(id, user.id, { status: "dismissed" });
  revalidatePath("/inbox");
}

export async function restoreLead(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  if (!id) return;

  await updateLead(id, user.id, { status: "new" });
  revalidatePath("/inbox");
}

/**
 * Remove a capture permanently.
 *
 * Distinct from dismissing on purpose. Dismissing keeps the row, which is what
 * makes the duplicate check meaningful — capture the same job again and it
 * comes back rather than arriving as a second copy. Deleting is for someone who
 * wants the text gone, and it means the same job can be captured fresh later.
 */
export async function removeLead(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  if (!id) return;

  await deleteLead(id, user.id);
  revalidatePath("/inbox");
}
