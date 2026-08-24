import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/auth-form";
import { signIn } from "../actions";
import { currentUser } from "@/lib/auth/session";
import { DEMO_EMAIL, DEMO_PASSWORD, demoEnabled } from "@/lib/demo/seed";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage() {
  if (await currentUser()) redirect("/dashboard");

  return (
    <AuthForm
      mode="signin"
      action={signIn}
      googleConfigured={Boolean(process.env.GOOGLE_CLIENT_ID)}
      {...(demoEnabled()
        ? { demoHint: { email: DEMO_EMAIL, password: DEMO_PASSWORD } }
        : {})}
    />
  );
}
