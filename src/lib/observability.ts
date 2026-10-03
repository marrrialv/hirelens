/**
 * Error reporting, without a vendor.
 *
 * Every failure worth knowing about — a server error, an API route's catch, a
 * model call that timed out, a database that stopped answering, a client-side
 * exception — goes through `reportError`. It writes one structured line to
 * stderr, which every host collects, and optionally forwards the same record
 * to `ERROR_WEBHOOK_URL` so an alert can reach a person (Slack, Discord and
 * Better Stack all accept a JSON POST).
 *
 * ## What is never in a report
 *
 * CV text, listing text, passwords, tokens, cookies, email bodies. The record
 * carries a scope, a message, a name, a digest and a small bag of context the
 * caller chose — and the context is redacted by key before it leaves, so a
 * caller who passes `{ cvText }` in a moment of debugging does not ship it.
 */

const SENSITIVE_KEY = /(text|cv|resume|password|secret|token|cookie|authorization|email|body|answer|transcript)/i;

export type ErrorScope =
  | "server"
  | "client"
  | "api"
  | "ai"
  | "database"
  | "upload"
  | "email"
  | "cron"
  | "integration"
  | "analysis";

export interface ErrorReport {
  level: "error";
  scope: ErrorScope;
  message: string;
  name?: string;
  digest?: string;
  stack?: string;
  at: string;
  context?: Record<string, unknown>;
}

function redact(context: Record<string, unknown> | undefined): Record<string, unknown> | undefined {
  if (!context) return undefined;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(context)) {
    if (SENSITIVE_KEY.test(key)) {
      out[key] = "[redacted]";
    } else if (typeof value === "string") {
      out[key] = value.length > 200 ? `${value.slice(0, 200)}…` : value;
    } else if (value === null || ["number", "boolean"].includes(typeof value)) {
      out[key] = value;
    } else if (value !== undefined) {
      out[key] = String(value).slice(0, 200);
    }
  }
  return out;
}

function describe(error: unknown): Pick<ErrorReport, "message" | "name" | "digest" | "stack"> {
  if (error instanceof Error) {
    const digest = "digest" in error ? String((error as { digest?: unknown }).digest ?? "") : "";
    return {
      message: error.message.slice(0, 500),
      name: error.name,
      ...(digest ? { digest } : {}),
      // A few frames is enough to place the error; whole stacks are noise and
      // occasionally contain file paths a webhook should not receive.
      ...(error.stack ? { stack: error.stack.split("\n").slice(0, 6).join("\n") } : {}),
    };
  }
  return { message: String(error).slice(0, 500) };
}

/**
 * Record a failure. Never throws, never awaits the network on the caller's
 * time — a reporting failure must not become a second outage.
 */
export function reportError(
  scope: ErrorScope,
  error: unknown,
  context?: Record<string, unknown>,
): void {
  const report: ErrorReport = {
    level: "error",
    scope,
    ...describe(error),
    at: new Date().toISOString(),
    ...(context ? { context: redact(context) } : {}),
  };

  // One line, machine-readable, on stderr: what every host's log drain wants.
  console.error(JSON.stringify(report));

  const webhook = process.env.ERROR_WEBHOOK_URL;
  if (!webhook || typeof fetch !== "function") return;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  fetch(webhook, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...report, text: `[${report.scope}] ${report.name ?? "Error"}: ${report.message}` }),
    signal: controller.signal,
  })
    .catch(() => {
      /* The log line above is the record; the webhook is best effort. */
    })
    .finally(() => clearTimeout(timer));
}
