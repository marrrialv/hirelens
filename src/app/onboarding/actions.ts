"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { updateUser } from "@/lib/db/store";

const profileSchema = z.object({
  targetRole: z.string().trim().min(2, "Tell us the kind of role you're after."),
  yearsExperience: z.string().trim().min(1),
  location: z.string().trim().min(1, "Add a location or 'Remote'."),
  industries: z.array(z.string()).max(6),
  targetCompanies: z.array(z.string()).max(10),
});

export interface OnboardingState {
  error: string | null;
}

function splitList(value: FormDataEntryValue | null): string[] {
  if (typeof value !== "string") return [];
  return value
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .slice(0, 10);
}

export async function saveProfile(
  _previous: OnboardingState,
  formData: FormData,
): Promise<OnboardingState> {
  const user = await requireUser();

  const parsed = profileSchema.safeParse({
    targetRole: formData.get("targetRole"),
    yearsExperience: formData.get("yearsExperience"),
    location: formData.get("location"),
    industries: formData.getAll("industries").map(String),
    targetCompanies: splitList(formData.get("targetCompanies")),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the details above." };
  }

  await updateUser(user.id, { profile: parsed.data });
  return { error: null };
}

/** Completes onboarding. The CV is required — the product needs it to work. */
export async function completeOnboarding(): Promise<void> {
  const user = await requireUser();
  if (!user.cv) redirect("/onboarding?step=cv&error=cv-required");

  await updateUser(user.id, { onboarded: true });
  redirect("/analyze?welcome=1");
}
