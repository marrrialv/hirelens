"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { revokeDevice } from "@/lib/db/store";

/**
 * Disconnect a browser.
 *
 * Takes effect on the next request that browser makes — there is no cached
 * session to wait out, because the extension authenticates by presenting its
 * token every time and the token's digest is cleared here.
 *
 * Scoped to the signed-in user inside `revokeDevice`, so a device id belonging
 * to someone else finds nothing.
 */
export async function revokeDeviceAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  if (!id) return;

  await revokeDevice(user.id, id);
  revalidatePath("/settings");
}
