"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { updateUser } from "@/lib/db/store";

const schema = z.object({
  targetRole: z.string().trim().min(2, "Tell us the kind of role you're after."),
  yearsExperience: z.string().trim().min(1),
  location: z.string().trim().min(1, "Add a location or 'Remote'."),
  industries: z.array(z.string()).max(8),
  targetCompanies: z.array(z.string()).max(10),
});

export interface ProfileState {
  error: string | null;
  saved: boolean;
}

export async function saveProfileAction(
  _previous: ProfileState,
  formData: FormData,
): Promise<ProfileState> {
  const user = await requireUser();

  const parsed = schema.safeParse({
    targetRole: formData.get("targetRole"),
    yearsExperience: formData.get("yearsExperience"),
    location: formData.get("location"),
    industries: formData.getAll("industries").map(String),
    targetCompanies: String(formData.get("targetCompanies") ?? "")
      .split(",")
      .map((entry) => entry.trim())
      .filter(Boolean)
      .slice(0, 10),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the details.", saved: false };
  }

  await updateUser(user.id, { profile: parsed.data });
  revalidatePath("/profile");
  return { error: null, saved: true };
}
