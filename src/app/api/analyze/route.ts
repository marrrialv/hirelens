import { NextResponse } from "next/server";
import { currentUser, newId } from "@/lib/auth/session";
import {
  countAnalysesThisMonth,
  insertAnalysis,
  insertApplication,
} from "@/lib/db/store";
import { runAnalysis } from "@/lib/analysis/run";
import { ListingFetchError, fetchListing } from "@/lib/parsing/fetch-listing";
import { FREE_ANALYSES_PER_MONTH } from "@/lib/pricing";
import type { Application } from "@/lib/types";
import { consume, retryMessage } from "@/lib/auth/rate-limit";

export const runtime = "nodejs";
// Company research and model calls can take a while; give the route room.
export const maxDuration = 60;

function fail(error: string, hint: string | null = null, status = 400) {
  return NextResponse.json({ error, hint }, { status });
}

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return fail("You need to be signed in.", null, 401);
  if (!user.cv) {
    return fail(
      "You haven't added a CV yet.",
      "Upload one from your profile, then analyse a job.",
      409,
    );
  }

  /*
   * A stored CV is not the same as a usable one.
   *
   * The upload route rejects a document with no roles and no skills, but that
   * check only guards the moment of upload. A CV already in the store can be
   * empty for reasons upload never sees: a re-parse after a schema migration
   * that degraded, seed data, or a direct write. When that happened, this route
   * scored the listing against nothing and returned a confident 27/100 with a
   * percentile attached — a number with no evidence under it anywhere, and no
   * hint to the reader that it was built on an empty document.
   *
   * Refusing is the only honest answer. Every dimension in the engine reduces to
   * evidence drawn from roles and skills; with neither, there is no analysis to
   * degrade gracefully into.
   */
  const { roles, skills } = user.cv.parsed;
  if (!roles.length && !skills.length) {
    return fail(
      "We can't read anything from your saved CV.",
      "No roles or skills were found in it, so any score would be meaningless. Re-upload your CV from your profile — if it's a PDF, a text-based export works better than a scan.",
      409,
    );
  }

  /*
   * Metered per user, on top of the plan's monthly allowance.
   *
   * The free cap is a billing control: it says how much someone may have, not
   * how fast. A Pro account was unlimited, and each call reaches a paid API and
   * fetches an arbitrary external URL.
   */
  const rate = consume("analyze", user.id);
  if (!rate.ok) {
    return fail(
      "You're analysing faster than we can keep up with.",
      retryMessage(rate.retryAfter),
      429,
    );
  }

  if (user.plan === "free") {
    const used = await countAnalysesThisMonth(user.id);
    if (used >= FREE_ANALYSES_PER_MONTH) {
      return fail(
        "You've used your free analysis for this month.",
        "Pro gives you unlimited analyses.",
        402,
      );
    }
  }

  const body = (await request.json().catch(() => null)) as {
    jobText?: unknown;
    jobUrl?: unknown;
  } | null;

  const jobUrl = typeof body?.jobUrl === "string" ? body.jobUrl.trim() : "";
  const pastedText = typeof body?.jobText === "string" ? body.jobText.trim() : "";

  let jobText = pastedText;
  let sourceUrl: string | null = null;

  if (!jobText && jobUrl) {
    try {
      const fetched = await fetchListing(jobUrl);
      jobText = fetched.text;
      sourceUrl = fetched.url;
    } catch (error) {
      if (error instanceof ListingFetchError) {
        return fail(error.message, error.hint, 422);
      }
      return fail(
        "We couldn't read that listing.",
        "Paste the job description instead.",
        422,
      );
    }
  } else if (jobUrl) {
    sourceUrl = jobUrl;
  }

  if (jobText.length < 240) {
    return fail(
      "That job description is too short to analyse.",
      "Paste the full listing, including the requirements and responsibilities.",
    );
  }

  const analysis = await runAnalysis({
    id: newId("anl"),
    userId: user.id,
    cv: user.cv.parsed,
    jobText,
    sourceUrl,
  });

  await insertAnalysis(analysis);

  // Every analysis becomes a tracked application at "saved" — the tracker is
  // the spine of the product, not an opt-in extra.
  const now = new Date().toISOString();
  const application: Application = {
    id: newId("app"),
    userId: user.id,
    analysisId: analysis.id,
    company: analysis.job.company,
    role: analysis.job.title,
    location: analysis.job.location,
    score: analysis.score,
    stage: "saved",
    appliedAt: null,
    updatedAt: now,
    nextAction: analysis.improvements[0]?.title ?? null,
    notes: "",
    timeline: [{ at: now, label: "Analysed", detail: `Scored ${analysis.score}/100` }],
    sourceUrl,
  };
  await insertApplication(application);

  return NextResponse.json({
    analysisId: analysis.id,
    applicationId: application.id,
    score: analysis.score,
    company: analysis.job.company,
    role: analysis.job.title,
  });
}
