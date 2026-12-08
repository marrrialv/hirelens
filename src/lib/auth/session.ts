import "server-only";
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { PublicUser, User } from "@/lib/types";
import { findUserById } from "@/lib/db/store";
import { SESSION_MAX_AGE_SECONDS, issueSessionToken, readSessionToken, sessionMatches } from "./session-token";

/**
 * Sessions.
 *
 * A signed, HTTP-only cookie carrying the user id, an expiry and a stamp of
 * the password (see session-token.ts). The signature is HMAC-SHA256 over the
 * payload, verified in constant time. There is no server-side session table to
 * keep in sync, and nothing sensitive is stored in the cookie itself.
 */

const COOKIE_NAME = "hirelens_session";

/**
 * In development a stable fallback keeps sessions alive across restarts. In
 * production an unset secret is a hard failure rather than a silent downgrade.
 */
function secret(): string {
  const configured = process.env.SESSION_SECRET;
  if (configured && configured.length >= 32) return configured;

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "SESSION_SECRET must be set to at least 32 characters in production.",
    );
  }
  return "hirelens-development-secret-do-not-use-in-production";
}

/** Sign in as this account, as it is now (its current password hash). */
export async function createSession(user: Pick<User, "id" | "passwordHash">): Promise<void> {
  const store = await cookies();
  store.set(COOKIE_NAME, issueSessionToken(user, secret()), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

/** The signed-in user, or null. Never throws. */
export async function currentUser(): Promise<User | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;

  const claims = readSessionToken(token, secret());
  if (!claims) return null;

  const user = await findUserById(claims.userId);
  // A password change since this session was issued ends it.
  if (!user || !sessionMatches(claims, user, secret())) return null;
  return user;
}

/** For pages and routes that require a session. Redirects if absent. */
export async function requireUser(): Promise<User> {
  const user = await currentUser();
  if (!user) redirect("/signin");
  return user;
}

/** Strips the password hash and raw CV text before anything reaches the client. */
export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    onboarded: user.onboarded,
    plan: user.plan,
    profile: user.profile,
    cv: user.cv
      ? {
          fileName: user.cv.fileName,
          uploadedAt: user.cv.uploadedAt,
          totalYears: user.cv.parsed.totalYears,
          skills: user.cv.parsed.skills.slice(0, 12).map((skill) => skill.label),
        }
      : null,
  };
}

export function newId(prefix: string): string {
  return `${prefix}_${randomBytes(9).toString("base64url")}`;
}
