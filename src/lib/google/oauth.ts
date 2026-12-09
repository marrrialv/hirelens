import "server-only";
import { encryptionConfigured } from "@/lib/crypto/secrets";
import { siteOrigin } from "@/lib/site";

/**
 * Google's OAuth 2.0 authorization-code flow, by hand.
 *
 * ## Why not `google-auth-library`
 *
 * The plan said to add it, and on reading it that turned out to be the wrong
 * call. The library exists to manage service-account JWT signing, Application
 * Default Credentials, impersonation and metadata-server lookups — none of
 * which this uses. What is left is three HTTP POSTs against documented
 * endpoints, written below in about eighty lines.
 *
 * That matters in a codebase that hand-rolls its own sessions and talks to
 * Postgres without an ORM: a dependency that carries `gaxios`, `gtoken` and a
 * JWS implementation to save three fetches is a bad trade, and every one of
 * those is a supply-chain surface on the path of somebody's calendar
 * credentials.
 *
 * ## Scopes, and the one that is deliberately absent
 *
 *   calendar.events.readonly   read events, to find interviews
 *   openid email               know which Google account was connected
 *
 * `calendar.events` and `calendar` — the write scopes — are not requested.
 * Writing prep blocks back to the calendar is a later release, and it will use
 * `calendar.app.created`, which can only touch events the app itself made.
 * Asking for full write access to somebody's calendar in order to add one event
 * is the kind of request that makes a consent screen meaningless.
 *
 * Both scopes here are *sensitive*, which requires Google's verification but
 * not the third-party security assessment that restricted scopes (Gmail,
 * Drive) demand. Adding a restricted scope later changes that materially — see
 * `docs/google-oauth-verification.md`.
 */

const AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const REVOKE_ENDPOINT = "https://oauth2.googleapis.com/revoke";
const USERINFO_ENDPOINT = "https://www.googleapis.com/oauth2/v3/userinfo";

export const GOOGLE_SCOPES = [
  "https://www.googleapis.com/auth/calendar.events.readonly",
  "openid",
  "email",
];

const TIMEOUT_MS = 15_000;

export class GoogleAuthError extends Error {
  constructor(
    message: string,
    readonly hint: string | null = null,
  ) {
    super(message);
    this.name = "GoogleAuthError";
  }
}

export interface GoogleConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

/**
 * The configuration, or null when it has not been set up.
 *
 * Null rather than throwing, because "Google is not configured on this
 * deployment" is a state the Settings page should render as a plain sentence —
 * not a crash on a page that also lists somebody's devices.
 *
 * The token encryption key is part of the setup. Without a valid one the
 * refresh token cannot be stored, so offering the button would send someone
 * through Google's consent screen only to fail on the way back.
 */
export function googleConfig(): GoogleConfig | null {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;
  if (!encryptionConfigured()) return null;

  return {
    clientId,
    clientSecret,
    redirectUri:
      process.env.GOOGLE_REDIRECT_URI?.trim() ??
      `${siteOrigin()}/api/integrations/google/callback`,
  };
}

/**
 * Where to send someone to grant access.
 *
 * `access_type=offline` with `prompt=consent` is what produces a refresh token.
 * Google only returns one on the *first* consent unless `prompt=consent` is
 * forced — and without it, a user who reconnects gets an access token that
 * expires in an hour and a sync that silently dies after it. Asking every time
 * costs one extra screen and removes a whole class of "it stopped working after
 * a week" report.
 */
export function authorizationUrl(config: GoogleConfig, state: string): string {
  const url = new URL(AUTH_ENDPOINT);
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", config.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", GOOGLE_SCOPES.join(" "));
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  url.searchParams.set("include_granted_scopes", "true");
  url.searchParams.set("state", state);
  return url.toString();
}

export interface TokenSet {
  accessToken: string;
  /** Absent on a re-consent that Google chose not to reissue. */
  refreshToken: string | null;
  expiresAt: string;
  scopes: string[];
}

