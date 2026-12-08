"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import {
  connectionSecrets,
  deleteCalendarEventsForConnection,
  deleteConnection,
  enqueueJob,
} from "@/lib/db/store";
import { revokeToken } from "@/lib/google/oauth";
import { consume } from "@/lib/auth/rate-limit";

/**
 * Disconnecting a calendar.
 *
 * ## Deleting the row is not disconnecting
 *
 * A refresh token we have forgotten but Google still honours is a live key to
 * somebody's calendar that nobody is watching. So the grant is revoked at
 * Google *first*, then the local records go.
 *
 * The order matters and so does the failure handling: if Google is unreachable,
 * the local delete still proceeds. A person asking to disconnect must not be
 * held hostage by somebody else's outage — and they can always finish the job
 * at myaccount.google.com, which the UI tells them.
 *
 * ## The events go too
 *
 * Every interview this connection found is deleted with it. Keeping them would
 * mean the product held calendar-derived data after being told to stop, which
 * is exactly what "disconnect" is supposed to prevent.
 */
export async function disconnectCalendar(): Promise<void> {
  const user = await requireUser();

  const found = await connectionSecrets(user.id, "google");
  if (found) {
    /* Revoking the refresh token invalidates the whole grant, access token
       included. Falling back to the access token covers a record whose refresh
       token could not be decrypted. */
    const token = found.secrets.refreshToken ?? found.secrets.accessToken;
    if (token) await revokeToken(token);

    await deleteCalendarEventsForConnection(found.connection.id);
  }

  await deleteConnection(user.id, "google");

  revalidatePath("/settings");
  revalidatePath("/dashboard");
}

/** Read the calendar now rather than waiting for the next scheduled sync. */
export async function syncCalendarNow(): Promise<void> {
  const user = await requireUser();

  const rate = await consume("calendarSync", user.id);
  if (!rate.ok) return;

  await enqueueJob("calendar.sync", user.id, {});
  revalidatePath("/settings");
}
