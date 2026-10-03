/**
 * The extension's HTTP surface, against a running server.
 *
 *   npm run dev            (in another terminal, on :3010)
 *   npx tsx --conditions=react-server tests/extension-http-report.ts
 *
 * The store-level test covers the logic; this covers the wire. They fail for
 * different reasons, which is the point: a correct `captureLead` behind a route
 * that accepts any origin, or that trusts an unauthenticated request, would
 * pass the other file completely.
 *
 * The consent step is performed directly against the store rather than by
 * driving the browser, because that half needs a signed-in session and a real
 * click. Everything after it — the exchange, the capture, the refusals — is
 * exactly what the extension sends.
 */

import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";

/**
 * The server's configuration, as the server sees it.
 *
 * Next loads `.env.local`; `tsx` does not. Without this the test judges the
 * server's behaviour against its own empty environment and reports a correct
 * 401 as a failure — which is exactly what happened the first time it ran.
 */
function serverEnv(key: string): string | undefined {
  if (process.env[key]) return process.env[key];
  for (const file of [".env.local", ".env"]) {
    try {
      const match = new RegExp(`^${key}=(.*)$`, "m").exec(readFileSync(file, "utf8"));
      if (match?.[1]?.trim()) return match[1].trim();
    } catch {
      /* Absent is fine — it just means the server has no value either. */
    }
  }
  return undefined;
}

const BASE = process.env.HIRELENS_TEST_ORIGIN ?? "http://localhost:3010";
const EXTENSION_ID = "abcdefghijklmnopabcdefghijklmnop";
const ORIGIN = `chrome-extension://${EXTENSION_ID}`;

