"use server";

import { consume, retryMessage } from "@/lib/auth/rate-limit";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { findAnalysis, updateUser } from "@/lib/db/store";
import { parseCv } from "@/lib/parsing/cv-parser";
import { normalisePastedText } from "@/lib/parsing/lines";
import {
  cvFromDocument,
  cvLibraryOf,
  newDocId,
  withParsed,
  withoutDocument,
} from "@/lib/cv-library";
import { jobHeading, type CvDocument, type CvLibrary, type User } from "@/lib/types";

/**
 * Everything the CV library can do to a CV.
 *
 * Each action reads the library as it stands (`cvLibraryOf`, which folds in
 * a CV replaced elsewhere), changes it, and writes it back whole. The main
 * CV is the one new job checks read, so anything that changes it also
 * rewrites `User.cv` in the same write.
 */

export interface CvActionResult {
  ok: boolean;
  error?: string;
  /** The document created or changed, where there is one. */
  id?: string;
}

const MAX_TEXT = 60_000;

async function load() {
  const user = await requireUser();
  return { user, library: cvLibraryOf(user) };
}

async function save(user: User, library: CvLibrary, extra: Partial<User> = {}) {
  await updateUser(user.id, { cvLibrary: library, ...extra });
  revalidatePath("/cv");
  revalidatePath("/home");
}

function find(library: CvLibrary, id: string): CvDocument | null {
  return library.documents.find((doc) => doc.id === id) ?? null;
}

function replace(library: CvLibrary, doc: CvDocument): CvLibrary {
  return { ...library, documents: library.documents.map((d) => (d.id === doc.id ? doc : d)) };
}

/** Parse edited text, refusing a document that has stopped being a CV. */
function reparse(text: string, fileName: string) {
  const parsed = parseCv(text, fileName);
  if (!parsed.skills.length && !parsed.roles.length) return null;
  return parsed;
}

export async function renameCvAction(id: string, name: string): Promise<CvActionResult> {
  const clean = z.string().trim().min(1).max(80).safeParse(name);
  if (!clean.success) return { ok: false, error: "Give it a name of up to 80 characters." };
  const { user, library } = await load();
  const doc = find(library, id);
  if (!doc) return { ok: false, error: "That CV is no longer in your library." };
  await save(user, replace(library, { ...doc, name: clean.data, updatedAt: new Date().toISOString() }));
  return { ok: true, id };
}

export async function duplicateCvAction(id: string): Promise<CvActionResult> {
  const { user, library } = await load();
  const doc = find(library, id);
  if (!doc) return { ok: false, error: "That CV is no longer in your library." };
  const now = new Date().toISOString();
  const copy: CvDocument = {
    ...doc,
    id: newDocId(),
    name: `${doc.name} (copy)`.slice(0, 80),
    archived: false,
    createdAt: now,
    updatedAt: now,
    sourceId: doc.id,
  };
  const index = library.documents.findIndex((d) => d.id === id);
  const documents = [...library.documents];
  documents.splice(index + 1, 0, copy);
  await save(user, { ...library, documents });
  return { ok: true, id: copy.id };
}

export async function archiveCvAction(id: string): Promise<CvActionResult> {
  const { user, library } = await load();
  const doc = find(library, id);
  if (!doc) return { ok: false, error: "That CV is no longer in your library." };
  if (library.mainId === id) {
    return {
      ok: false,
      error: "This is the CV new job checks read. Make another CV your main one first.",
    };
  }
  await save(user, replace(library, { ...doc, archived: true }));
  return { ok: true, id };
}

export async function restoreCvAction(id: string): Promise<CvActionResult> {
  const { user, library } = await load();
  const doc = find(library, id);
  if (!doc) return { ok: false, error: "That CV is no longer in your library." };
  await save(user, replace(library, { ...doc, archived: false }));
  return { ok: true, id };
}

/**
 * Delete a CV for good: its text, its parse, its name. Only an archived one,
 * so the CV new job checks read can never go in one click. Versions tailored
 * from it stay, and simply stop naming it as their source. Analyses already
 * run keep the lines they quoted, as the privacy policy says.
 */
