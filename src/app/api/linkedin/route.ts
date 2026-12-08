import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { updateUser } from "@/lib/db/store";
import { consume, retryMessage } from "@/lib/auth/rate-limit";
import { ArchiveError, MAX_ARCHIVE_BYTES, parseArchive } from "@/lib/linkedin/archive";
import { diffProfile } from "@/lib/linkedin/merge";

/**
 * Import a member's own LinkedIn data export.
 *
 * ## What happens to the file
 *
 * It is read in memory, four files inside it are parsed, and it is never
 * written anywhere. There is no upload directory, no temporary path and no
 * object store — the request body is the only copy that ever exists, and it
 * goes away with the request.
 *
 * That is not incidental. The archive contains the member's connections, their
 * private messages, their ad-targeting profile and their login history. Keeping
 * it, even briefly, would mean holding all of that; and `parseArchive` refuses
 * to decompress anything outside its four-file allowlist, so the rest is never
 * even inflated into memory.
 *
 * What is stored is the extracted profile — positions, skills, education — and
 * a list of the files that were skipped, so the claim above is one the person
 * can check on their own profile page.
 *
 * ## The response is a comparison, not a confirmation
 *
 * Nothing is merged here. The route returns the difference between the export
 * and the CV, and a separate, deliberate action applies whichever parts the
 * person picks. Importing is not the same as agreeing to it.
 */

export const runtime = "nodejs";
export const maxDuration = 30;

function fail(error: string, hint: string | null = null, status = 400) {
  return NextResponse.json({ error, hint }, { status });
}

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return fail("You need to be signed in.", null, 401);

  /* Unzipping and parsing four CSVs is real work on a multi-megabyte file. */
  const rate = await consume("cvUpload", user.id);
  if (!rate.ok) {
    return fail("Too many uploads in a short time.", retryMessage(rate.retryAfter), 429);
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail("We couldn't read that upload.", "Try selecting the file again.");
  }

  const file = form.get("archive");
  if (!(file instanceof File)) {
    return fail("No file was attached.", "Choose the ZIP LinkedIn sent you.");
  }

  if (file.size === 0) {
    return fail("That file is empty.", "Check the download completed, then try again.");
  }
  if (file.size > MAX_ARCHIVE_BYTES) {
    return fail(
      "That archive is larger than we can read.",
      "Make sure you picked the LinkedIn export and not another file.",
      413,
    );
  }
  if (!/\.zip$/i.test(file.name)) {
    return fail(
      "That doesn't look like a LinkedIn archive.",
      "LinkedIn sends a .zip file — upload it without unzipping it first.",
      415,
    );
  }

  let profile;
  try {
    profile = parseArchive(new Uint8Array(await file.arrayBuffer()), file.name);
  } catch (error) {
    if (error instanceof ArchiveError) return fail(error.message, error.hint, 422);
    return fail(
      "We couldn't read that archive.",
      "If it came from LinkedIn and still fails, get in touch and we'll take a look.",
      422,
    );
  }

  /*
   * Stored before the merge, deliberately.
   *
   * The comparison below can be long, and someone may leave it open, close the
   * tab, or come back tomorrow. Persisting the import now means the work of
   * fetching and uploading a LinkedIn archive is never lost to a change of
   * mind about which roles to keep.
   */
  await updateUser(user.id, { linkedin: profile });

  const diff = diffProfile(profile, user.cv?.parsed ?? null);

  return NextResponse.json({
    profile: {
      importedAt: profile.importedAt,
      fileName: profile.fileName,
      headline: profile.headline,
      positions: profile.positions.length,
      skills: profile.skills.length,
      education: profile.education.length,
      skipped: profile.skipped,
      warnings: profile.warnings,
    },
    diff,
    hasCv: Boolean(user.cv),
  });
}

/** Remove a stored import. The merged content stays in the CV. */
export async function DELETE() {
  const user = await currentUser();
  if (!user) return fail("You need to be signed in.", null, 401);

  await updateUser(user.id, { linkedin: null });
  return NextResponse.json({ ok: true });
}
