import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * The session cookie's contents, with no framework in it — so the tests that
 * sign in over HTTP and the unit tests use exactly what the app uses.
 *
 * `<base64url(userId.expiresAt.stamp)>.<HMAC-SHA256>`
 *
 * The stamp is a keyed hash of the account's password hash. Changing the
 * password changes it, so every session issued before a reset — on any device,
 * including one an attacker copied the cookie from — stops working. Before it,
 * a session was valid for its whole 30 days whatever happened to the password.
 */

export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

export function credentialStamp(passwordHash: string | null, secret: string): string {
  return createHmac("sha256", secret).update(`credential:${passwordHash ?? ""}`).digest("base64url").slice(0, 22);
}

const sign = (payload: string, secret: string) => createHmac("sha256", secret).update(payload).digest("base64url");

function equal(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function issueSessionToken(
  user: { id: string; passwordHash: string | null },
  secret: string,
  now = Date.now(),
  maxAgeSeconds = SESSION_MAX_AGE_SECONDS,
): string {
  const payload = `${user.id}.${now + maxAgeSeconds * 1000}.${credentialStamp(user.passwordHash, secret)}`;
  return `${Buffer.from(payload).toString("base64url")}.${sign(payload, secret)}`;
}

/** The signed claims, or null if the signature is wrong, the token expired or is malformed. */
export function readSessionToken(token: string, secret: string, now = Date.now()): { userId: string; stamp: string } | null {
  const [encoded, signature, ...rest] = token.split(".");
  if (!encoded || !signature || rest.length) return null;
  const payload = Buffer.from(encoded, "base64url").toString("utf8");
  if (!equal(signature, sign(payload, secret))) return null;
  const [userId, expiresAt, stamp, ...extra] = payload.split(".");
  // Tokens from before the stamp existed have two parts; they are refused,
  // which signs everyone out once.
  if (!userId || !expiresAt || !stamp || extra.length) return null;
  if (!(Number(expiresAt) > now)) return null;
  return { userId, stamp };
}

/** Does this session still belong to the account as it is now? */
export function sessionMatches(claims: { stamp: string }, user: { passwordHash: string | null }, secret: string): boolean {
  return equal(claims.stamp, credentialStamp(user.passwordHash, secret));
}
