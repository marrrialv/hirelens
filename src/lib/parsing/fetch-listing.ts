import "server-only";
import dns from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import type { Readable } from "node:stream";
import zlib from "node:zlib";

/**
 * Fetch a job listing by URL.
 *
 * This takes a URL from an authenticated user and fetches it server-side, so
 * it is an SSRF surface. Mitigations, in order:
 *
 *   - http/https only, on the ports websites use
 *   - every resolved address checked against private, loopback, link-local,
 *     reserved and translated ranges (IPv4 and IPv6)
 *   - the check happens inside the DNS lookup the connection itself uses, so
 *     the address that was checked is the address connected to
 *   - redirects followed manually so each hop is re-validated
 *   - hard caps on redirects, response size and time
 *
 * ## Why the check lives inside the lookup
 *
 * It used to resolve the name, check the answers, and then hand the URL to
 * `fetch`, which resolved the name again to connect. A domain whose DNS
 * answers "a public address" the first time and "169.254.169.254" the second
 * (DNS rebinding, with a zero TTL) passed the check and then reached the
 * private address. Now there is one resolution per hop: the connection asks
 * our lookup for an address, the lookup resolves, refuses if any answer is
 * private, and hands back only what it checked.
 *
 * Many job boards block automated requests outright. When that happens we say
 * so plainly and point the candidate at the paste box rather than silently
 * analysing an error page.
 */

const MAX_REDIRECTS = 3;
const MAX_BYTES = 2 * 1024 * 1024;
const TIMEOUT_MS = 12_000;
/** The ports websites are served on. Anything else is not a job board. */
const ALLOWED_PORTS = new Set(["", "80", "443", "8080", "8443"]);

export class ListingFetchError extends Error {
  constructor(
    message: string,
    readonly hint: string,
  ) {
    super(message);
    this.name = "ListingFetchError";
  }
}

/**
 * Addresses a server must never be made to reach on a user's behalf.
 *
 * Two lists, never one: `net.BlockList` checks an IPv4 address against IPv6
 * rules as "::ffff:a.b.c.d", so the IPv4-mapped rule below, in a shared list,
 * refuses every IPv4 address on the internet. IPv6 forms that can carry an
 * IPv4 address inside them (mapped, compatible, NAT64, 6to4, Teredo) are
 * refused whole; a real AAAA record never needs them.
 */
const BLOCKED_V4 = new net.BlockList();
const BLOCKED_V6 = new net.BlockList();
for (const [address, prefix] of [
  ["0.0.0.0", 8], // "this network"
  ["10.0.0.0", 8],
  ["100.64.0.0", 10], // carrier-grade NAT
  ["127.0.0.0", 8],
  ["169.254.0.0", 16], // link-local, cloud metadata
  ["172.16.0.0", 12],
  ["192.0.0.0", 24], // protocol assignments
  ["192.0.2.0", 24], // documentation
  ["192.88.99.0", 24], // 6to4 relay
  ["192.168.0.0", 16],
  ["198.18.0.0", 15], // benchmarking
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4], // multicast
  ["240.0.0.0", 4], // reserved, broadcast
] as const) {
  BLOCKED_V4.addSubnet(address, prefix, "ipv4");
}
for (const [address, prefix] of [
  ["::", 96], // unspecified, loopback, IPv4-compatible
  ["::ffff:0:0", 96], // IPv4-mapped
  ["64:ff9b::", 96], // NAT64
  ["64:ff9b:1::", 48],
  ["100::", 64], // discard
  ["2001::", 32], // Teredo
  ["2001:db8::", 32], // documentation
  ["2002::", 16], // 6to4
  ["fc00::", 7], // unique local
  ["fe80::", 10], // link-local
  ["fec0::", 10], // site-local
  ["ff00::", 8], // multicast
] as const) {
  BLOCKED_V6.addSubnet(address, prefix, "ipv6");
}

