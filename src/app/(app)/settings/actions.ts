"use server";

import { redirect } from "next/navigation";
import { requireUser, destroySession } from "@/lib/auth/session";
import { deleteAccount } from "@/lib/db/store";

/**
 * Hard account deletion.
 *
 * Removes the user, their CV, every analysis, application and simulation. There
 * is no soft-delete and no recovery window — if someone asks us to delete their
 * data, the honest implementation deletes it.
 */
export async function deleteAccountAction(formData: FormData): Promise<void> {
  const user = await requireUser();

  // Typed confirmation, checked server-side so the client cannot skip it.
  if (formData.get("confirm") !== "DELETE") return;

  await deleteAccount(user.id);
  await destroySession();
  redirect("/");
}
