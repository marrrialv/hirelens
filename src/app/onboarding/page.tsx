import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Door } from "@/components/shell/door";
import { requireUser, toPublicUser } from "@/lib/auth/session";
import { OnboardingFlow } from "./onboarding-flow";

export const metadata: Metadata = { title: "Set up your first analysis" };

export default async function OnboardingPage() {
  const user = await requireUser();
  if (user.onboarded) redirect("/dashboard");

  return (
    /* The first screen after signing up, in the app's own palette — the
       step from here to the dashboard is then no change of look at all. */
    <Door className="justify-center pb-12 pt-6 sm:pt-10">
      <OnboardingFlow name={user.name} cv={toPublicUser(user).cv} />
    </Door>
  );
}
