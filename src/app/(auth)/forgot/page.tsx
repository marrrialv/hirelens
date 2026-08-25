import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ForgotForm } from "@/components/auth/reset-forms";
import { requestPasswordReset } from "../reset-actions";
import { currentUser } from "@/lib/auth/session";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: "Reset your password" };

export default async function ForgotPage() {
  if (await currentUser()) redirect("/dashboard");
  return <ForgotForm action={requestPasswordReset} supportEmail={BRAND.supportEmail} />;
}
