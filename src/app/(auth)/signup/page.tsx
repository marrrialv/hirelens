import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/auth-form";
import { signUp } from "../actions";
import { currentUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Create account" };

export default async function SignUpPage() {
  if (await currentUser()) redirect("/dashboard");

  return (
    <AuthForm
      mode="signup"
      action={signUp}
      googleConfigured={Boolean(process.env.GOOGLE_CLIENT_ID)}
    />
  );
}
