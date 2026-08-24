import "server-only";
import dns from "node:dns/promises";
import net from "node:net";

/**
 * Fetch a job listing by URL.
 *
 * This takes a URL from an authenticated user and fetches it server-side, so
 * it is an SSRF surface. Mitigations, in order:
 *
 *   - http/https only
 *   - every resolved address checked against private/loopback/link-local ranges
 *   - redirects followed manually so each hop is re-validated
 *   - hard caps on redirects, response size and time
 *
 * Many job boards block automated requests outright. When that happens we say
 * so plainly and point the candidate at the paste box rather than silently
 * analysing an error page.
 */

const MAX_REDIRECTS = 3;
const MAX_BYTES = 2 * 1024 * 1024;
const TIMEOUT_MS = 12_000;

export class ListingFetchError extends Error {
  constructor(
    message: string,
    readonly hint: string,
  ) {
    super(message);
    this.name = "ListingFetchError";
  }
}

function isBlockedAddress(address: string): boolean {
  const version = net.isIP(address);
  if (version === 4) {
    const [a, b] = address.split(".").map(Number);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true; // link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // carrier-grade NAT
    return false;
  }
  if (version === 6) {
    const normalised = address.toLowerCase();
    return (
      normalised === "::1" ||
      normalised === "::" ||
      normalised.startsWith("fc") ||
      normalised.startsWith("fd") ||
      normalised.startsWith("fe80") ||
      normalised.startsWith("::ffff:")
    );
  }
  return true;
}

async function assertPublicHost(hostname: string): Promise<void> {
  if (net.isIP(hostname) && isBlockedAddress(hostname)) {
    throw new ListingFetchError(
      "That URL points to a private address.",
      "Paste the job description text instead.",
    );
  }

  let records: { address: string }[];
  try {
    records = await dns.lookup(hostname, { all: true });
  } catch {
    throw new ListingFetchError(
      "We couldn't resolve that address.",
      "Check the URL, or paste the job description instead.",
    );
  }

  if (!records.length || records.some((record) => isBlockedAddress(record.address))) {
    throw new ListingFetchError(
      "That URL resolves to a private address.",
      "Paste the job description text instead.",
    );
  }
}

/** Strip markup, scripts and boilerplate down to readable text. */
export function htmlToText(html: string): string {
  const withoutBlocks = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");

  const withBreaks = withoutBlocks
    // Preserve the list and paragraph structure the requirement parser needs.
    .replace(/<\/(p|div|section|h[1-6]|tr|article)>/gi, "\n\n")
    .replace(/<li[^>]*>/gi, "\n• ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ");

  return decodeEntities(withBreaks)
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+/g, " ")
    .split("\n")
    .map((line) => line.trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function decodeEntities(value: string): string {
  const named: Record<string, string> = {
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    nbsp: " ",
    mdash: "—",
    ndash: "–",
    rsquo: "’",
    lsquo: "‘",
    ldquo: "“",
    rdquo: "”",
    hellip: "…",
  };
  return value
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) =>
      String.fromCodePoint(parseInt(code, 16)),
    )
    .replace(/&([a-z]+);/gi, (match, name: string) => named[name.toLowerCase()] ?? match);
}

export async function fetchListing(rawUrl: string): Promise<{ text: string; url: string }> {
  let url: URL;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    throw new ListingFetchError(
      "That doesn't look like a valid URL.",
      "Include the full address, starting with https://",
    );
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new ListingFetchError(
      "Only http and https URLs are supported.",
      "Paste the job description text instead.",
    );
  }

  let current = url;
  let response: Response | null = null;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await assertPublicHost(current.hostname);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
      response = await fetch(current, {
        redirect: "manual",
        signal: controller.signal,
        headers: {
          // Identify honestly rather than impersonating a browser.
          "user-agent": "HireLens/1.0 (job listing reader)",
          accept: "text/html,application/xhtml+xml",
        },
      });
    } catch {
      throw new ListingFetchError(
        "We couldn't reach that page.",
        "The site may be blocking automated requests. Paste the job description instead.",
      );
    } finally {
      clearTimeout(timer);
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) break;
      // Re-validate the next hop rather than trusting the redirect chain.
      current = new URL(location, current);
      continue;
    }
    break;
  }

  if (!response) {
    throw new ListingFetchError(
      "We couldn't reach that page.",
      "Paste the job description instead.",
    );
  }

  if (!response.ok) {
    throw new ListingFetchError(
      response.status === 403 || response.status === 401
        ? "That job board blocked our request."
        : `The page returned an error (${response.status}).`,
      "Copy the job description and paste it instead — it works just as well.",
    );
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("html") && !contentType.includes("text")) {
    throw new ListingFetchError(
      "That URL isn't a web page we can read.",
      "Paste the job description text instead.",
    );
  }

  const raw = await readCapped(response);
  const text = htmlToText(raw);

  if (text.length < 400) {
    throw new ListingFetchError(
      "That page didn't contain a readable job description.",
      "Many boards render listings with JavaScript, which we can't execute. Paste the description instead.",
    );
  }

  return { text, url: current.toString() };
}

async function readCapped(response: Response): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) return response.text();

  const decoder = new TextDecoder();
  let total = 0;
  let out = "";

  while (total < MAX_BYTES) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    out += decoder.decode(value, { stream: true });
  }
  await reader.cancel().catch(() => undefined);
  return out;
}
