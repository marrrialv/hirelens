# The HireLens browser extension

Sends the job page you're reading to your HireLens inbox, in one click.

## Why it exists

`src/lib/parsing/fetch-listing.ts` states the problem in its own comments: many
job boards block automated requests outright. When a server fetch is refused
there is nothing to engineer around — the board has decided it does not want
servers reading it, and the right response is to stop asking.

The extension is the alternative. You are already on the page, already signed
in, already reading it. Pressing the button sends what is on your screen, which
is the same act as selecting the text and pasting it into HireLens — something
the product has always supported.

That framing is a constraint, not a description of intent. The extension is
built so it *cannot* become a crawler.

## What it can and cannot do

**Permissions, and what each one buys**

| Permission | Why |
| --- | --- |
| `activeTab` | Read one tab, only after you click the extension, and the grant lapses. |
| `scripting` | Inject the one-shot reader into the tab `activeTab` already granted. |
| `storage` | Keep the device token. |
| `identity` | Open the consent page and receive its redirect. |
| host: HireLens only | Where the capture is sent. |

There are **no host permissions for the web**, no content scripts declared in
the manifest, no alarms and no tab listeners. There is therefore no page this
can reach without being clicked on first, and nothing that runs in the
background. If a future change adds any of those, the paragraph above stops
being true and the store listing becomes misleading.

**What is sent:** the page's visible text (`innerText`), its URL and its title.
Not the HTML — it is an order of magnitude larger, carries tracking parameters
and inline scripts, and nothing downstream reads it.

**What is not possible:** reading pages you have not activated, seeing other
tabs, reading history or passwords, or starting an analysis. Analysing is always
something you do on hirelens.app, because it spends a model call and — on the
free plan — a month's allowance.

## Authentication

There is no password in the extension. Connecting runs the OAuth
authorization-code shape against HireLens itself:

1. The service worker opens `/extension/connect` via
   `chrome.identity.launchWebAuthFlow`, in a window the extension cannot script
   or read.
2. You approve. HireLens redirects back with a **one-time code**, valid for five
   minutes.
3. The extension trades that code for a bearer token over a POST.

The code is used for the redirect rather than the token itself so that a
long-lived credential never travels through a browser navigation, where it would
land in history and in any proxy on the path. The server stores only a SHA-256
digest of the token, so a database disclosure yields nothing usable.

Disconnect from **Settings → Connected browsers** on hirelens.app. It takes
effect on the extension's next request — the digest is cleared, so there is no
session to wait out.

## Running it locally

1. Start HireLens on `http://localhost:3010`.
2. `chrome://extensions` → enable **Developer mode** → **Load unpacked** →
   select this `extension/` directory.
3. Copy the extension id Chrome shows.
4. Put it in `.env.local`:

   ```
   EXTENSION_IDS=<the id you copied>
   ```

   Until this is set the server recognises no extension at all, and the connect
   page says so rather than failing obscurely. A directory keeps the same id
   across reloads, so this is a one-time step.
5. Restart the dev server so it picks the value up.
6. Open the extension, press **Connect to HireLens**, approve.

## Shipping it

- `config.js` holds the origin. Change it, and change `host_permissions` in
  `manifest.json` to match — a fetch to an origin the manifest does not list is
  blocked, and the failure looks like a network error rather than a permission
  problem.
- Add the published extension's id to `EXTENSION_IDS` alongside the development
  one; both are accepted, so a store build and a local build can coexist.
- `manifest.json` currently declares no icon. Chrome refuses to load a manifest
  that names a file which is not there, so add `icon128.png` and the `icons`
  block together.