export async function deleteCvAction(id: string): Promise<CvActionResult> {
  const { user, library } = await load();
  const doc = find(library, id);
  if (!doc) return { ok: false, error: "That CV is no longer in your library." };
  if (library.mainId === id || !doc.archived) {
    return { ok: false, error: "Archive this CV first; only an archived CV can be deleted." };
  }
  await save(user, withoutDocument(library, id));
  return { ok: true, id };
}

/** Make this the CV new job checks read. */
export async function makeMainCvAction(id: string): Promise<CvActionResult> {
  const { user, library } = await load();
  const doc = find(library, id);
  if (!doc) return { ok: false, error: "That CV is no longer in your library." };
  const restored = { ...doc, archived: false };
  await save(user, { ...replace(library, restored), mainId: id }, { cv: cvFromDocument(restored) });
  return { ok: true, id };
}

/** Save edited text. Editing the main CV changes what new checks read. */
export async function saveCvTextAction(id: string, text: string): Promise<CvActionResult> {
  const body = normalisePastedText(text).trim();
  if (body.length < 200) return { ok: false, error: "That is too short to be a whole CV." };
  if (body.length > MAX_TEXT) return { ok: false, error: "That is too long to be a CV." };
  const { user, library } = await load();
  const rate = await consume("cvEdit", user.id);
  if (!rate.ok) return { ok: false, error: `You have saved a lot of edits in a short time. ${retryMessage(rate.retryAfter)}` };
  const doc = find(library, id);
  if (!doc) return { ok: false, error: "That CV is no longer in your library." };
  const parsed = reparse(body, doc.fileName);
  if (!parsed) {
    return { ok: false, error: "We could not find any roles or skills in that text any more." };
  }
  const updated = withParsed(doc, body, parsed);
  const next = replace(library, updated);
  await save(user, next, library.mainId === id ? { cv: cvFromDocument(updated) } : {});
  return { ok: true, id };
}

/**
 * Save a version of a CV rewritten for one job.
 *
 * One tailored version per job and source CV: saving again updates it
 * rather than piling up copies of the same idea.
 */
export async function saveTailoredCvAction(input: {
  analysisId: string;
  sourceId: string;
  text: string;
}): Promise<CvActionResult> {
  const body = input.text.replace(/\r\n/g, "\n").trim();
  if (body.length < 200 || body.length > MAX_TEXT) {
    return { ok: false, error: "That text does not look like a whole CV." };
  }
  const { user, library } = await load();
  const rate = await consume("cvEdit", user.id);
  if (!rate.ok) return { ok: false, error: `You have saved a lot of edits in a short time. ${retryMessage(rate.retryAfter)}` };
  const analysis = await findAnalysis(input.analysisId, user.id);
  if (!analysis) return { ok: false, error: "That job check no longer exists." };
  const source = find(library, input.sourceId);
  if (!source) return { ok: false, error: "The CV this started from is no longer in your library." };
  const parsed = reparse(body, source.fileName);
  if (!parsed) return { ok: false, error: "We could not find any roles or skills in that text." };

  const heading = jobHeading(analysis.job.company, analysis.job.title);
  const existing = library.documents.find(
    (d) => d.kind === "tailored" && d.tailoredFor?.analysisId === analysis.id && d.sourceId === source.id,
  );
  const now = new Date().toISOString();
  if (existing) {
    await save(user, replace(library, { ...withParsed(existing, body, parsed), archived: false }));
    return { ok: true, id: existing.id };
  }
  const doc: CvDocument = {
    id: newDocId(),
    name: `${source.name} for ${heading.title}`.slice(0, 80),
    kind: "tailored",
    archived: false,
    fileName: source.fileName,
    createdAt: now,
    updatedAt: now,
    text: body,
    parsed,
    tailoredFor: { analysisId: analysis.id, company: heading.title, role: heading.subtitle },
    sourceId: source.id,
  };
  await save(user, { ...library, documents: [doc, ...library.documents] });
  return { ok: true, id: doc.id };
}
