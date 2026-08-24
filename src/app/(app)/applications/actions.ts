"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { deleteApplication, updateApplication } from "@/lib/db/store";
import { STAGES } from "@/lib/types";

const updateSchema = z.object({
  id: z.string().min(1),
  stage: z.enum(STAGES).optional(),
  nextAction: z.string().trim().max(300).optional(),
  notes: z.string().max(8000).optional(),
});

export async function updateApplicationAction(formData: FormData): Promise<void> {
  const user = await requireUser();

  const raw = {
    id: formData.get("id"),
    stage: formData.get("stage") ?? undefined,
    nextAction: formData.get("nextAction") ?? undefined,
    notes: formData.get("notes") ?? undefined,
  };

  const parsed = updateSchema.safeParse(raw);
  if (!parsed.success) return;

  const { id, ...patch } = parsed.data;
  await updateApplication(id, user.id, {
    ...patch,
    // An empty input clears the field rather than storing "".
    nextAction: patch.nextAction === "" ? null : patch.nextAction,
  });

  revalidatePath(`/applications/${id}`);
  revalidatePath("/applications");
  revalidatePath("/dashboard");
}

export async function deleteApplicationAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = formData.get("id");
  if (typeof id !== "string") return;

  await deleteApplication(id, user.id);
  revalidatePath("/applications");
  revalidatePath("/dashboard");
  redirect("/applications");
}
