import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { User } from "@/lib/types";

/**
 * Password reset tokens.
 *
 * ## Why there is no tokens table
 *
 * A reset token has to be single-use and expiring. The usual way is a row per
 * token, which means a new table, a cleanup job, and a second thing that must
 * behave identically on both storage backends.
 *
 * Binding the signature to the user's **current password hash** gets both
 * properties for free:
 *
 *  - **Expiring**, because the expiry is inside the signed payload.
 *  - **Single-use**, because completing the reset changes the password hash,
 *    which changes the key, which makes every token issued before it fail to
 *    verify. That also invalidates outstanding tokens when the password is
 *    changed by any other means, which a tokens table would not do unless
 *    someone remembered to write that code.
 *
 * The hash never leaves the server and is not recoverable from the token: it is
 * an HMAC key, not part of the message.
 *
 * ## What this is not
 *
 * It is not a session. A valid token proves control of the mailbox at the time
 * it was issued, nothing more, so it is accepted only by the reset form.
 */

const TTL_SECONDS = 60 * 60; // One hour.

function secret(): string {
  const configured = process.env.SESSION_SECRET;
  if (configured && configured.length >= 32) return configured;
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET must be set to at least 32 characters in production.");
  }
  return "hirelens-development-secret-do-not-use-in-production";
}

/** The HMAC key: the app secret, bound to this user's current credentials. */
function keyFor(user: User): string {
  return `${secret()}:${user.id}:${user.passwordHash ?? "none"}`;
}

function sign(user: User, payload: string): string {
  return createHmac("sha256", keyFor(user)).update(payload).digest("base64url");
}

/** A token the user can carry back to the reset form. */
export function createResetToken(user: User): string {
  const payload = `${user.id}.${Date.now() + TTL_SECONDS * 1000}`;
  return `${Buffer.from(payload).toString("base64url")}.${sign(user, payload)}`;
}

/** The user id a token claims, without verifying it. */
export function userIdFromToken(token: string): string | null {
  const [encoded] = token.split(".");
  if (!encoded) return null;
  try {
    const payload = Buffer.from(encoded, "base64url").toString("utf8");
    const [userId] = payload.split(".");
    return userId || null;
  } catch {
    return null;
  }
}

export type ResetTokenState = "valid" | "expired" | "invalid";

/**
 * Is this token good for this user right now?
 *
 * Expiry is reported separately from a bad signature because they need
 * different words: "this link has expired, request another" is actionable,
 * while "this link is not valid" is what a tampered or already-used token
 * deserves.
 */
export function verifyResetToken(token: string, user: User): ResetTokenState {
  const [encoded, signature] = token.split(".");
  if (!encoded || !signature) return "invalid";

  let payload: string;
  try {
    payload = Buffer.from(encoded, "base64url").toString("utf8");
  } catch {
    return "invalid";
  }

  const expected = sign(user, payload);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return "invalid";

  const [userId, expiresAt] = payload.split(".");
  if (!userId || userId !== user.id) return "invalid";
  if (!expiresAt || Number(expiresAt) < Date.now()) return "expired";
  return "valid";
}