async function main() {
  let pass = 0;
  let fail = 0;
  const failures: string[] = [];

  function check(name: string, condition: boolean, detail = "") {
    if (condition) {
      pass++;
      console.log(`  PASS  ${name}`);
    } else {
      fail++;
      failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
      console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
    }
  }

  /* Is the server even up? Say so plainly rather than reporting 20 failures. */
  try {
    await fetch(`${BASE}/api/health`);
  } catch {
    console.error(
      `\nCannot reach ${BASE}.\nStart the dev server first:  npm run dev -- --port 3010\n`,
    );
    process.exit(1);
  }

  const { insertUser, issueDeviceConsent, listLeads, deleteAccount } = await import(
    "../src/lib/db/store"
  );

  const userId = `usr_http_${randomBytes(6).toString("hex")}`;
  await insertUser({
    id: userId,
    email: `${userId}@example.test`,
    name: "HTTP Test",
    passwordHash: null,
    provider: "password",
    createdAt: new Date().toISOString(),
    onboarded: true,
    plan: "free",
    profile: null,
    cv: null,
    linkedin: null,
  });

  /* ------------------------------------------------------------- preflight --- */

  console.log("CORS\n" + "=".repeat(70));

  const goodPreflight = await fetch(`${BASE}/api/extension/capture`, {
    method: "OPTIONS",
    headers: { Origin: ORIGIN, "Access-Control-Request-Method": "POST" },
  });
  check("a known extension gets a preflight", goodPreflight.status === 204);
  check(
    "the allowed origin is echoed, not a wildcard",
    goodPreflight.headers.get("access-control-allow-origin") === ORIGIN,
  );
  check(
    "responses vary on Origin",
    (goodPreflight.headers.get("vary") ?? "").includes("Origin"),
    "without this a cache could serve one extension's response to another",
  );
  check(
    "credentials are not allowed",
    goodPreflight.headers.get("access-control-allow-credentials") === null,
    "the endpoint must never be reachable with the user's session cookie",
  );

  const badPreflight = await fetch(`${BASE}/api/extension/capture`, {
    method: "OPTIONS",
    headers: { Origin: "chrome-extension://zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz" },
  });
  check("an unknown extension is refused at preflight", badPreflight.status === 403);

  /* -------------------------------------------------------------- exchange --- */

  console.log("\nTOKEN EXCHANGE\n" + "=".repeat(70));

  const consent = await issueDeviceConsent(userId, "Chrome on macOS");

  const noOrigin = await fetch(`${BASE}/api/extension/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code: consent.exchangeCode }),
  });
  check("an exchange without an allowed origin is refused", noOrigin.status === 403);

  const exchange = await fetch(`${BASE}/api/extension/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: ORIGIN },
    body: JSON.stringify({ code: consent.exchangeCode }),
  });
  const exchanged = (await exchange.json()) as { token?: string; error?: string };
  check("a valid code exchanges", exchange.status === 200 && Boolean(exchanged.token));

  const replay = await fetch(`${BASE}/api/extension/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: ORIGIN },
    body: JSON.stringify({ code: consent.exchangeCode }),
  });
  check("the same code is refused the second time", replay.status === 400);

  const token = exchanged.token!;

  const whoami = await fetch(`${BASE}/api/extension/token`, {
    headers: { Origin: ORIGIN, Authorization: `Bearer ${token}` },
  });
  const identity = (await whoami.json()) as { connected?: boolean; email?: string };
  check("the token identifies its account", identity.connected === true);
  check("it reports the right email", identity.email === `${userId}@example.test`);

  /* --------------------------------------------------------------- capture --- */

  console.log("\nCAPTURE\n" + "=".repeat(70));

  const listing = [
    "Senior Backend Engineer — Acme",
    "Berlin, Germany · Full-time",
    "",
    "About the role",
    "You will own the payments ledger and its read path.",
    "",
    "Requirements",
    "- 5+ years building production backend services in Python or Go",
    "- Production experience operating Kubernetes at scale",
    "- Strong background in distributed systems and data consistency",
    "- Experience with PostgreSQL and query optimisation",
    "",
    "Responsibilities",
    "- Design and ship services that handle millions of events a day",
    "- Work with product to scope and sequence delivery",
  ].join("\n");

  const anonymous = await fetch(`${BASE}/api/extension/capture`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: ORIGIN },
    body: JSON.stringify({ url: "https://example.test/j/1", title: "x", text: listing }),
  });
  check("a capture without a token is refused", anonymous.status === 401);

  const forged = await fetch(`${BASE}/api/extension/capture`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: ORIGIN,
      Authorization: `Bearer ${randomBytes(32).toString("base64url")}`,
    },
    body: JSON.stringify({ url: "https://example.test/j/1", title: "x", text: listing }),
  });
  check("a forged token is refused", forged.status === 401);

  const wrongOrigin = await fetch(`${BASE}/api/extension/capture`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: "https://evil.example",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ url: "https://example.test/j/1", title: "x", text: listing }),
  });
  check(
    "a valid token from a hostile origin is refused",
    wrongOrigin.status === 403,
    "this is the check that stops a web page using a stolen token",
  );

  const tooShort = await fetch(`${BASE}/api/extension/capture`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: ORIGIN,
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ url: "https://example.test/j/2", title: "x", text: "hello" }),
  });
  check("a page with no content is refused", tooShort.status === 422);

  const capture = await fetch(`${BASE}/api/extension/capture`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: ORIGIN,
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      url: "https://boards.example.test/jobs/42?utm_source=email&gh_src=abc",
      title: "Senior Backend Engineer at Acme",
      text: listing,
    }),
  });
  const captured = (await capture.json()) as {
    ok?: boolean;
    duplicate?: boolean;
    lead?: { id: string; company: string | null; role: string | null };
    href?: string;
  };
  check("a real listing is captured", capture.status === 201 && captured.ok === true);
  check("the parser found the role", Boolean(captured.lead?.role));
  check("it points at the inbox", (captured.href ?? "").startsWith("/inbox?lead="));

  /* The same posting, reached with different tracking parameters. */
  const twice = await fetch(`${BASE}/api/extension/capture`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: ORIGIN,
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      url: "https://boards.example.test/jobs/42?utm_source=twitter",
      title: "Senior Backend Engineer at Acme",
      text: listing,
    }),
  });
  const second = (await twice.json()) as { duplicate?: boolean; lead?: { id: string } };
  check(
    "the same job with different tracking parameters is one lead",
    twice.status === 200 && second.duplicate === true,
  );
  check("and it is the same lead", second.lead?.id === captured.lead?.id);

  const leads = await listLeads(userId, ["new"]);
  check("exactly one job is waiting in the inbox", leads.length === 1);

  /* ------------------------------------------------------------------ cron --- */

  console.log("\nCRON\n" + "=".repeat(70));

  const cronSecret = serverEnv("CRON_SECRET");
  const unauthorised = await fetch(`${BASE}/api/cron/drain`);

  check(
    cronSecret
      ? "the drain endpoint refuses an unauthenticated call"
      : "the drain endpoint runs in development with no secret set",
    cronSecret ? unauthorised.status === 401 : unauthorised.status === 200,
  );

  if (cronSecret) {
    const authorisedDrain = await fetch(`${BASE}/api/cron/drain`, {
      headers: { Authorization: `Bearer ${cronSecret}` },
    });
    const drained = (await authorisedDrain.json()) as { ok?: boolean; claimed?: number };
    check("and accepts the configured secret", authorisedDrain.status === 200);
    check("the drain reports a batch", drained.ok === true && drained.claimed !== undefined);

    const wrongSecret = await fetch(`${BASE}/api/cron/drain`, {
      headers: { Authorization: `Bearer ${randomBytes(32).toString("hex")}` },
    });
    check("a wrong secret is refused", wrongSecret.status === 401);
  }

  /* --------------------------------------------------------------- cleanup --- */

  await deleteAccount(userId);

  console.log("\n" + "=".repeat(70));
  console.log(`${pass} passed, ${fail} failed`);
  if (failures.length) {
    console.log("\nFailures:");
    for (const f of failures) console.log(`  - ${f}`);
    process.exit(1);
  }
  console.log("All extension HTTP checks passed.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
