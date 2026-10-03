import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MinimalHeader } from "@/components/marketing/chrome";
import { requireUser, toPublicUser } from "@/lib/auth/session";
import { OnboardingFlow } from "./onboarding-flow";

export const metadata: Metadata = { title: "Set up your first analysis" };

export default async function OnboardingPage() {
  const user = await requireUser();
  if (user.onboarded) redirect("/dashboard");

  return (
    <div className="flex min-h-screen flex-col">
      <MinimalHeader />

      <main className="flex flex-1 justify-center px-6 pb-12 pt-24 sm:pt-28">
        <OnboardingFlow name={user.name} cv={toPublicUser(user).cv} />
      </main>
    </div>
  );
}
