import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { PublicUser, User } from "@/lib/types";
import { findUserById } from "@/lib/db/store";

/**
 * Sessions.
 *
 * A signed, HTTP-only cookie carrying the user id and an expiry. The signature
 * is HMAC-SHA256 over the payload, verified in constant time. There is no
 * server-side session table to keep in sync, and nothing sensitive is stored in
 * the cookie itself.
 */

const COOKIE_NAME = "hirelens_session";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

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

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

function serialise(userId: string): string {
  const payload = `${userId}.${Date.now() + MAX_AGE_SECONDS * 1000}`;
  return `${Buffer.from(payload).toString("base64url")}.${sign(payload)}`;
}

function deserialise(token: string): string | null {
  const [encoded, signature] = token.split(".");
  if (!encoded || !signature) return null;

  const payload = Buffer.from(encoded, "base64url").toString("utf8");
  const expected = sign(payload);

  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  const [userId, expiresAt] = payload.split(".");
  if (!userId || !expiresAt || Number(expiresAt) < Date.now()) return null;
  return userId;
}

export async function createSession(userId: string): Promise<void> {
  const store = await cookies();
  store.set(COOKIE_NAME, serialise(userId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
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

  const userId = deserialise(token);
  if (!userId) return null;

  return findUserById(userId);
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
