"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { checkPasswordStrength, hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSession, destroySession, newId } from "@/lib/auth/session";
import { findUserByEmail, insertUser } from "@/lib/db/store";
import type { User } from "@/lib/types";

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

  const user = await findUserByEmail(parsed.data.email);
  // verifyPassword performs the same work for a missing user, so the response
  // time does not reveal whether the address is registered.
  const valid = await verifyPassword(parsed.data.password, user?.passwordHash ?? null);

  if (!user || !valid) {
    return { error: "That email and password don't match.", field: "password" };
  }

  await createSession(user.id);
  redirect(user.onboarded ? "/dashboard" : "/onboarding");
}

export async function signOut(): Promise<void> {
  await destroySession();
  redirect("/");
}
