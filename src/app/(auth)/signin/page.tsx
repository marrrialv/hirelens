import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/auth-form";
import { signIn } from "../actions";
import { currentUser } from "@/lib/auth/session";
import { DEMO_EMAIL, DEMO_PASSWORD, demoEnabled } from "@/lib/demo/seed";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  if (await currentUser()) redirect("/dashboard");

  // Passed straight through to a hidden field; `safeNext` in the action is what
  // decides whether it is allowed to be a destination.
  const { next } = await searchParams;

  return (
    <AuthForm
      mode="signin"
      action={signIn}
      {...(next ? { next } : {})}
      {...(demoEnabled()
        ? { demoHint: { email: DEMO_EMAIL, password: DEMO_PASSWORD } }
        : {})}
    />
  );
}