async function postForm(
  endpoint: string,
  body: Record<string, string>,
): Promise<Record<string, unknown>> {
  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(body).toString(),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new GoogleAuthError(
      "We couldn't reach Google.",
      "Check your connection and try again.",
    );
  }

  const payload = (await response.json().catch(() => ({}))) as Record<string, unknown>;

  if (!response.ok) {
    /*
     * `invalid_grant` is the one worth naming. It means the refresh token is
     * dead — the user revoked access in their Google account, changed their
     * password, or it went unused for six months. The only fix is reconnecting,
     * and saying so beats a generic failure the user cannot act on.
     */
    const code = typeof payload.error === "string" ? payload.error : "unknown";
    throw new GoogleAuthError(
      code === "invalid_grant"
        ? "Google has ended this connection."
        : "Google refused the request.",
      code === "invalid_grant" ? "Reconnect your calendar to continue." : null,
    );
  }

  return payload;
}

function toTokenSet(payload: Record<string, unknown>): TokenSet {
  const accessToken = typeof payload.access_token === "string" ? payload.access_token : "";
  if (!accessToken) throw new GoogleAuthError("Google did not return an access token.");

  const expiresIn = typeof payload.expires_in === "number" ? payload.expires_in : 3600;

  return {
    accessToken,
    refreshToken:
      typeof payload.refresh_token === "string" ? payload.refresh_token : null,
    /*
     * Sixty seconds early on purpose. A token that expires while a request is
     * in flight fails the sync for an hour; refreshing a minute sooner costs
     * nothing and removes the race.
     */
    expiresAt: new Date(Date.now() + (expiresIn - 60) * 1000).toISOString(),
    scopes: typeof payload.scope === "string" ? payload.scope.split(" ") : GOOGLE_SCOPES,
  };
}

export async function exchangeCode(
  config: GoogleConfig,
  code: string,
): Promise<TokenSet> {
  return toTokenSet(
    await postForm(TOKEN_ENDPOINT, {
      code,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: config.redirectUri,
      grant_type: "authorization_code",
    }),
  );
}

export async function refreshAccessToken(
  config: GoogleConfig,
  refreshToken: string,
): Promise<TokenSet> {
  const set = toTokenSet(
    await postForm(TOKEN_ENDPOINT, {
      client_id: config.clientId,
      client_secret: config.clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  );
  /* A refresh response never carries a new refresh token; keep the one we have. */
  return { ...set, refreshToken: set.refreshToken ?? refreshToken };
}

/**
 * Tell Google the grant is over.
 *
 * Called on disconnect and on account deletion. Deleting our own row is not
 * enough: a token we have forgotten but Google still honours is a live key to
 * somebody's calendar that nobody is watching. Failure here is reported to the
 * caller so the local delete can still proceed — a user asking to disconnect
 * must not be blocked by Google being down.
 */
export async function revokeToken(token: string): Promise<boolean> {
  try {
    const response = await fetch(REVOKE_ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token }).toString(),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    /* 400 means it was already invalid, which is the desired end state. */
    return response.ok || response.status === 400;
  } catch {
    return false;
  }
}

export interface GoogleIdentity {
  sub: string;
  email: string | null;
}

/**
 * Which Google account this is.
 *
 * The token response also carries an `id_token` that encodes the same thing,
 * and decoding it without verifying its signature is a habit worth not
 * starting. One more request against a documented endpoint is cheaper than a
 * JWKS cache and a JWT verifier that has to be right.
 */
export async function fetchIdentity(accessToken: string): Promise<GoogleIdentity> {
  let response: Response;
  try {
    response = await fetch(USERINFO_ENDPOINT, {
      headers: { authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new GoogleAuthError("We couldn't reach Google.");
  }

  if (!response.ok) throw new GoogleAuthError("Google would not confirm the account.");

  const payload = (await response.json()) as { sub?: string; email?: string };
  if (!payload.sub) throw new GoogleAuthError("Google did not identify the account.");

  return { sub: payload.sub, email: payload.email ?? null };
}
