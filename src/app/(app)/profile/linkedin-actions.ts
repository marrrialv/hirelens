"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { updateUser } from "@/lib/db/store";
import { diffProfile, mergeIntoCv } from "@/lib/linkedin/merge";

/**
 * Apply the parts of a LinkedIn import the person chose.
 *
 * ## The selection is re-derived, never trusted
 *
 * The form sends indices and skill names. Those are read against a diff
 * computed here, from the stored import and the stored CV — not against
 * anything the browser sent. So a tampered form can at worst select a different
 * one of *their own* imported roles, which is a choice they already had.
 *
 * ## Merging rewrites the CV's text
 *
 * `mergeIntoCv` appends CV-shaped text and re-parses the whole document, rather
 * than assembling a `ParsedCv` by hand. The schema comment on `users.cv` is the
 * reason: the raw text is kept so a parser improvement can be re-applied later,
 * and a profile merged as structure would be exempt from that forever.
 */
export async function applyLinkedInMerge(formData: FormData): Promise<void> {
  const user = await requireUser();

  const profile = user.linkedin;
  if (!profile || !user.cv) return;

  const diff = diffProfile(profile, user.cv.parsed);

  const roles = formData
    .getAll("role")
    .map((value) => Number(value))
    .filter((index) => Number.isInteger(index) && index >= 0 && index < diff.newRoles.length);

  const skills = formData
    .getAll("skill")
    .map((value) => String(value))
    .filter((name) => diff.newSkills.includes(name));

  if (!roles.length && !skills.length) return;

  const merged = mergeIntoCv(user.cv.text, profile, diff, { roles, skills });

  await updateUser(user.id, {
    cv: {
      ...user.cv,
      text: merged.text,
      parsed: merged.parsed,
      /*
       * The upload stamp moves, because for every purpose downstream this is
       * now a different CV: it scores differently, and the profile page's
       * "last updated" would otherwise report the original upload for a
       * document that has since changed.
       */
      uploadedAt: new Date().toISOString(),
    },
  });

  revalidatePath("/profile");
  revalidatePath("/dashboard");
}

/** Forget the import. Anything already merged stays in the CV. */
export async function discardLinkedInImport(): Promise<void> {
  const user = await requireUser();
  await updateUser(user.id, { linkedin: null });
  revalidatePath("/profile");
}
