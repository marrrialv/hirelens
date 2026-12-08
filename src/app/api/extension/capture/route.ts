import { NextResponse } from "next/server";
import { captureLead, userForDeviceToken } from "@/lib/db/store";
import {
  bearerToken,
  corsHeaders,
  originAllowed,
} from "@/lib/integrations/extension";
import { consume, retryMessage } from "@/lib/auth/rate-limit";
import { parseJob } from "@/lib/parsing/job-parser";

/**
 * Receive a job page the user is looking at.
 *
 * ## Why this endpoint exists at all
 *
 * `fetch-listing.ts` says it plainly: many job boards block automated requests.
 * That is not a bug to engineer around — those boards have decided they do not
 * want servers reading them, and the correct response is to stop asking. This
 * route is the alternative. The person is already on the page, already signed
 * in, already reading it; the extension sends what is on their screen when they
 * press a button. It is the same act as selecting the text and pasting it,
 * which the product has always supported.
 *
 * That framing is a constraint, not a description. Everything here is built so
 * the endpoint cannot become a crawler: it takes one page per request, only
 * with a token the user minted deliberately, and it has no notion of a URL to
 * go and fetch.
 *
 * ## What is stored
 *
 * The visible text and the URL. Not the HTML — it is ten times the size, it
 * carries tracking parameters and inline scripts, and nothing downstream reads
 * it. Storing less is the whole privacy argument.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Well past any real listing; anything larger is not a job description. */
const MAX_TEXT = 400_000;
/** What is kept. A long listing is ~15k characters. */
const STORED_TEXT = 120_000;
/** Below this there is nothing to analyse and the capture would mislead. */
const MIN_TEXT = 200;

function cors(request: Request): Record<string, string> {
  const origin = request.headers.get("origin");
  return origin && originAllowed(origin) ? corsHeaders(origin) : {};
}

export async function OPTIONS(request: Request) {
  const headers = cors(request);
  if (!Object.keys(headers).length) return new NextResponse(null, { status: 403 });
  return new NextResponse(null, { status: 204, headers });
}

interface CaptureBody {
  url?: unknown;
  title?: unknown;
  text?: unknown;
}

/**
 * A stable identity for a captured page.
 *
 * Query strings on job boards carry tracking that changes per visit — the same
 * posting reached from an email and from a search would otherwise be two leads.
 * Only the origin and path are kept, which is what makes "capture it twice"
 * idempotent.
 */
function normaliseUrl(raw: string): { url: string; host: string } | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    return {
      url: `${parsed.origin}${parsed.pathname.replace(/\/+$/, "")}`,
      host: parsed.hostname.replace(/^www\./, ""),
    };
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (!originAllowed(origin)) {
    return NextResponse.json(
      { error: "This extension is not recognised." },
      { status: 403 },
    );
  }
  const headers = corsHeaders(origin!);

  const session = await userForDeviceToken(bearerToken(request));
  if (!session) {
    return NextResponse.json(
      {
        error: "This browser is not connected to a HireLens account.",
        hint: "Open the extension and connect again.",
      },
      { status: 401, headers },
    );
  }
  const { user } = session;

  const rate = await consume("extensionCapture", user.id);
  if (!rate.ok) {
    return NextResponse.json(
      { error: "Too many captures.", hint: retryMessage(rate.retryAfter) },
      { status: 429, headers },
    );
  }

  let body: CaptureBody;
  try {
    body = (await request.json()) as CaptureBody;
  } catch {
    return NextResponse.json({ error: "Expected a JSON body." }, { status: 400, headers });
  }

  const rawText = typeof body.text === "string" ? body.text : "";
  const rawUrl = typeof body.url === "string" ? body.url : "";
  const pageTitle = typeof body.title === "string" ? body.title.slice(0, 300) : "";

  if (rawText.length > MAX_TEXT) {
    return NextResponse.json(
      {
        error: "That page is too large to read.",
        hint: "Select just the job description and use the paste box instead.",
      },
      { status: 413, headers },
    );
  }

  const text = rawText.replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (text.length < MIN_TEXT) {
    return NextResponse.json(
      {
        error: "There isn't enough text on this page to analyse.",
        hint: "Open the full job description and try again.",
      },
      { status: 422, headers },
    );
  }

  const location = normaliseUrl(rawUrl);

  /*
   * The same parser the paste box and the URL fetcher use.
   *
   * Reusing it is the point: a job captured by the extension has to be the same
   * kind of object as one pasted in, or the two paths drift and the analysis
   * quietly means something different depending on how the job arrived.
   */
  const parsed = parseJob(text.slice(0, STORED_TEXT), location?.url ?? null);

  const { lead, duplicate } = await captureLead({
    userId: user.id,
    origin: "extension",
    source: location?.host ?? null,
    externalId: location?.url ?? null,
    url: location?.url ?? null,
    company: parsed.company || null,
    role: parsed.title || pageTitle || null,
    location: parsed.location,
    postedAt: null,
    text: text.slice(0, STORED_TEXT),
    title: pageTitle || undefined,
  });

  return NextResponse.json(
    {
      ok: true,
      duplicate,
      lead: {
        id: lead.id,
        company: lead.company,
        role: lead.role,
        status: lead.status,
      },
      /* Where the extension should send the user next. */
      href: `/inbox?lead=${encodeURIComponent(lead.id)}`,
    },
    { status: duplicate ? 200 : 201, headers },
  );
}
