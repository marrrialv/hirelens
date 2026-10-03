import "server-only";
import {
  captureLead,
  dueSearches,
  enqueueJob,
  findSearch,
  nextRunFor,
  updateSearch,
} from "@/lib/db/store";
import { registerHandler } from "@/lib/jobs/runner";
import { SourceError, candidateTokens, readBoard } from "@/lib/discovery/sources";
import { DISCOVERY_SOURCES, type DiscoverySource, type JobSearch } from "@/lib/types";
import type { Posting } from "@/lib/discovery/sources";

/**
 * Polling watched companies.
 *
 * ## A sweep that queues, and a job per company
 *
 * `sweepDiscovery` runs straight off the cron, finds which searches are due,
 * and enqueues one `discovery.poll` per company. The poll does the network
 * work.
 *
 * One job that polled every board would be simpler and wrong: a single unit of
 * work fails as a unit, so one company timing out costs the other nineteen
 * their run, and the retry re-reads all twenty. Split, a failure is one
 * company's problem and backs off on its own schedule.
 *
 * ## What a poll is allowed to do
 *
 * Read one board, keep the postings whose titles match what the person is
 * looking for, and write at most `MAX_PER_RUN` leads. It never analyses
 * anything — an analysis costs a model call and, on the free plan, a month's
 * allowance, and spending that on a job nobody has looked at would be taking a
 * decision that belongs to the user.
 */

/** Boards resolved per sweep. Deliberately small — this is somebody else's API. */
const SWEEP_LIMIT = 20;

/**
 * Leads written by one poll.
 *
 * A company with four hundred open roles would otherwise bury the inbox on the
 * first run and make the feature feel like spam. The cap is on what is *kept*,
 * after the title filter, and the run reports when it hit the ceiling.
 */
const MAX_PER_RUN = 15;

/** Below this there is nothing to analyse, so importing it would mislead. */
const MIN_TEXT = 240;

/* ------------------------------------------------------------ matching --- */

/**
 * Does this posting look like the job the person is watching for?
 *
 * Substring matching on the title, which is coarse and predictable. It is
 * coarse on purpose: a smarter filter that silently dropped the one role
 * someone wanted would be far worse than a few extra rows they can dismiss in
 * one click, and this runs unattended where a wrong call goes unseen.
 *
 * No keywords means no filter — a deliberate choice for the person who wants
 * everything a small company posts.
 */
export function titleMatches(title: string, keywords: string[]): boolean {
  if (!keywords.length) return true;
  const haystack = title.toLowerCase();
  return keywords.some((word) => haystack.includes(word));
}

/* ---------------------------------------------------------- resolution --- */

export interface Resolution {
  source: DiscoverySource;
  boardToken: string;
  postings: Posting[];
}

/**
 * Find which ATS a company's board is on, by asking.
 *
 * Every candidate slug is tried against every platform until one answers with a
 * board. That is a handful of requests once per company, and then never again —
 * the answer is stored on the search.
 *
 * Ordered by how many boards each platform hosts, so the common case resolves
 * in one request rather than three.
 */
export async function resolveBoard(company: string): Promise<Resolution | null> {
  const tokens = candidateTokens(company);

  for (const source of DISCOVERY_SOURCES) {
    for (const token of tokens) {
      try {
        const postings = await readBoard(source, token);
        /*
         * An empty board is not a match. Every ATS answers 200 with an empty
         * list for slugs that exist but belong to someone else, so accepting
         * zero postings would happily bind a company to a stranger's board and
         * then report "no jobs found" forever.
         */
        if (postings.length > 0) return { source, boardToken: token, postings };
      } catch (error) {
        /* A 404 means "not here" — keep looking. Anything else is a real
           problem with that platform, so stop asking it. */
        if (error instanceof SourceError && error.notFound) continue;
        break;
      }
    }
  }

  return null;
}

/* --------------------------------------------------------------- polling --- */

export interface PollOutcome {
  found: number;
  added: number;
  error: string | null;
}

export async function pollSearch(search: JobSearch): Promise<PollOutcome> {
  let source = search.query.source;
  let token = search.query.boardToken;
  let postings: Posting[] | null = null;

  if (!source || !token) {
    const resolved = await resolveBoard(search.query.company);
    if (!resolved) {
      return {
        found: 0,
        added: 0,
        error:
          "We couldn't find a public job board for this company on Greenhouse, Lever or Ashby.",
      };
    }
    ({ source, boardToken: token, postings } = resolved);
  }

  if (!postings) {
    try {
      postings = await readBoard(source, token);
    } catch (error) {
      return {
        found: 0,
        added: 0,
        error: error instanceof SourceError ? error.message : "The board could not be read.",
      };
    }
  }

  const relevant = postings.filter(
    (posting) =>
      posting.text.length >= MIN_TEXT &&
      titleMatches(posting.title, search.query.titleKeywords),
  );

  let added = 0;
  for (const posting of relevant.slice(0, MAX_PER_RUN)) {
    const { duplicate } = await captureLead({
      userId: search.userId,
      origin: "discovery",
      source,
      externalId: `${token}:${posting.externalId}`,
      url: posting.url,
      company: search.query.company,
      role: posting.title,
      location: posting.location,
      postedAt: posting.postedAt,
      text: posting.text,
      title: posting.title,
    });
    if (!duplicate) added += 1;
  }

  /* Remember where the board was, so the next run is one request. */
  await updateSearch(search.id, search.userId, {
    query: { ...search.query, source, boardToken: token, resolvedAt: new Date().toISOString() },
  });

  return { found: relevant.length, added, error: null };
}

/* --------------------------------------------------------------- handlers --- */

registerHandler("discovery.poll", async (job) => {
  const searchId = String(job.payload.searchId ?? "");
  const userId = job.userId;
  if (!searchId || !userId) return;

  const search = await findSearch(searchId, userId);
  /* Deleted between being enqueued and being run. Nothing to do, and not an
     error — the queue should not retry work that no longer exists. */
  if (!search) return;

  const outcome = await pollSearch(search);

  await updateSearch(
    search.id,
    search.userId,
    {
      lastRunAt: new Date().toISOString(),
      lastResult: { at: new Date().toISOString(), ...outcome },
    },
    nextRunFor(search.cadence),
  );
});

/**
 * Find the searches that are due and queue a poll for each.
 *
 * Called straight from the cron route rather than being queued itself. It is
 * two database round trips and finds nothing most of the time — wrapping that
 * in a job would add a retry path for something the next cron run repeats
 * anyway, and a queue whose first entry is always "check the queue" is a
 * indirection with no reader.
 *
 * Returns how many polls it queued, so the cron response says something true
 * about what happened.
 */
export async function sweepDiscovery(): Promise<number> {
  const due = await dueSearches(SWEEP_LIMIT);

  for (const search of due) {
    /*
     * The schedule advances here, before the poll has run.
     *
     * If it advanced inside the poll, a search whose job kept failing would
     * stay due forever and be re-enqueued on every sweep — a slow board would
     * turn into a request loop against it. Moving the clock first means each
     * search gets one attempt per interval whatever happens to that attempt.
     */
    await updateSearch(search.id, search.userId, {}, nextRunFor(search.cadence));
    await enqueueJob("discovery.poll", search.userId, { searchId: search.id });
  }

  return due.length;
}
