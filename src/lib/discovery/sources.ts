import "server-only";
import { htmlToText } from "@/lib/parsing/fetch-listing";
import type { DiscoverySource } from "@/lib/types";

/**
 * Reading a company's job board from its applicant tracking system.
 *
 * ## Why these three, and not the six that were promised
 *
 * The plan named six platforms with public job-board endpoints. Three are here.
 *
 * Greenhouse, Lever and Ashby were confirmed against live boards — the request
 * was made, the response was read, and the field names below are the ones those
 * responses actually use. Workable, Recruitee and Personio are documented as
 * having public endpoints, but no live board could be reached to confirm the
 * shape: two returned 404 for every slug tried and one returned 429.
 *
 * Writing the other three adapters from documentation would have produced code
 * that looks finished and fails silently on real data — a normaliser reading
 * `job.description` from a payload that calls it something else returns empty
 * strings, not errors. Three verified sources are worth more than six hopeful
 * ones. See `docs/job-discovery.md` for what it would take to add the rest.
 *
 * ## These endpoints are meant to be read
 *
 * Every URL here is the platform's own public job-board API, unauthenticated by
 * design, existing so that job boards can list a customer's roles. This is not
 * scraping a careers page — it is the documented interface for exactly this.
 * Requests are still made politely: one board at a time, a real user agent, a
 * timeout, and a cap on how much is read.
 */

export interface Posting {
  /** The ATS's own id — half of the key that stops a job arriving twice. */
  externalId: string;
  title: string;
  location: string | null;
  url: string;
  postedAt: string | null;
  /** Plain text. Everything downstream reads this, so it is never HTML. */
  text: string;
}

const TIMEOUT_MS = 15_000;
/** A board with more than this is paginated or wrong; stop reading either way. */
const MAX_POSTINGS = 400;
const USER_AGENT = "HireLens/1.0 (+https://hirelens.app)";

export class SourceError extends Error {
  constructor(
    message: string,
    /** True when the board simply is not on this platform. */
    readonly notFound: boolean,
  ) {
    super(message);
    this.name = "SourceError";
  }
}

async function getJson(url: string): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { "user-agent": USER_AGENT, accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      redirect: "follow",
    });
  } catch (error) {
    throw new SourceError(
      error instanceof Error && error.name === "TimeoutError"
        ? "The board took too long to answer."
        : "The board could not be reached.",
      false,
    );
  }

  if (response.status === 404) {
    throw new SourceError("No board there.", true);
  }
  if (response.status === 429) {
    throw new SourceError("The board asked us to slow down.", false);
  }
  if (!response.ok) {
    throw new SourceError(`The board answered ${response.status}.`, false);
  }

  try {
    return await response.json();
  } catch {
    throw new SourceError("The board did not answer with JSON.", true);
  }
}

/**
 * Greenhouse encodes its HTML twice.
 *
 * `content` comes back as `&lt;div&gt;&lt;p&gt;…`, so a single pass through
 * `htmlToText` strips no tags — there are none yet — and merely decodes the
 * entities into real markup, which then ships to the analyser as a wall of
 * `<div>`s. Running it twice decodes, then strips.
 *
 * Safe on boards that return ordinary HTML too: the first pass strips those
 * tags and the second finds nothing left to do.
 */
function decodeTwice(html: string): string {
  return htmlToText(htmlToText(html));
}

