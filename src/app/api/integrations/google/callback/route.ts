import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { currentUser } from "@/lib/auth/session";
import { enqueueJob, saveConnection } from "@/lib/db/store";
import {
  GoogleAuthError,
  exchangeCode,
  fetchIdentity,
  googleConfig,
} from "@/lib/google/oauth";
import { STATE_COOKIE, verifyState } from "@/lib/google/state";
import { siteOrigin } from "@/lib/site";
import { reportError } from "@/lib/observability";

/**
 * Finish connecting a Google Calendar.
 *
 * Every failure ends on `/settings` with a readable reason in the query string
 * rather than as a JSON error, because this URL is reached by a browser
 * redirect from Google — the person lands here, they are not calling an API,
 * and a wall of JSON is not an answer they can act on.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function back(reason?: string): NextResponse {
  const url = new URL("/settings", siteOrigin());
  if (reason) url.searchParams.set("google", reason);
  else url.searchParams.set("google", "connected");
  url.hash = "calendar";
  return NextResponse.redirect(url);
}

export async function GET(request: Request) {
  const user = await currentUser();
  if (!user) return back("signed_out");

  const config = googleConfig();
  if (!config) return back("not_configured");

  const params = new URL(request.url).searchParams;

  /* The user pressed Cancel on Google's consent screen. Not an error. */
  if (params.get("error")) return back("declined");

  const code = params.get("code");
  const state = params.get("state");
  if (!code || !state) return back("failed");

  /*
   * The state must match both the cookie we set and this user's id.
   *
   * The cookie proves the flow started in this browser; the signature proves we
   * issued it; the embedded user id proves it was issued for *this* account.
   * Dropping any one of the three reopens the attack where somebody attaches
   * their own calendar to another person's account.
   */
  const store = await cookies();
  const cookieState = store.get(STATE_COOKIE)?.value;
  store.delete(STATE_COOKIE);

  if (!cookieState || cookieState !== state || !verifyState(state, user.id)) {
    return back("state_mismatch");
  }

  try {
    const tokens = await exchangeCode(config, code);
    const identity = await fetchIdentity(tokens.accessToken);

    /*
     * No refresh token and no existing connection means offline access was not
     * granted, and the sync would die in an hour. Better to say so now than to
     * report a connection that quietly stops working.
     */
    await saveConnection({
      userId: user.id,
      provider: "google",
      providerAccountId: identity.sub,
      scopes: tokens.scopes,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresAt: tokens.expiresAt,
      /* The address is kept because matching needs the user's own domain to
         tell an internal meeting from an interview. */
      data: { email: identity.email },
    });

    /* Read the calendar now, so the screen they return to has something on it. */
    await enqueueJob("calendar.sync", user.id, {});

    return back();
  } catch (error) {
    if (error instanceof GoogleAuthError) return back("failed");
    reportError("integration", error, { route: "/api/integrations/google/callback", provider: "google" });
    return back("failed");
  }
}
