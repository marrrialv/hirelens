"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { confirmInterviewMatch, ignoreInterviewMatch } from "@/lib/db/store";

/**
 * Confirming, or rejecting, a suggested interview match.
 *
 * This is the only path by which a calendar event is allowed to touch an
 * application — and it runs on a click, never on a sync. A confirmed match adds
 * a timeline entry and sets the next action on somebody's own record of their
 * job search; getting that wrong quietly would be worse than never guessing.
 *
 * Both the event and the application are re-read scoped to the caller inside
 * `confirmInterviewMatch`, so a tampered id can only ever join two things that
 * already belong to them.
 */
export async function confirmMatch(formData: FormData): Promise<void> {
  const user = await requireUser();

  const eventId = String(formData.get("eventId") ?? "");
  const applicationId = String(formData.get("applicationId") ?? "");
  if (!eventId || !applicationId) return;

  await confirmInterviewMatch(eventId, user.id, applicationId);

  revalidatePath("/dashboard");
  revalidatePath("/applications");
}

export async function dismissMatch(formData: FormData): Promise<void> {
  const user = await requireUser();
  const eventId = String(formData.get("eventId") ?? "");
  if (!eventId) return;

  await ignoreInterviewMatch(eventId, user.id);
  revalidatePath("/dashboard");
}
