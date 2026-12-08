"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { checkPasswordStrength, hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSession, destroySession, newId } from "@/lib/auth/session";
import { findUserByEmail, insertUser } from "@/lib/db/store";
import { callerAddress, consume, reset, retryMessage } from "@/lib/auth/rate-limit";
import type { User } from "@/lib/types";
import { safeNext } from "@/lib/auth/next-path";

export interface AuthState {
  error: string | null;
  field?: "name" | "email" | "password";
}

const emailSchema = z.string().trim().toLowerCase().email();

const signUpSchema = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(80),
  email: emailSchema,
  password: z.string(),
});

export async function signUp(
  _previous: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const parsed = signUpSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return {
      error:
        issue.path[0] === "email"
          ? "Enter a valid email address."
          : (issue.message ?? "Check the details you entered."),
      field: issue.path[0] as AuthState["field"],
    };
  }

  // Account creation is metered per caller: it is the cheapest way to consume
  // the API budget, since every new account carries a free analysis.
  const signUpLimit = await consume("signUp", `ip:${await callerAddress()}`);
  if (!signUpLimit.ok) {
    return {
      error: `Too many accounts created from here. ${retryMessage(signUpLimit.retryAfter)}`,
      field: "email",
    };
  }

  const strength = checkPasswordStrength(parsed.data.password);
  if (!strength.ok) {
    return { error: strength.message, field: "password" };
  }

  const existing = await findUserByEmail(parsed.data.email);
  if (existing) {
    return {
      error: "An account already exists for that email. Sign in instead.",
      field: "email",
    };
  }

  const user: User = {
    id: newId("usr"),
    email: parsed.data.email,
    name: parsed.data.name,
    passwordHash: await hashPassword(parsed.data.password),
    provider: "password",
    createdAt: new Date().toISOString(),
    onboarded: false,
    plan: "free",
    profile: null,
    cv: null,
    linkedin: null,
  };

  await insertUser(user);
  await createSession(user.id);
  redirect("/onboarding");
}

const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1),
});

export async function signIn(
  _previous: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { error: "Enter your email and password.", field: "email" };
  }

  /*
   * Metered before the password is checked.
   *
   * `verifyPassword` is constant time and does equal work for a missing user,
   * which defeats timing attacks and user enumeration — and does nothing at all
   * against volume. Until now a password could be attacked as fast as the
   * network allowed.
   *
   * Two buckets, because they stop different things. The address bucket stops
   * one account being ground down from many clients; the caller bucket stops
   * one client working through many accounts. Both are consumed on every
   * attempt, so an attacker cannot pick whichever is cheaper.
   */
  const address = await callerAddress();
  const [byAccount, byCaller] = await Promise.all([
    consume("signIn", `email:${parsed.data.email}`),
    consume("signInCaller", `ip:${address}`),
  ]);
  if (!byAccount.ok || !byCaller.ok) {
    return {
      error: `Too many sign-in attempts. ${retryMessage(Math.max(byAccount.retryAfter, byCaller.retryAfter))}`,
      field: "password",
    };
  }

  const user = await findUserByEmail(parsed.data.email);
  // verifyPassword performs the same work for a missing user, so the response
  // time does not reveal whether the address is registered.
  const valid = await verifyPassword(parsed.data.password, user?.passwordHash ?? null);

  if (!user || !valid) {
    /*
     * One message for both failures, and it names neither.
     *
     * "That email and password don't match" is true whether the address is
     * unknown or the password is wrong, and it does not tell an attacker which
     * half to keep. The remaining-attempts count is deliberately not shown:
     * it is useful to a script and merely alarming to a person.
     */
    return { error: "That email and password don't match.", field: "password" };
  }

  /*
   * A success clears the account bucket.
   *
   * Otherwise someone who mistyped their password five times and then got it
   * right would still be locked out on their next visit — punishing the person
   * who proved they own the account. The caller bucket is left alone, so a
   * client sweeping many accounts gains nothing by occasionally guessing one.
   */
  await reset("signIn", `email:${parsed.data.email}`);

  await createSession(user.id);

  const next = safeNext(formData.get("next"));
  redirect(next ?? (user.onboarded ? "/dashboard" : "/onboarding"));
}

export async function signOut(): Promise<void> {
  await destroySession();
  redirect("/");
}
