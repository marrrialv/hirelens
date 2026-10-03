import { HIRELENS_ORIGIN } from "./config.js";

/**
 * The extension's whole server-facing half.
 *
 * ## What it is allowed to do
 *
 * Read the page the user is looking at, at the moment they press the button,
 * and send its text to their own HireLens inbox. That is the entire capability,
 * and the manifest is what enforces it rather than this file's good intentions:
 *
 *   - `activeTab` grants access to one tab, only after a user gesture on the
 *     extension, and it lapses. There are no host permissions for the web, so
 *     there is no page this can reach without being clicked on first.
 *   - `scripting` is what injects the reader, and it can only target a tab
 *     `activeTab` has already granted.
 *   - the only host permission is HireLens itself, which is where the capture
 *     is sent.
 *
 * There is deliberately no alarm, no tab listener and no content script
 * declared in the manifest — nothing that could run without the user asking.
 * If this file ever grows one, the permission story above stops being true.
 *
 * ## Credentials
 *
 * A bearer token, obtained once through a consent page on HireLens and kept in
 * `chrome.storage.local`. The extension never sees a password, and it never
 * uses the user's HireLens cookie: the fetch is a plain cross-origin request
 * with no credentials, so a hostile page cannot ride the session.
 */

const TOKEN_KEY = "hirelens_token";

/* ------------------------------------------------------------- storage --- */

async function readToken() {
  const stored = await chrome.storage.local.get(TOKEN_KEY);
  return stored[TOKEN_KEY] ?? null;
}

async function writeToken(token) {
  await chrome.storage.local.set({ [TOKEN_KEY]: token });
}

async function clearToken() {
  await chrome.storage.local.remove(TOKEN_KEY);
}

/* ---------------------------------------------------------------- auth --- */

/**
 * Connect this browser to a HireLens account.
 *
 * `launchWebAuthFlow` opens the consent page in a window the extension cannot
 * script or read — it only receives the final redirect URL. That is the point:
 * the user types their password, if they need to, into a page this code has no
 * access to.
 *
 * `state` is generated here and checked on the way back, so a redirect that did
 * not originate from this launch is discarded.
 */
export async function connect() {
  const redirectUri = chrome.identity.getRedirectURL();
  const state = crypto.randomUUID();

  const authUrl =
    `${HIRELENS_ORIGIN}/extension/connect` +
    `?redirect_uri=${encodeURIComponent(redirectUri)}` +
    `&state=${encodeURIComponent(state)}`;

  const redirect = await chrome.identity.launchWebAuthFlow({
    url: authUrl,
    interactive: true,
  });

  if (!redirect) throw new Error("Connection was cancelled.");

  const returned = new URL(redirect);
  if (returned.searchParams.get("state") !== state) {
    throw new Error("That response didn't match this request. Try again.");
  }
  if (returned.searchParams.get("error")) {
    throw new Error("Connection was declined.");
  }

  const code = returned.searchParams.get("code");
  if (!code) throw new Error("No connection code came back. Try again.");

  /* The code is worth nothing on its own; this is where it becomes a token. */
  const response = await fetch(`${HIRELENS_ORIGIN}/api/extension/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.token) {
    throw new Error(payload.error ?? "Couldn't finish connecting.");
  }

  await writeToken(payload.token);
  return payload.device ?? null;
}

export async function disconnect() {
  await clearToken();
}

/**
 * Is the stored token still accepted?
 *
 * Asked on every popup open, because the user may have disconnected this
 * browser from Settings — and a popup that keeps saying "connected" after that
 * is telling them something untrue about their own account. A 401 clears the
 * token so the popup offers to connect again.
 */
export async function status() {
  const token = await readToken();
  if (!token) return { connected: false };

  try {
    const response = await fetch(`${HIRELENS_ORIGIN}/api/extension/token`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (response.status === 401) {
      await clearToken();
      return { connected: false };
    }
    if (!response.ok) return { connected: false, unreachable: true };
    return await response.json();
  } catch {
    /* Offline, or HireLens is down. Not the same as disconnected, and the
       popup says so rather than inviting a pointless reconnect. */
    return { connected: false, unreachable: true };
  }
}

/* ------------------------------------------------------------- capture --- */

/**
 * Read the visible text of a tab.
 *
 * `innerText` rather than `innerHTML`: it is what a person can actually see,
 * which is both the thing worth analysing and a fraction of the size. Scripts,
 * markup and tracking parameters never leave the browser.
 *
 * Injected at the moment of the click and never left behind — this is a
 * one-shot function, not a content script sitting on every page.
 */
function readPage() {
  const pick = () => {
    /* Prefer the part of the page a job board marks as the posting; fall back
       to the body when it does not say. */
    const candidates = [
      document.querySelector("[data-testid*='job'], [class*='job-description']"),
      document.querySelector("article"),
      document.querySelector("main"),
      document.body,
    ];
    for (const node of candidates) {
      if (node && node.innerText && node.innerText.trim().length > 400) return node;
    }
    return document.body;
  };

  return {
    url: location.href,
    title: document.title,
    text: (pick().innerText || "").slice(0, 400000),
  };
}

export async function capture() {
  const token = await readToken();
  if (!token) throw new Error("Connect this browser to HireLens first.");

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) throw new Error("No page to send.");

  if (!/^https?:/.test(tab.url ?? "")) {
    throw new Error("This isn't a web page HireLens can read.");
  }

  const [injected] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: readPage,
  });

  const page = injected?.result;
  if (!page || !page.text || page.text.trim().length < 200) {
    throw new Error("There isn't enough text on this page to analyse.");
  }

  const response = await fetch(`${HIRELENS_ORIGIN}/api/extension/capture`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(page),
  });

  const payload = await response.json().catch(() => ({}));

  if (response.status === 401) {
    await clearToken();
    throw new Error("This browser is no longer connected. Connect it again.");
  }
  if (!response.ok) {
    throw new Error(payload.hint ? `${payload.error} ${payload.hint}` : (payload.error ?? "Couldn't send that page."));
  }

  return {
    duplicate: Boolean(payload.duplicate),
    lead: payload.lead ?? null,
    href: `${HIRELENS_ORIGIN}${payload.href ?? "/inbox"}`,
  };
}

/* ------------------------------------------------------------ messaging --- */

/**
 * The popup asks; the service worker does.
 *
 * This indirection is not architecture for its own sake — it is required.
 * `launchWebAuthFlow` opens a window, which takes focus, which closes the
 * popup, which tears down its JavaScript context mid-promise. Running the flow
 * in the service worker means the connection survives the popup disappearing.
 *
 * Capture goes through here for a smaller reason: the popup can be dismissed
 * while the request is in flight, and a capture that only half-happened because
 * someone clicked away is a bad way to lose a job listing.
 */
const ACTIONS = { connect, disconnect, status, capture };

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  const action = ACTIONS[message?.type];
  if (!action) return false;

  action()
    .then((result) => sendResponse({ ok: true, result }))
    .catch((error) => sendResponse({ ok: false, error: String(error?.message ?? error) }));

  /* Keep the channel open for the async reply. */
  return true;
});
