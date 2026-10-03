import "server-only";

/**
 * The browser extension's boundary with the server.
 *
 * Three things live here because all three are places where getting it slightly
 * wrong turns the capture endpoint into somebody else's: which extensions may
 * talk to us, where consent is allowed to redirect, and how a bearer token is
 * read off a request.
 *
 * ## Why an allowlist at all
 *
 * The capture endpoint is authenticated by a bearer token, so an attacker
 * without a token gets nothing regardless of origin. The allowlist is the
 * second layer: it means a hostile page cannot even attempt the request from a
 * browser that holds a valid token, because the preflight fails before the
 * token is ever sent.
 *
 * Set `EXTENSION_IDS` to the published extension's id. Several are accepted so
 * a development build and the store build can coexist — during development
 * Chrome assigns an unpacked extension a stable id derived from its directory,
 * which is what you put here.
 */

/** Chrome extension ids are 32 characters, a–p. */
const ID_PATTERN = /^[a-p]{32}$/;

function configuredIds(): string[] {
  return (process.env.EXTENSION_IDS ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter((id) => ID_PATTERN.test(id));
}

/** `chrome-extension://<id>` for every configured id. */
export function allowedOrigins(): string[] {
  return configuredIds().map((id) => `chrome-extension://${id}`);
}

export function originAllowed(origin: string | null): boolean {
  if (!origin) return false;
  return allowedOrigins().includes(origin);
}

/**
 * CORS headers for an allowed origin.
 *
 * The origin is echoed rather than `*`, and `Vary: Origin` is set so a shared
 * cache cannot serve one extension's allowed response to another. No
 * `Allow-Credentials`: this endpoint authenticates with a bearer token and must
 * never be reachable using the user's ambient session cookie, which would make
 * it forgeable from any page.
 */
export function corsHeaders(origin: string): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

/**
 * Whether a consent redirect may be followed.
 *
 * `chrome.identity.launchWebAuthFlow` always redirects to
 * `https://<extension-id>.chromiumapp.org/`, which the browser intercepts. That
 * is the only shape accepted, and only for a configured id — an open redirect
 * here would hand the one-time code to whoever asked for it.
 */
export function redirectAllowed(redirectUri: string): boolean {
  let url: URL;
  try {
    url = new URL(redirectUri);
  } catch {
    return false;
  }
  if (url.protocol !== "https:") return false;

  const match = /^([a-p]{32})\.chromiumapp\.org$/.exec(url.hostname);
  if (!match) return false;
  return configuredIds().includes(match[1]);
}

/** The bearer token on a request, or an empty string. */
export function bearerToken(request: Request): string {
  const header = request.headers.get("authorization") ?? "";
  return header.startsWith("Bearer ") ? header.slice(7).trim() : "";
}

/**
 * A readable name for the browser that connected.
 *
 * Shown in Settings so someone can tell two devices apart before revoking one.
 * Derived from the user agent rather than asked for, because a prompt nobody
 * fills in produces a list of identical rows called "Browser".
 */
export function deviceLabel(userAgent: string | null): string {
  if (!userAgent) return "Browser";

  const browser = /Edg\//.test(userAgent)
    ? "Edge"
    : /OPR\//.test(userAgent)
      ? "Opera"
      : /Chrome\//.test(userAgent)
        ? "Chrome"
        : "Browser";

  const platform = /Windows/.test(userAgent)
    ? "Windows"
    : /Macintosh|Mac OS/.test(userAgent)
      ? "macOS"
      : /CrOS/.test(userAgent)
        ? "ChromeOS"
        : /Linux/.test(userAgent)
          ? "Linux"
          : null;

  return platform ? `${browser} on ${platform}` : browser;
}
