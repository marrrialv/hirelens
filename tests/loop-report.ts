/**
 * The whole career loop, in one continuous pass.
 *
 *   npm run dev            (in another terminal, on :3010)
 *   npx tsx --conditions=react-server tests/loop-report.ts
 *
 * Every other test file covers one seam. This one covers the *chain*: a single
 * job travelling DISCOVER → ANALYZE → IMPROVE → APPLY → INTERVIEW → PREPARE
 * without being placed there by hand at any step.
 *
 * That distinction is the point. Each link having a passing test does not mean
 * the links are joined — a lead that analyses correctly but is never marked
 * done, an application created without the analysis id the prep screen needs,
 * an interview that confirms against an application the dashboard cannot find:
 * every one of those passes its own file and breaks the loop.
 *
 * Runs against the real server so the HTTP boundaries are real, and uses the
 * deterministic scoring path — no model provider is required.
 */

import { randomBytes } from "node:crypto";
import { issueSessionToken } from "../src/lib/auth/session-token";
import { readFileSync } from "node:fs";

const BASE = process.env.HIRELENS_TEST_ORIGIN ?? "http://localhost:3010";
const EXTENSION_ID = "abcdefghijklmnopabcdefghijklmnop";
const ORIGIN = `chrome-extension://${EXTENSION_ID}`;

function serverEnv(key: string): string | undefined {
  if (process.env[key]) return process.env[key];
  for (const file of [".env.local", ".env"]) {
    try {
      const m = new RegExp(`^${key}=(.*)$`, "m").exec(readFileSync(file, "utf8"));
      if (m?.[1]?.trim()) return m[1].trim();
    } catch {
      /* absent is fine */
    }
  }
  return undefined;
}

/** Exactly the app's cookie (src/lib/auth/session-token.ts), for a user with no password. */
function sessionCookie(userId: string): string {
  const secret =
    serverEnv("SESSION_SECRET") ?? "hirelens-development-secret-do-not-use-in-production";
  return `hirelens_session=${issueSessionToken({ id: userId, passwordHash: null }, secret, Date.now(), 3600)}`;
}

const LISTING = [
  "Senior Platform Engineer",
  "Northwind Data · Amsterdam · Full-time",
  "",
  "About the role",
  "You will own the deployment platform every product engineer here ships onto.",
  "",
  "Requirements",
  "- 5+ years building and operating backend services in production",
  "- Deep production experience with Kubernetes and containerised workloads",
  "- Strong Go or Python, and the judgement to know when to use which",
  "- Experience owning an on-call rotation for a system with real users",
  "- Comfortable with PostgreSQL and query optimisation at scale",
  "",
  "Responsibilities",
  "- Own the reliability of the internal deployment platform",
  "- Reduce the time from merge to production, currently 18 minutes",
  "- Lead incident review and turn findings into shipped fixes",
].join("\n");

