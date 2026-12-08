"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import {
  addSearch,
  deleteSearch,
  enqueueJob,
  findSearch,
  listSearches,
  nextRunFor,
  updateSearch,
} from "@/lib/db/store";
import { consume } from "@/lib/auth/rate-limit";
import type { SearchCadence } from "@/lib/types";

/**
 * Watching a company's job board.
 *
 * ## Where the keywords come from
 *
 * The target role captured during onboarding, split into words. Someone whose
 * target role is "Senior Backend Engineer" gets `backend` and `engineer` — good
 * enough to keep a four-hundred-role board from burying their inbox, and coarse
 * enough that it will not silently hide the one posting they wanted.
 *
 * `senior` is dropped deliberately: seniority in a title is the least reliable
 * word in job advertising, and filtering on it would discard exactly the
 * stretch roles this product exists to evaluate.
 */
const IGNORED_WORDS = new Set([
  "senior",
  "staff",
  "principal",
  "lead",
  "junior",
  "mid",
  "level",
  "i",
  "ii",
  "iii",
  "the",
  "and",
  "of",
  "a",
]);

function keywordsFromRole(targetRole: string | undefined): string[] {
  if (!targetRole) return [];
  return [
    ...new Set(
      targetRole
        .toLowerCase()
        .split(/[^a-z0-9+#.]+/)
        .filter((word) => word.length > 2 && !IGNORED_WORDS.has(word)),
    ),
  ].slice(0, 6);
}

/** How many companies one account may watch. */
const MAX_SEARCHES = 25;

export async function watchCompany(formData: FormData): Promise<void> {
  const user = await requireUser();

  const company = String(formData.get("company") ?? "").trim();
  if (!company) return;

  /*
   * Metered, because adding a company schedules an immediate poll and each poll
   * reaches three third-party APIs. Someone pasting a list would otherwise turn
   * one click into a burst of requests against Greenhouse.
   */
  const rate = await consume("discoveryPoll", user.id);
  if (!rate.ok) return;

  const existing = await listSearches(user.id);
  if (existing.length >= MAX_SEARCHES) return;

  const search = await addSearch(user.id, company, keywordsFromRole(user.profile?.targetRole));

  /* Look now rather than tomorrow — a screen that says "we'll check later" is
     indistinguishable from one that is broken. */
  await enqueueJob("discovery.poll", user.id, { searchId: search.id });

  revalidatePath("/inbox");
}

export async function unwatchCompany(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  if (!id) return;

  await deleteSearch(id, user.id);
  revalidatePath("/inbox");
}

export async function setCadence(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  const cadence = String(formData.get("cadence") ?? "") as SearchCadence;
  if (!id || !["daily", "weekly", "paused"].includes(cadence)) return;

  const search = await findSearch(id, user.id);
  if (!search) return;

  await updateSearch(id, user.id, { cadence }, nextRunFor(cadence));
  revalidatePath("/inbox");
}

/** Poll one company now, rather than waiting for its next scheduled run. */
export async function checkNow(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  if (!id) return;

  const rate = await consume("discoveryPoll", user.id);
  if (!rate.ok) return;

  const search = await findSearch(id, user.id);
  if (!search) return;

  await enqueueJob("discovery.poll", user.id, { searchId: search.id });
  revalidatePath("/inbox");
}