export function isBlockedAddress(address: string): boolean {
  const version = net.isIP(address);
  if (version === 4) return BLOCKED_V4.check(address, "ipv4");
  if (version === 6) return BLOCKED_V6.check(address, "ipv6");
  return true;
}

/** A URL hostname as an address: "[::1]" is written with brackets. */
function bareHost(hostname: string): string {
  return hostname.startsWith("[") && hostname.endsWith("]") ? hostname.slice(1, -1) : hostname;
}

export interface Resolved {
  address: string;
  family: number;
}

/**
 * How names are resolved and which addresses are refused. Replaced only by
 * tests, to stand a DNS server that changes its answer in front of a local
 * HTTP server.
 */
export interface FetchDeps {
  resolve: (hostname: string) => Promise<Resolved[]>;
  blocked: (address: string) => boolean;
  /** The URL's port, "" for the scheme's default. */
  allowedPort: (port: string) => boolean;
}

const SYSTEM: FetchDeps = {
  resolve: (hostname) => dns.lookup(hostname, { all: true, verbatim: true }),
  blocked: isBlockedAddress,
  allowedPort: (port) => ALLOWED_PORTS.has(port),
};

class BlockedAddress extends Error {
  readonly code = "EHIRELENS_BLOCKED";
}

/**
 * The lookup the connection uses. It resolves once, refuses if any answer is
 * private, and returns only the answers it checked — so the socket can only
 * open to an address that passed.
 */
function checkedLookup(deps: FetchDeps): net.LookupFunction {
  return (hostname, options, callback) => {
    deps.resolve(hostname).then(
      (records) => {
        if (!records.length) {
          callback(Object.assign(new Error(`No address for ${hostname}`), { code: "ENOTFOUND" }), "", 0);
          return;
        }
        if (records.some((record) => deps.blocked(record.address))) {
          callback(new BlockedAddress(`${hostname} resolves to a private address`), "", 0);
          return;
        }
        if (options.all) {
          (callback as unknown as (error: null, addresses: Resolved[]) => void)(null, records);
        } else {
          callback(null, records[0].address, records[0].family);
        }
      },
      (error: Error) => callback(Object.assign(error, { code: (error as { code?: string }).code ?? "ENOTFOUND" }), "", 0),
    );
  };
}

interface Hop {
  status: number;
  headers: http.IncomingHttpHeaders;
  body: Readable;
  /** The address the socket actually connected to. */
  remoteAddress: string | undefined;
  /** Drop the connection without reading the rest. */
  close: () => void;
}

/** One request, no redirects followed, connected only through `checkedLookup`. */
function requestOnce(url: URL, deps: FetchDeps, signal: AbortSignal): Promise<Hop> {
  return new Promise((resolve, reject) => {
    const client = url.protocol === "https:" ? https : http;
    const request = client.request(url, {
      method: "GET",
      agent: false,
      lookup: checkedLookup(deps),
      signal,
      headers: {
        // Identify honestly rather than impersonating a browser.
        "user-agent": "HireLens/1.0 (job listing reader)",
        accept: "text/html,application/xhtml+xml",
        "accept-encoding": "gzip, deflate, br",
      },
    });
    request.on("response", (response) => {
      const encoding = String(response.headers["content-encoding"] ?? "").toLowerCase();
      const body: Readable =
        encoding === "gzip"
          ? response.pipe(zlib.createGunzip())
          : encoding === "deflate"
            ? response.pipe(zlib.createInflate())
            : encoding === "br"
              ? response.pipe(zlib.createBrotliDecompress())
              : response;
      if (body !== response) response.on("error", (error) => body.destroy(error));
      resolve({
        status: response.statusCode ?? 0,
        headers: response.headers,
        body,
        remoteAddress: response.socket?.remoteAddress,
        close: () => {
          body.destroy();
          response.destroy();
        },
      });
    });
    request.on("error", reject);
    request.end();
  });
}

