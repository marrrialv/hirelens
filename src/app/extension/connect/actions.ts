"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { currentUser } from "@/lib/auth/session";
import { issueDeviceConsent } from "@/lib/db/store";
import { deviceLabel, redirectAllowed } from "@/lib/integrations/extension";

/**
 * Grant a browser permission to send job pages to this account.
 *
 * Everything the form carries is re-validated here. A hidden field is a
 * suggestion from the client, not a fact — the `redirect_uri` in particular,
 * because handing a consent code to an unvalidated destination is an open
 * redirect with a credential attached to it.
 */
export async function approveDevice(formData: FormData): Promise<void> {
  const user = await currentUser();
  if (!user) redirect("/signin");

  const redirectUri = String(formData.get("redirect_uri") ?? "");
  const state = String(formData.get("state") ?? "");

  if (!redirectAllowed(redirectUri)) {
    /*
     * Deliberately not a redirect. If the destination cannot be trusted, the
     * one thing we must not do is send the browser to it — even to report the
     * failure.
     */
    redirect("/extension/connect?error=bad_redirect");
  }

  const store = await headers();
  const { exchangeCode } = await issueDeviceConsent(
    user.id,
    deviceLabel(store.get("user-agent")),
  );

  const target = new URL(redirectUri);
  target.searchParams.set("code", exchangeCode);
  if (state) target.searchParams.set("state", state);
  redirect(target.toString());
}

/** Decline, and tell the extension so its popup stops waiting. */
export async function declineDevice(formData: FormData): Promise<void> {
  const redirectUri = String(formData.get("redirect_uri") ?? "");
  const state = String(formData.get("state") ?? "");

  if (!redirectAllowed(redirectUri)) redirect("/dashboard");

  const target = new URL(redirectUri);
  target.searchParams.set("error", "access_denied");
  if (state) target.searchParams.set("state", state);
  redirect(target.toString());
}