function str(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/* ------------------------------------------------------------ Greenhouse --- */

interface GreenhouseJob {
  id?: number | string;
  title?: string;
  absolute_url?: string;
  updated_at?: string;
  first_published?: string;
  location?: { name?: string };
  content?: string;
}

async function greenhouse(token: string): Promise<Posting[]> {
  const payload = (await getJson(
    `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(token)}/jobs?content=true`,
  )) as { jobs?: GreenhouseJob[] };

  if (!Array.isArray(payload.jobs)) throw new SourceError("Unexpected shape.", true);

  return payload.jobs.slice(0, MAX_POSTINGS).flatMap((job) => {
    const url = str(job.absolute_url);
    const title = str(job.title);
    if (!url || !title || job.id === undefined) return [];
    return [
      {
        externalId: String(job.id),
        title,
        location: str(job.location?.name),
        url,
        postedAt: str(job.first_published) ?? str(job.updated_at),
        text: job.content ? decodeTwice(job.content) : "",
      },
    ];
  });
}

/* ----------------------------------------------------------------- Lever --- */

interface LeverPost {
  id?: string;
  text?: string;
  hostedUrl?: string;
  createdAt?: number;
  descriptionPlain?: string;
  additionalPlain?: string;
  categories?: { location?: string; allLocations?: string[] };
  lists?: { text?: string; content?: string }[];
}

async function lever(token: string): Promise<Posting[]> {
  const payload = (await getJson(
    `https://api.lever.co/v0/postings/${encodeURIComponent(token)}?mode=json`,
  )) as LeverPost[];

  if (!Array.isArray(payload)) throw new SourceError("Unexpected shape.", true);

  return payload.slice(0, MAX_POSTINGS).flatMap((post) => {
    const url = str(post.hostedUrl);
    const title = str(post.text);
    if (!url || !title || !post.id) return [];

    /*
     * A Lever posting is in three pieces and `descriptionPlain` is only the
     * first. The requirements and responsibilities live in `lists`, which is
     * exactly the part the analyser scores against — importing the description
     * alone would produce a listing with no requirements and a meaningless
     * score.
     */
    const sections = [post.descriptionPlain ?? ""];
    for (const list of post.lists ?? []) {
      if (list.text) sections.push(`\n${list.text}`);
      if (list.content) sections.push(htmlToText(list.content));
    }
    if (post.additionalPlain) sections.push(`\n${post.additionalPlain}`);

    return [
      {
        externalId: post.id,
        title,
        location: str(post.categories?.location) ?? post.categories?.allLocations?.[0] ?? null,
        url,
        postedAt: post.createdAt ? new Date(post.createdAt).toISOString() : null,
        text: sections.join("\n").replace(/\n{3,}/g, "\n\n").trim(),
      },
    ];
  });
}

/* ----------------------------------------------------------------- Ashby --- */

interface AshbyJob {
  id?: string;
  title?: string;
  location?: string;
  jobUrl?: string;
  publishedAt?: string;
  isListed?: boolean;
  descriptionPlain?: string;
  descriptionHtml?: string;
}

async function ashby(token: string): Promise<Posting[]> {
  const payload = (await getJson(
    `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(token)}`,
  )) as { jobs?: AshbyJob[] };

  if (!Array.isArray(payload.jobs)) throw new SourceError("Unexpected shape.", true);

  return payload.jobs.slice(0, MAX_POSTINGS).flatMap((job) => {
    const url = str(job.jobUrl);
    const title = str(job.title);
    /* Ashby returns unlisted drafts alongside live roles. */
    if (!url || !title || !job.id || job.isListed === false) return [];
    return [
      {
        externalId: job.id,
        title,
        location: str(job.location),
        url,
        postedAt: str(job.publishedAt),
        text:
          str(job.descriptionPlain) ??
          (job.descriptionHtml ? htmlToText(job.descriptionHtml) : ""),
      },
    ];
  });
}

/* ---------------------------------------------------------------- public --- */

const READERS: Record<DiscoverySource, (token: string) => Promise<Posting[]>> = {
  greenhouse,
  lever,
  ashby,
};

export async function readBoard(
  source: DiscoverySource,
  token: string,
): Promise<Posting[]> {
  return READERS[source](token);
}

/**
 * The slugs a company name might answer to on an ATS.
 *
 * Boards are almost always the company name lower-cased with the punctuation
 * removed. Both the spaced-out and squashed forms are tried because platforms
 * differ: Greenhouse tends to squash, Lever tends to hyphenate.
 */
export function candidateTokens(company: string): string[] {
  const base = company
    .toLowerCase()
    /*
     * "Group" is deliberately not on this list, and that is the point of
     * having a list rather than a heuristic.
     *
     * Inc, Ltd and LLC are legal wrappers nobody puts in a board slug. "Group"
     * is part of the actual name — Match Group publishes at `matchgroup`, and
     * stripping it left "match", which resolves to nothing. "Co" is out for
     * the same reason: it is a word as often as it is a suffix.
     */
    .replace(/\b(inc|ltd|limited|llc|gmbh|plc|corp|corporation)\b\.?/g, "")
    .trim();

  const hyphenated = base.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const squashed = base.replace(/[^a-z0-9]+/g, "");

  return [...new Set([squashed, hyphenated].filter((token) => token.length >= 2))];
}
