import { NextResponse } from "next/server";
import { currentUser, newId } from "@/lib/auth/session";
import {
  countAnalysesThisMonth,
  insertAnalysis,
  insertApplication,
  updateLead,
} from "@/lib/db/store";
import { runAnalysis } from "@/lib/analysis/run";
import type { AnalysisStreamMessage } from "@/lib/analysis/stages";
import { ListingFetchError, fetchListing } from "@/lib/parsing/fetch-listing";
import { parseJob } from "@/lib/parsing/job-parser";
import { normalisePastedText } from "@/lib/parsing/lines";
import { PLAN_LIMITS, planFor } from "@/lib/pricing";
import type { Application } from "@/lib/types";
import { consume, retryMessage } from "@/lib/auth/rate-limit";
import { reportError } from "@/lib/observability";
import { cvLibraryOf } from "@/lib/cv-library";
import { readCv } from "@/lib/parsing/read-cv";

export const runtime = "nodejs";
// Company research and model calls can take a while; give the route room.
export const maxDuration = 60;

/** Pasted listings above this are refused before parsing. */
const MAX_BODY_CHARS = 60_000;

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
  // Read as today's parser reads it, like Career DNA and the inbox scores.
  const cv = readCv(user.cv);
  const { roles, skills } = cv;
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
  const rate = await consume("analyze", user.id);
  if (!rate.ok) {
    return fail(
      "You're analysing faster than we can keep up with.",
      retryMessage(rate.retryAfter),
      429,
    );
  }

  const cap = PLAN_LIMITS[user.plan].analysesPerMonth;
  if (cap !== null) {
    const used = await countAnalysesThisMonth(user.id);
    if (used >= cap) {
      return fail(
        cap === 1
          ? "You've used your free analysis for this month."
          : `You've used all ${cap} ${planFor(user.plan).name} analyses for this month.`,
        user.plan === "free" ? "Plus gives you ten a month; Pro removes the cap." : "Pro removes the cap.",
        402,
      );
    }
  }

  /*
   * Bounded before it is parsed.
   *
   * A route handler has no body limit of its own, so a client could post
   * megabytes of "listing" and have it parsed, tokenised and matched against
   * the CV on our CPU. The longest real listing in the corpus is under ten
   * thousand characters; sixty thousand leaves room for the verbose ones and
   * refuses the rest with a status code instead of a timeout.
   */
  const rawBody = await request.text().catch(() => "");
  if (rawBody.length > MAX_BODY_CHARS) {
    return fail(
      "That listing is too long to analyse.",
      "Paste the job description itself — the requirements, responsibilities and about sections — rather than the whole page.",
      413,
    );
  }
  let body: { jobText?: unknown; jobUrl?: unknown; leadId?: unknown } | null = null;
  try {
    body = rawBody ? JSON.parse(rawBody) : null;
  } catch {
    body = null;
  }

  const jobUrl = typeof body?.jobUrl === "string" ? body.jobUrl.trim() : "";
  const pastedText = typeof body?.jobText === "string" ? body.jobText.trim() : "";
  /*
   * Which inbox item this came from, if any.
   *
   * Scoped to the caller when it is settled below, so a guessed id can only
   * ever close one of your own leads — never read or affect anyone else's.
   */
  const leadId = typeof body?.leadId === "string" ? body.leadId.trim() : "";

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

  /*
   * Cleaned once, here, so the text that is stored, shown and scored is the
   * same text: a phone pastes line breaks as U+2028 and can flatten a
   * listing into one paragraph (see normalisePastedText).
   */
  jobText = normalisePastedText(jobText).trim();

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
  const userId = user.id;
  /* Which library CV this check reads, so My CVs can count it against that CV. */
  const cvId = cvLibraryOf(user).mainId ?? undefined;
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

        if (cvId) analysis.cvId = cvId;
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

        /*
         * Settle the inbox item this came from.
         *
         * After the analysis and the application are safely stored, never
         * before: a lead marked done by an analysis that then failed would
         * disappear from the inbox with nothing to show for it, and the capture
         * would have to be made again.
         *
         * Failure here is swallowed on purpose. The user has their analysis;
         * an inbox row that still says "new" is a cosmetic problem, and turning
         * it into a stream error would report a successful run as a failure.
         */
        if (leadId) {
          await updateLead(leadId, userId, {
            status: "analysed",
            analysisId: analysis.id,
          }).catch(() => undefined);
        }

        send({
          type: "done",
          analysisId: analysis.id,
          applicationId: application.id,
          score: analysis.score,
          company: analysis.job.company,
          role: analysis.job.title,
        });
      } catch (error) {
        reportError("analysis", error, { route: "/api/analyze", userId, hasUrl: Boolean(sourceUrl) });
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
