import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MinimalHeader } from "@/components/marketing/chrome";
import { requireUser, toPublicUser } from "@/lib/auth/session";
import { OnboardingFlow } from "./onboarding-flow";

export const metadata: Metadata = { title: "Set up your account" };

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ step?: string }>;
}) {
  const user = await requireUser();
  if (user.onboarded) redirect("/dashboard");

  const { step } = await searchParams;
  const publicUser = toPublicUser(user);

  return (
    <div className="flex min-h-screen flex-col">
      <MinimalHeader />

      <main className="flex flex-1 justify-center px-6 py-12">
        <OnboardingFlow
          name={user.name}
          profile={user.profile}
          cv={publicUser.cv}
          initialStep={step === "cv" || user.profile ? "cv" : "profile"}
        />
      </main>
    </div>
  );
}
