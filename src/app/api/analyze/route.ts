import { NextResponse } from "next/server";
import { currentUser, newId } from "@/lib/auth/session";
import {
  countAnalysesThisMonth,
  insertAnalysis,
  insertApplication,
} from "@/lib/db/store";
import { runAnalysis } from "@/lib/analysis/run";
import type { AnalysisStreamMessage } from "@/lib/analysis/stages";
import { ListingFetchError, fetchListing } from "@/lib/parsing/fetch-listing";
import { parseJob } from "@/lib/parsing/job-parser";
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

  /*
   * Long enough is not the same as a job listing.
   *
   * The length check passed 400 characters of repeated letters, which parsed to
   * zero requirements and was then *scored*: "Role at Unknown company,
   * 53/100, Possible stretch". Every number on that page was derived from
   * nothing, and the page gives no sign of it.
   *
   * The CV route has refused the equivalent input since it was written — "a CV
   * with no detectable roles or skills would produce a meaningless score" — and
   * the listing side needed the same guard. Parsing here costs one extra pass
   * of a pure function, and buys a real status code instead of a failure
   * discovered halfway down a stream.
   */
  if (parseJob(jobText, sourceUrl).requirements.length === 0) {
    return fail(
      "We couldn't find any requirements in that text.",
      sourceUrl
        ? "The page may not be a job listing, or it may render its content with JavaScript we can't execute. Copy the description and paste it instead."
        : "Check you pasted the job listing, and include the section that lists what they're asking for — that's what the score is built from.",
      422,
    );
  }

  /*
   * From here the response streams, one JSON object per line.
   *
   * Everything above this point is validation, and it still answers with a
   * status code — a 402 has to stay a 402. Once the pipeline starts, headers
   * are already sent, so failures after this line travel as an `error` message
   * inside the stream instead. The client renders them the same way, with the
   * checklist frozen at the step that failed, which tells the candidate more
   * than a bare 500 ever did.
   */
  const cv = user.cv.parsed;
  const userId = user.id;
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (message: AnalysisStreamMessage) => {
        controller.enqueue(encoder.encode(`${JSON.stringify(message)}\n`));
      };

      try {
        const analysis = await runAnalysis({
          id: newId("anl"),
          userId,
          cv,
          jobText,
          sourceUrl,
          onStage: (event) => send({ type: "stage", ...event }),
        });

        await insertAnalysis(analysis);

        // Every analysis becomes a tracked application at "saved" — the tracker
        // is the spine of the product, not an opt-in extra.
        const now = new Date().toISOString();
        const application: Application = {
          id: newId("app"),
          userId,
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
          timeline: [
            { at: now, label: "Analysed", detail: `Scored ${analysis.score}/100` },
          ],
          sourceUrl,
        };
        await insertApplication(application);

        send({
          type: "done",
          analysisId: analysis.id,
          applicationId: application.id,
          score: analysis.score,
          company: analysis.job.company,
          role: analysis.job.title,
        });
      } catch (error) {
        console.error("[analyze] pipeline failed", error);
        send({
          type: "error",
          error: "The analysis failed partway through.",
          hint: "Nothing was saved and your CV is unchanged. Try again — if it keeps failing on this listing, it is worth reporting.",
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "application/x-ndjson; charset=utf-8",
      "cache-control": "no-store, no-transform",
      // Proxies that buffer would defeat the point: the stages are only
      // meaningful if they arrive as they happen.
      "x-accel-buffering": "no",
    },
  });
}
