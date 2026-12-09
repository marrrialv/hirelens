import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import { currentUser } from "@/lib/auth/session";
import { authorizationUrl, googleConfig } from "@/lib/google/oauth";
import { STATE_COOKIE, STATE_TTL_SECONDS, signState } from "@/lib/google/state";
import { siteOrigin } from "@/lib/site";

/**
 * Start connecting a Google Calendar.
 *
 * The CSRF defence lives in `@/lib/google/state` — see the note there for what
 * it stops. This route mints one, sets it in a short-lived cookie, and sends
 * the person to Google.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const user = await currentUser();
  if (!user) {
    return NextResponse.redirect(
      new URL("/signin?next=/settings", siteOrigin()),
    );
  }

  const config = googleConfig();
  if (!config) {
    return NextResponse.json(
      {
        error: "Google Calendar is not configured on this deployment.",
        hint: "Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and a valid TOKEN_ENCRYPTION_KEY.",
      },
      { status: 501 },
    );
  }

  const state = signState(
    user.id,
    randomBytes(16).toString("base64url"),
    Date.now() + STATE_TTL_SECONDS * 1000,
  );

  const store = await cookies();
  store.set(STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: STATE_TTL_SECONDS,
  });

  return NextResponse.redirect(authorizationUrl(config, state));
}
