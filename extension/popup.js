/**
 * The popup.
 *
 * Holds no credentials and makes no network calls of its own — every action is
 * a message to the service worker, which survives this window closing. See the
 * note on messaging in `background.js` for why that separation is required
 * rather than tidy.
 */

const view = {
  loading: document.getElementById("loading"),
  disconnected: document.getElementById("disconnected"),
  offline: document.getElementById("offline"),
  connected: document.getElementById("connected"),
};
const message = document.getElementById("message");
const email = document.getElementById("email");
const pageHint = document.getElementById("page-hint");

function show(name) {
  for (const [key, node] of Object.entries(view)) node.hidden = key !== name;
}

function say(text, tone) {
  message.textContent = text;
  message.className = tone ? `msg ${tone}` : "msg";
  message.hidden = !text;
}

function send(type) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ type }, (reply) => {
      /* A service worker that failed to wake leaves `lastError` set; treating
         it as a normal failure keeps one error path instead of two. */
      if (chrome.runtime.lastError) {
        resolve({ ok: false, error: chrome.runtime.lastError.message });
        return;
      }
      resolve(reply ?? { ok: false, error: "No response from HireLens." });
    });
  });
}

async function refresh() {
  const reply = await send("status");
  if (!reply.ok) return show("offline");

  const state = reply.result;
  if (state.unreachable) return show("offline");
  if (!state.connected) return show("disconnected");

  email.textContent = state.email ?? "";
  show("connected");

  /* Name the tab, so it is obvious what is about to be sent. */
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.title) {
    pageHint.textContent = `“${tab.title.slice(0, 70)}” will be added to your inbox.`;
  }
}

document.getElementById("connect").addEventListener("click", async (event) => {
  event.target.disabled = true;
  say("");
  const reply = await send("connect");
  event.target.disabled = false;

  if (!reply.ok) {
    say(reply.error, "bad");
    return;
  }
  await refresh();
  say("Connected. You can send job pages now.", "good");
});

document.getElementById("disconnect").addEventListener("click", async () => {
  await send("disconnect");
  say("");
  await refresh();
});

document.getElementById("send").addEventListener("click", async (event) => {
  event.target.disabled = true;
  event.target.textContent = "Sending…";
  say("");

  const reply = await send("capture");

  event.target.disabled = false;
  event.target.textContent = "Send to inbox";

  if (!reply.ok) {
    say(reply.error, "bad");
    /* A revoked device sends us back to the connect screen rather than leaving
       a dead button that keeps failing the same way. */
    if (/no longer connected|connect this browser/i.test(reply.error)) await refresh();
    return;
  }

  const { duplicate, href } = reply.result;
  say(
    duplicate
      ? "Already in your inbox — opening it."
      : "Added to your inbox — opening it.",
    "good",
  );
  await chrome.tabs.create({ url: href });
  window.close();
});

refresh();
