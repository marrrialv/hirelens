/**
 * Where a sign-in may send someone, given a `next` they did not choose.
 *
 * A redirect target that arrives in a form field is attacker-controllable: a
 * link to `/signin?next=https://evil.example` would otherwise bounce a
 * freshly-authenticated user straight off the product and onto someone else's
 * page, carrying the trust of having just signed in. That is a phishing primitive,
 * so this is an allowlist by shape rather than a blocklist of bad strings:
 *
 *   - must begin with `/`, which rules out absolute URLs entirely;
 *   - must not begin with `//`, which browsers read as protocol-relative — so
 *     `//evil.example` leaves the site while looking like a path;
 *   - must not begin with `/\`, which several parsers normalise to the same
 *     thing;
 *   - must not be an auth route, or signing in would return to the sign-in page
 *     and look like a failure.
 *
 * Anything rejected is discarded silently and the normal destination is used.
 * There is no case where a bad `next` should become an error a person has to
 * read: they did not type it, and they cannot act on it.
 *
 * This lives outside `actions.ts` because that file is `"use server"`, where
 * every export must be an async server action — a synchronous helper exported
 * from it fails the build, and it cannot be unit tested from there either.
 */
export function safeNext(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const path = value.trim();
  if (!path.startsWith("/")) return null;
  if (path.startsWith("//") || path.startsWith("/\\")) return null;
  if (/^\/(signin|signup|forgot|reset)\b/.test(path)) return null;
  return path;
}