const CV = [
  "Alex Rivera",
  "Senior Backend Engineer",
  "",
  "EXPERIENCE",
  "",
  "Senior Backend Engineer, Acme Payments — Jan 2021 to present",
  "- Rebuilt the payments ledger read path, cutting p99 from 840ms to 120ms",
  "- Operated Kubernetes across three regions and owned the on-call rotation",
  "- Led the migration of 40 services onto a shared deployment platform",
  "",
  "Backend Engineer, Northgate — Mar 2018 to Dec 2020",
  "- Built event pipelines in Go handling 2.4M events a day",
  "- Introduced SLOs and error budgets for six customer-facing services",
  "",
  "SKILLS",
  "Go, Python, Kubernetes, PostgreSQL, distributed systems, Terraform",
].join("\n");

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

  try {
    await fetch(`${BASE}/api/health`);
  } catch {
    console.error(`\nCannot reach ${BASE}. Start the dev server first.\n`);
    process.exit(1);
  }

  const {
    insertUser,
    issueDeviceConsent,
    exchangeDeviceCode,
    findLead,
    listLeads,
    findApplication,
    listApplications,
    upsertCalendarEvent,
    confirmInterviewMatch,
    listUpcomingInterviews,
    deleteAccount,
  } = await import("../src/lib/db/store");
  const { parseCv } = await import("../src/lib/parsing/cv-parser");
  const { suggestApplication } = await import("../src/lib/google/sync");

  const userId = `usr_loop_${randomBytes(6).toString("hex")}`;
  await insertUser({
    id: userId,
    email: `${userId}@example.test`,
    name: "Loop Test",
    passwordHash: null,
    provider: "password",
    createdAt: new Date().toISOString(),
    onboarded: true,
    /* Pro, so the free monthly cap is not what this test measures. */
    plan: "pro",
    profile: null,
    cv: {
      fileName: "alex.txt",
      uploadedAt: new Date().toISOString(),
      text: CV,
      parsed: parseCv(CV, "alex.txt"),
    },
    linkedin: null,
  });
  const cookie = sessionCookie(userId);

  try {
    /* ------------------------------------------------------- 1. DISCOVER --- */

    console.log("1. DISCOVER — a job arrives from the browser\n" + "=".repeat(70));

    const consent = await issueDeviceConsent(userId, "Chrome on macOS");
    const device = await exchangeDeviceCode(consent.exchangeCode);
    check("a browser can be connected", Boolean(device?.token));

    const capture = await fetch(`${BASE}/api/extension/capture`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        Origin: ORIGIN,
        Authorization: `Bearer ${device!.token}`,
      },
      body: JSON.stringify({
        url: "https://northwind.example/careers/platform-engineer?utm_source=test",
        title: "Senior Platform Engineer at Northwind Data",
        text: LISTING,
      }),
    });
    const captured = (await capture.json()) as {
      lead?: { id: string };
      href?: string;
    };
    check("the page is captured", capture.status === 201 && Boolean(captured.lead?.id));

    const leadId = captured.lead!.id;
    check("it lands in the inbox", (await listLeads(userId, ["new"])).length === 1);
    check(
      "the extension is told where to send the user",
      captured.href === `/inbox?lead=${leadId}`,
    );

    const inbox = await (
      await fetch(`${BASE}/inbox`, { headers: { Cookie: cookie } })
    ).text();
    check("the inbox screen shows it", inbox.includes(`/analyze?lead=${leadId}`));

    /* -------------------------------------------------------- 2. ANALYZE --- */

    console.log("\n2. ANALYZE — the same job, prefilled and scored\n" + "=".repeat(70));

    const analyzePage = await (
      await fetch(`${BASE}/analyze?lead=${leadId}`, { headers: { Cookie: cookie } })
    ).text();
    check(
      "the analyse screen arrives prefilled with the captured text",
      analyzePage.includes("Deep production experience with Kubernetes"),
      "the job must travel, not just its id",
    );

    const lead = await findLead(leadId, userId);
    const run = await fetch(`${BASE}/api/analyze`, {
      method: "POST",
      headers: { "content-type": "application/json", Cookie: cookie },
      body: JSON.stringify({ jobText: lead!.data.text, leadId }),
    });
    check("the analysis runs", run.ok, `status ${run.status}`);

    const body = await run.text();
    const messages = body
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line) as Record<string, unknown>);
    const done = messages.find((m) => m.type === "done") as
      | { analysisId: string; applicationId: string; score: number; company: string }
      | undefined;
    const streamError = messages.find((m) => m.type === "error");

    check("it finishes", Boolean(done), streamError ? JSON.stringify(streamError) : "no done message");
    if (!done) throw new Error("the loop cannot continue without an analysis");

    check("it produces a score", typeof done.score === "number" && done.score > 0, String(done.score));

    /* ------------------------------------------------- 3. the seam back --- */

    console.log("\n3. The inbox learns the job was handled\n" + "=".repeat(70));

    const settled = await findLead(leadId, userId);
    check(
      "the lead is marked analysed",
      settled?.status === "analysed",
      settled?.status ?? "missing",
    );
    check(
      "and points at the analysis it produced",
      settled?.analysisId === done.analysisId,
      "without this the inbox and the analysis know nothing about each other",
    );
    check("the inbox is empty again", (await listLeads(userId, ["new"])).length === 0);

    /* ---------------------------------------------------------- 4. APPLY --- */

    console.log("\n4. APPLY — it becomes a tracked application\n" + "=".repeat(70));

    const application = await findApplication(done.applicationId, userId);
    check("an application exists", Boolean(application));
    check("it carries the company", application?.company === done.company);
    check(
      "it is linked to the analysis",
      application?.analysisId === done.analysisId,
      "the prep screen needs this id",
    );
    check("it starts at saved", application?.stage === "saved");
    check(
      "it opens with a next action",
      Boolean(application?.nextAction),
      "IMPROVE: the analysis has to say what to do first",
    );
    check(
      "and a timeline entry",
      application?.timeline.some((entry) => entry.label === "Analysed") === true,
    );

    /* ------------------------------------------------------ 5. INTERVIEW --- */

    console.log("\n5. INTERVIEW — a calendar event finds the application\n" + "=".repeat(70));

    const apps = await listApplications(userId);
    const suggestion = suggestApplication(
      { summary: `Interview — ${done.company}`, domains: ["northwind.example"] },
      apps,
    );
    check(
      "the matcher finds the right application on its own",
      suggestion.applicationId === done.applicationId,
      "this is the join the whole feature rests on",
    );

    const event = await upsertCalendarEvent({
      id: `cal_${randomBytes(4).toString("hex")}`,
      userId,
      connectionId: "con_loop",
      providerEventId: "evt_loop",
      startsAt: new Date(Date.now() + 3 * 86_400_000).toISOString(),
      endsAt: null,
      summary: `Interview — ${done.company}`,
      conferencingUrl: "https://meet.google.com/loop-test",
      applicationId: suggestion.applicationId,
      matchState: "suggested",
      matchConfidence: suggestion.confidence,
      updatedAt: new Date().toISOString(),
      data: { domains: ["northwind.example"], location: null, reasons: suggestion.reasons },
    });

    const dashboardBefore = await (
      await fetch(`${BASE}/dashboard`, { headers: { Cookie: cookie } })
    ).text();
    check(
      "the dashboard shows it, unconfirmed",
      dashboardBefore.includes(`Interview — ${done.company}`),
    );
    check(
      "and asks before acting",
      /Is this your.{0,60}interview/.test(dashboardBefore),
      "a sync must never move an application on its own",
    );

    const beforeConfirm = await findApplication(done.applicationId, userId);
    check(
      "nothing has been written to the application yet",
      beforeConfirm?.stage === "saved",
      beforeConfirm?.stage ?? "missing",
    );

    /* -------------------------------------------------------- 6. PREPARE --- */

    console.log("\n6. PREPARE — confirming turns it into preparation\n" + "=".repeat(70));

    await confirmInterviewMatch(event.id, userId, done.applicationId);
    const prepared = await findApplication(done.applicationId, userId);

    check("the stage moves to interview", prepared?.stage === "interview");
    check(
      "the timeline records it",
      prepared?.timeline.some((e) => e.label === "Interview scheduled") === true,
    );
    check(
      "the next action becomes preparation",
      prepared?.nextAction?.toLowerCase().includes("prepare") === true,
      prepared?.nextAction ?? "none",
    );

    const confirmedEvents = await listUpcomingInterviews(userId);
    check("the interview is confirmed", confirmedEvents[0]?.matchState === "confirmed");

    const dashboardAfter = await (
      await fetch(`${BASE}/dashboard`, { headers: { Cookie: cookie } })
    ).text();
    /*
     * A tolerant match, not a lazy one.
     *
     * React renders `Prepare for {company}` as separate text nodes, so the
     * rendered payload carries "Prepare for " and "Northwind Data" with markup
     * between them. An exact substring search reports a button that is plainly
     * on the page as missing — which it did, twice, before this was understood.
     */
    check(
      "the dashboard now offers preparation",
      new RegExp(`Prepare for.{0,40}${done.company}`).test(dashboardAfter),
    );
    check(
      "linking to the interview coach for this analysis",
      dashboardAfter.includes(`/analysis/${done.analysisId}/interview`),
    );

    /* The last link in the chain: does that page actually exist? */
    const prep = await fetch(`${BASE}/analysis/${done.analysisId}/interview`, {
      headers: { Cookie: cookie },
      redirect: "manual",
    });
    check(
      "and that page loads",
      prep.status === 200,
      `status ${prep.status} — a dead link here breaks the last step of the loop`,
    );

    const prepHtml = await prep.text();
    check(
      "seeded with the job that started as a captured page",
      prepHtml.includes(done.company),
      "end to end: the company on the prep screen came from the browser capture",
    );
  } finally {
    await deleteAccount(userId).catch(() => undefined);
  }

  console.log("\n" + "=".repeat(70));
  console.log(`${pass} passed, ${fail} failed`);
  if (failures.length) {
    console.log("\nFailures:");
    for (const f of failures) console.log(`  - ${f}`);
    process.exit(1);
  }
  console.log("The loop is joined end to end.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