function assertFetchable(url: URL, deps: FetchDeps) {
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new ListingFetchError(
      "Only http and https URLs are supported.",
      "Paste the job description text instead.",
    );
  }
  if (!deps.allowedPort(url.port)) {
    throw new ListingFetchError(
      "That URL uses a port job sites don't use.",
      "Paste the job description text instead.",
    );
  }
  // An address written into the URL is never looked up, so it is checked here.
  const host = bareHost(url.hostname);
  if (net.isIP(host) && deps.blocked(host)) {
    throw new ListingFetchError(
      "That URL points to a private address.",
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
  return fetchListingWith(rawUrl, SYSTEM);
}

/** `fetchListing`, with the resolver and the address rule supplied. */
export async function fetchListingWith(
  rawUrl: string,
  deps: FetchDeps,
): Promise<{ text: string; url: string; remoteAddress?: string }> {
  let url: URL;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    throw new ListingFetchError(
      "That doesn't look like a valid URL.",
      "Include the full address, starting with https://",
    );
  }

  let current = url;
  let response: Hop | null = null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    for (let hop = 0; ; hop++) {
      // Re-validated on every hop rather than trusting the redirect chain.
      assertFetchable(current, deps);
      try {
        response = await requestOnce(current, deps, controller.signal);
      } catch (error) {
        if (error instanceof BlockedAddress || (error as { cause?: unknown })?.cause instanceof BlockedAddress) {
          throw new ListingFetchError(
            "That URL resolves to a private address.",
            "Paste the job description text instead.",
          );
        }
        if ((error as { code?: string })?.code === "ENOTFOUND") {
          throw new ListingFetchError(
            "We couldn't resolve that address.",
            "Check the URL, or paste the job description instead.",
          );
        }
        throw new ListingFetchError(
          "We couldn't reach that page.",
          "The site may be blocking automated requests. Paste the job description instead.",
        );
      }

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.location;
        response.close();
        if (!location) break;
        if (hop >= MAX_REDIRECTS) {
          throw new ListingFetchError(
            "That page redirected too many times.",
            "Open the job in your browser, then paste the description instead.",
          );
        }
        try {
          current = new URL(location, current);
        } catch {
          throw new ListingFetchError("That page redirected somewhere we can't follow.", "Paste the job description instead.");
        }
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

    if (response.status < 200 || response.status >= 300) {
      response.close();
      throw new ListingFetchError(
        response.status === 403 || response.status === 401
          ? "That job board blocked our request."
          : `The page returned an error (${response.status}).`,
        "Copy the job description and paste it instead — it works just as well.",
      );
    }

    const contentType = String(response.headers["content-type"] ?? "");
    if (!contentType.includes("html") && !contentType.includes("text")) {
      response.close();
      throw new ListingFetchError(
        "That URL isn't a web page we can read.",
        "Paste the job description text instead.",
      );
    }

    let raw: string;
    try {
      raw = await readCapped(response.body);
    } catch {
      throw new ListingFetchError(
        "We couldn't read that page.",
        "Paste the job description instead.",
      );
    } finally {
      response.close();
    }
    const text = htmlToText(raw);

    if (text.length < 400) {
      throw new ListingFetchError(
        "That page didn't contain a readable job description.",
        "Many boards render listings with JavaScript, which we can't execute. Paste the description instead.",
      );
    }

    return { text, url: current.toString(), remoteAddress: response.remoteAddress };
  } finally {
    clearTimeout(timer);
  }
}

async function readCapped(body: Readable): Promise<string> {
  const decoder = new TextDecoder();
  let total = 0;
  let out = "";
  for await (const chunk of body) {
    const bytes = chunk as Buffer;
    total += bytes.byteLength;
    out += decoder.decode(bytes, { stream: true });
    if (total >= MAX_BYTES) {
      body.destroy();
      break;
    }
  }
  return out + decoder.decode();
}
