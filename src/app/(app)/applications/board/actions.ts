"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { updateApplication } from "@/lib/db/store";
import { STAGES, type Stage } from "@/lib/types";

const schema = z.object({
  id: z.string().min(1),
  stage: z.enum(STAGES),
});

export interface MoveResult {
  ok: boolean;
  error?: string;
}

/**
 * Move one application to a new stage.
 *
 * The board applies the move optimistically and calls this; on failure it rolls
 * back and says so. Stage changes append a timeline entry inside the store, so
 * the application's history stays truthful regardless of which surface moved it.
 */
export async function moveApplicationStage(
  id: string,
  stage: Stage,
): Promise<MoveResult> {
  const user = await requireUser();

  const parsed = schema.safeParse({ id, stage });
  if (!parsed.success) return { ok: false, error: "That isn't a valid stage." };

  const updated = await updateApplication(parsed.data.id, user.id, {
    stage: parsed.data.stage,
  });
  if (!updated) return { ok: false, error: "We couldn't find that application." };

  revalidatePath("/applications/board");
  revalidatePath("/applications");
  revalidatePath("/dashboard");
  return { ok: true };
}
