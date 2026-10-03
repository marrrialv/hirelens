import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * The OAuth `state` parameter.
 *
 * ## What it defends against
 *
 * Without it, anyone can send a signed-in user to the callback carrying their
 * own authorization code, and silently attach *their* calendar to the victim's
 * HireLens account. The victim then sees somebody else's interviews, and the
 * attacker's calendar is being read by an account they do not own. It is a real
 * attack with a boring name, and `state` is the documented defence.
 *
 * The value is bound to the session in two ways at once:
 *
 *   - **signed** with the app's own secret, so a value we did not issue fails;
 *   - **carrying the user id**, so a state minted for one account cannot be
 *     completed against another.
 *
 * The callback checks both, *and* that the value came back in the cookie it was
 * set in. Dropping any one of the three reopens the attack.
 *
 * ## Why this is not in the route file
 *
 * It was, and importing a route to test it drags `next/server` and React's
 * client context into a plain Node process. A route module should export route
 * handlers; helpers that need testing belong somewhere a test can reach without
 * booting half a framework.
 */

export const STATE_COOKIE = "hirelens_google_state";
export const STATE_TTL_SECONDS = 10 * 60;

function secret(): string {
  const configured = process.env.SESSION_SECRET;
  if (configured && configured.length >= 32) return configured;
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET must be set in production.");
  }
  return "hirelens-development-secret-do-not-use-in-production";
}

export function signState(userId: string, nonce: string, expiresAt: number): string {
  const payload = `${userId}.${nonce}.${expiresAt}`;
  const signature = createHmac("sha256", secret()).update(payload).digest("base64url");
  return `${Buffer.from(payload).toString("base64url")}.${signature}`;
}

export function verifyState(token: string, userId: string): boolean {
  const [encoded, signature] = token.split(".");
  if (!encoded || !signature) return false;

  const payload = Buffer.from(encoded, "base64url").toString("utf8");
  const expected = createHmac("sha256", secret()).update(payload).digest("base64url");

  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;

  const [subject, , expiresAt] = payload.split(".");
  if (subject !== userId) return false;
  return Number(expiresAt) > Date.now();
}
