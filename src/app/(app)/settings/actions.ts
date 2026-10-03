"use server";

import { redirect } from "next/navigation";
import { requireUser, destroySession } from "@/lib/auth/session";
import { connectionSecrets, deleteAccount } from "@/lib/db/store";
import { revokeToken } from "@/lib/google/oauth";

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

  /*
   * Hand back the third-party grants before dropping the rows that record them.
   *
   * The database delete cascades and would remove every trace of the connection
   * — which is precisely the problem. A refresh token that Google still honours
   * and that nothing here remembers is a live key to somebody's calendar with
   * no owner and no way to find it. Revoking has to happen while we can still
   * read the token.
   *
   * Failure is swallowed deliberately: a person asking to delete their account
   * must not be blocked by Google being unreachable.
   */
  const google = await connectionSecrets(user.id, "google");
  const token = google?.secrets.refreshToken ?? google?.secrets.accessToken;
  if (token) await revokeToken(token);

  await deleteAccount(user.id);
  await destroySession();
  redirect("/");
}
