import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { updateUser } from "@/lib/db/store";
import { cvLibraryOf, documentFromCv, nameFromFile, newDocId, withoutDocument } from "@/lib/cv-library";
import {
  ACCEPTED_EXTENSIONS,
  ExtractionError,
  MAX_UPLOAD_BYTES,
  extractText,
} from "@/lib/parsing/extract-text";
import { parseCv } from "@/lib/parsing/cv-parser";
import { normalisePastedText } from "@/lib/parsing/lines";
import { consume, retryMessage } from "@/lib/auth/rate-limit";

export const runtime = "nodejs";

/** Pasted CV text above this is refused. Ten pages of dense text is ~30k. */
const MAX_PASTED_CHARS = 60_000;

export interface CvUploadResponse {
  /** The library document the upload became. */
  id: string;
  /** True when it is now the CV new job checks read. */
  main: boolean;
  fileName: string;
  uploadedAt: string;
  totalYears: number;
  skillCount: number;
  roleCount: number;
  name: string | null;
  warnings: string[];
}

function badRequest(error: string, hint?: string, status = 400) {
  return NextResponse.json({ error, hint: hint ?? null }, { status });
}

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return badRequest("You need to be signed in.", undefined, 401);

  // Parsing a document is cheap but not free, and the upload path accepts
  // multi-megabyte files.
  const rate = await consume("cvUpload", user.id);
  if (!rate.ok) {
    return badRequest("Too many uploads in a short time.", retryMessage(rate.retryAfter), 429);
  }

  let text: string;
  let fileName: string;
  let warnings: string[] = [];
  /*
   * `target: "library"` adds the CV to the library without changing the one
   * new job checks read (the My CVs page). Anything else — onboarding, the
   * profile page, the job-check form — replaces the main CV, as it always
   * has; the CV it replaces now stays in the library instead of vanishing.
   */
  let toLibrary = false;
  let requestedName: string | null = null;

  const contentType = request.headers.get("content-type") ?? "";

  if (contentType.includes("application/json")) {
    // Paste-as-text path — the fallback whenever a file cannot be read.
    const body = (await request.json().catch(() => null)) as {
      text?: unknown;
      target?: unknown;
      name?: unknown;
    } | null;
    toLibrary = body?.target === "library";
    requestedName = typeof body?.name === "string" ? body.name.trim().slice(0, 80) || null : null;

    if (typeof body?.text !== "string" || body.text.trim().length < 200) {
      return badRequest(
        "That doesn't look like a complete CV.",
        "Paste the full text, including your roles and skills — at least a couple of hundred characters.",
      );
    }
    // The file path is capped by MAX_UPLOAD_BYTES; pasted text needs the same
    // ceiling or it is the way around it. A CV is a few thousand characters.
    if (body.text.length > MAX_PASTED_CHARS) {
      return badRequest(
        "That's too long to be a CV.",
        `Paste the CV itself — up to about ${Math.round(MAX_PASTED_CHARS / 1000)}k characters.`,
      );
    }
    text = body.text.trim();
    fileName = "pasted-cv.txt";
  } else {
    const formData = await request.formData().catch(() => null);
    const file = formData?.get("file");
    toLibrary = formData?.get("target") === "library";
    const named = formData?.get("name");
    requestedName = typeof named === "string" ? named.trim().slice(0, 80) || null : null;

    if (!(file instanceof File)) {
      return badRequest("No file was received.", "Choose a file and try again.");
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return badRequest(
        "That file is larger than 8 MB.",
        "Export a text-based PDF, which is usually far smaller.",
      );
    }
    if (!ACCEPTED_EXTENSIONS.some((ext) => file.name.toLowerCase().endsWith(ext))) {
      return badRequest(
        "That file type isn't supported.",
        `Upload one of: ${ACCEPTED_EXTENSIONS.join(", ")}.`,
      );
    }

    try {
      const buffer = Buffer.from(await file.arrayBuffer());
      const extracted = await extractText(buffer, file.name);
      text = extracted.text;
      warnings = extracted.warnings;
      fileName = file.name;
    } catch (error) {
      if (error instanceof ExtractionError) {
        return badRequest(error.message, error.hint);
      }
      return badRequest(
        "We couldn't read that file.",
        "Try a different export, or paste your CV as text.",
      );
    }
  }

  // Stored as read: phone pastes and some exports carry U+2028 line breaks
  // and odd spaces that the CV view would otherwise show as one paragraph.
  text = normalisePastedText(text).trim();
  const parsed = parseCv(text, fileName);

  // A CV with no detectable roles or skills would produce a meaningless score,
  // so refuse it here rather than silently analysing nothing.
  if (!parsed.skills.length && !parsed.roles.length) {
    return badRequest(
      "We couldn't find any roles or skills in that document.",
      "Check you uploaded your CV rather than a cover letter, or paste the text instead.",
    );
  }

  const uploadedAt = new Date().toISOString();
  const stored = { fileName, uploadedAt, text, parsed };
  /* Read before writing, so the CV being replaced is already in it. */
  const library = cvLibraryOf(user);
  const same = library.documents.find((doc) => doc.text === text);
  const doc =
    same ??
    documentFromCv(stored, { id: newDocId(), name: requestedName ?? nameFromFile(fileName) });
  const documents = same ? library.documents : [doc, ...library.documents];
  /* The first CV an account has is always the main one. */
  const main = !toLibrary || !user.cv;
  await updateUser(
    user.id,
    main
      ? { cv: stored, cvLibrary: { mainId: doc.id, documents } }
      : { cvLibrary: { ...library, documents } },
  );

  const response: CvUploadResponse = {
    id: doc.id,
    main,
    fileName,
    uploadedAt,
    totalYears: parsed.totalYears,
    skillCount: parsed.skills.length,
    roleCount: parsed.roles.length,
    name: parsed.name,
    warnings: [...warnings, ...parsed.warnings],
  };

  return NextResponse.json(response);
}

/**
 * Remove the CV — the text, not just the pointer to it.
 *
 * This cleared `cv` alone, while the same text stayed in the library as the
 * main document: "Remove CV" removed nothing a person could no longer see at
 * /cv. Now the main document goes too. Other CVs in the library are separate
 * documents with their own archive and delete.
 */
export async function DELETE() {
  const user = await currentUser();
  if (!user) return badRequest("You need to be signed in.", undefined, 401);

  const library = cvLibraryOf(user);
  await updateUser(user.id, { cv: null, cvLibrary: withoutDocument(library, library.mainId) });
  return NextResponse.json({ ok: true });
}
