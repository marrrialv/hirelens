/**
 * Client errors, reported.
 *
 * An uncaught exception or an unhandled rejection in the browser is posted to
 * `/api/client-error`, which rate-limits by address and writes it through the
 * same `reportError` path as everything else. Only the message, the error's
 * name, a few stack frames and the page path travel — no form contents, no
 * storage, nothing a person typed.
 *
 * At most a handful per page load: a render loop throwing on every frame
 * should produce one report, not a flood.
 */
const MAX_REPORTS_PER_PAGE = 5;
let sent = 0;

function send(kind: "error" | "unhandledrejection", error: unknown) {
  if (sent >= MAX_REPORTS_PER_PAGE) return;
  sent += 1;
  const message =
    error instanceof Error ? error.message : typeof error === "string" ? error : "Unknown client error";
  const body = JSON.stringify({
    kind,
    message: message.slice(0, 500),
    name: error instanceof Error ? error.name : undefined,
    stack: error instanceof Error && error.stack ? error.stack.split("\n").slice(0, 6).join("\n") : undefined,
    path: window.location.pathname,
  });
  try {
    if (navigator.sendBeacon) {
      navigator.sendBeacon("/api/client-error", new Blob([body], { type: "application/json" }));
    } else {
      fetch("/api/client-error", { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true }).catch(() => {});
    }
  } catch {
    /* Reporting must never throw into the page. */
  }
}

window.addEventListener("error", (event) => send("error", event.error ?? event.message));
window.addEventListener("unhandledrejection", (event) => send("unhandledrejection", event.reason));
