/**
 * The new pages, rendered by the real server with a real session.
 *
 *   npm run dev            (in another terminal, on :3010)
 *   npx tsx --conditions=react-server tests/inbox-pages-report.ts
 *
 * Checks what a signed-in person actually receives: that the inbox lists a
 * captured job, that analysing it arrives pre-filled, that Settings offers a
 * way to disconnect the browser, and — the one that matters most — that the
 * consent page refuses a redirect it should not trust.
 *
 * The session cookie is minted here with the same HMAC the app uses, because
 * driving a login form through a headless browser tests the login form, which
 * already has its own coverage. What is under test here is everything after it.
 */

import { createHmac, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { strToU8, zipSync } from "fflate";

const BASE = process.env.HIRELENS_TEST_ORIGIN ?? "http://localhost:3010";
const EXTENSION_ID = "abcdefghijklmnopabcdefghijklmnop";

function serverEnv(key: string): string | undefined {
  if (process.env[key]) return process.env[key];
  for (const file of [".env.local", ".env"]) {
    try {
      const match = new RegExp(`^${key}=(.*)$`, "m").exec(readFileSync(file, "utf8"));
      if (match?.[1]?.trim()) return match[1].trim();
    } catch {
      /* absent is fine */
    }
  }
  return undefined;
}

/** The same scheme as `src/lib/auth/session.ts`. */
function sessionCookie(userId: string): string {
  const secret =
    serverEnv("SESSION_SECRET") ?? "hirelens-development-secret-do-not-use-in-production";
  const payload = `${userId}.${Date.now() + 60 * 60 * 1000}`;
  const signature = createHmac("sha256", secret).update(payload).digest("base64url");
  const token = `${Buffer.from(payload).toString("base64url")}.${signature}`;
  return `hirelens_session=${token}`;
}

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

  const { insertUser, captureLead, issueDeviceConsent, exchangeDeviceCode, deleteAccount } =
    await import("../src/lib/db/store");
  const { parseCv } = await import("../src/lib/parsing/cv-parser");

  /*
   * The fixture needs a readable CV.
   *
   * Without one the analyse page correctly refuses to show the form at all and
   * asks for a CV first — which is the right behaviour, and which made the
   * prefill assertion fail for a reason that had nothing to do with prefill.
   * Parsed with the real parser rather than hand-built, so the fixture cannot
   * drift from what an upload actually produces.
   */
  const cvText = [
    "Alex Rivera",
    "Senior Backend Engineer",
    "",
    "EXPERIENCE",
    "",
    "Senior Backend Engineer, Acme Payments — Jan 2021 to present",
    "- Rebuilt the payments ledger read path, cutting p99 from 840ms to 120ms",
    "- Operated Kubernetes across three regions, owning the on-call rotation",
    "- Led migration of 40 services to a shared deployment platform",
    "",
    "Backend Engineer, Northgate — Mar 2018 to Dec 2020",
    "- Built event pipelines in Go handling 2.4M events a day",
    "- Introduced SLOs and error budgets for six customer-facing services",
    "",
    "SKILLS",
    "Go, Python, Kubernetes, PostgreSQL, distributed systems, Terraform",
  ].join("\n");

  const userId = `usr_page_${randomBytes(6).toString("hex")}`;
  await insertUser({
    id: userId,
    email: `${userId}@example.test`,
    name: "Page Test",
    passwordHash: null,
    provider: "password",
    createdAt: new Date().toISOString(),
    onboarded: true,
    plan: "pro",
    profile: null,
    cv: {
      fileName: "alex-rivera.txt",
      uploadedAt: new Date().toISOString(),
      text: cvText,
      parsed: parseCv(cvText, "alex-rivera.txt"),
    },
    linkedin: null,
  });
  const cookie = sessionCookie(userId);

  const listing = [
    "Staff Reliability Engineer",
    "Northwind Data · Amsterdam · Full-time",
    "",
    "Requirements",
    "- 8+ years running production distributed systems",
    "- Deep Kubernetes operations experience, including cluster upgrades",
    "- Fluency in Go, and the judgement to know when not to use it",
    "- Experience owning SLOs for a service with external customers",
    "",
    "Responsibilities",
    "- Set the reliability bar for a platform serving 400 engineers",
    "- Lead incident review and turn findings into shipped fixes",
  ].join("\n");

  const { lead } = await captureLead({
    userId,
    origin: "extension",
    source: "northwind.example",
    externalId: "https://northwind.example/jobs/sre",
    url: "https://northwind.example/jobs/sre",
    company: "Northwind Data",
    role: "Staff Reliability Engineer",
    location: "Amsterdam",
    postedAt: null,
    text: listing,
  });

  async function page(path: string): Promise<{ status: number; html: string }> {
    const response = await fetch(`${BASE}${path}`, {
      headers: { Cookie: cookie },
      redirect: "manual",
    });
    return { status: response.status, html: await response.text() };
  }

  /* ---------------------------------------------------------------- inbox --- */

  console.log("INBOX\n" + "=".repeat(70));

  const inbox = await page("/inbox");
  check("the inbox renders", inbox.status === 200);
  check("it lists the captured role", inbox.html.includes("Staff Reliability Engineer"));
  check("it names the company", inbox.html.includes("Northwind Data"));
  check("it shows where it came from", inbox.html.includes("northwind.example"));
  check(
    "it offers to analyse that lead",
    inbox.html.includes(`/analyze?lead=${lead.id}`),
  );
  check("it offers a way to say no", inbox.html.includes("Not this one"));

  /* ------------------------------------------------------------- analysis --- */

  console.log("\nANALYSE FROM THE INBOX\n" + "=".repeat(70));

  const analyze = await page(`/analyze?lead=${lead.id}`);
  check("the analyse page renders", analyze.status === 200);
  check(
    "the captured description is pre-filled",
    analyze.html.includes("8+ years running production distributed systems"),
    "the text must arrive in the form, not merely be referenced by id",
  );
  check(
    "it says where the job came from",
    analyze.html.includes("from") && analyze.html.includes("Northwind Data"),
  );

  const foreign = await page("/analyze?lead=lead_doesnotexist");
  check(
    "an unknown lead id renders an ordinary empty form",
    foreign.status === 200 && !foreign.html.includes("Northwind Data"),
    "no error, no disclosure — it simply is not there",
  );

  /* Someone else's lead must be invisible, not merely unlisted. */
  const other = `usr_page_${randomBytes(6).toString("hex")}`;
  await insertUser({
    id: other,
    email: `${other}@example.test`,
    name: "Other",
    passwordHash: null,
    provider: "password",
    createdAt: new Date().toISOString(),
    onboarded: true,
    plan: "pro",
    profile: null,
    cv: null,
    linkedin: null,
  });
  const otherCookie = sessionCookie(other);
  const stolen = await fetch(`${BASE}/analyze?lead=${lead.id}`, {
    headers: { Cookie: otherCookie },
  });
  const stolenHtml = await stolen.text();
  check(
    "another account cannot open your lead",
    !stolenHtml.includes("8+ years running production distributed systems"),
  );

  /* ------------------------------------------------------------- settings --- */

  console.log("\nSETTINGS\n" + "=".repeat(70));

  const consent = await issueDeviceConsent(userId, "Chrome on macOS");
  await exchangeDeviceCode(consent.exchangeCode);

  const settings = await page("/settings");
  check("settings renders", settings.status === 200);
  check("it has a connected-browsers section", settings.html.includes("Connected browsers"));
  check("it names the device", settings.html.includes("Chrome on macOS"));
  check("it offers to disconnect", settings.html.includes("Disconnect"));

  /* -------------------------------------------------------------- consent --- */

  console.log("\nCONSENT PAGE\n" + "=".repeat(70));

  const good = await page(
    `/extension/connect?redirect_uri=${encodeURIComponent(`https://${EXTENSION_ID}.chromiumapp.org/`)}&state=abc`,
  );
  check("a valid consent request renders", good.status === 200);
  check("it names what is granted", good.html.includes("Send the job page"));
  check("it names what is not granted", good.html.includes("Read any page on its own"));
  check("it offers to connect", good.html.includes("Connect"));

  const hostile = await page(
    `/extension/connect?redirect_uri=${encodeURIComponent("https://evil.example/")}&state=abc`,
  );
  check(
    "a hostile redirect is refused",
    hostile.status === 200 && hostile.html.includes("opened incorrectly"),
    "and refused by rendering, never by redirecting to it",
  );
  check(
    "no connect button is offered for a bad redirect",
    !hostile.html.includes("Connect to HireLens") &&
      !hostile.html.includes("What it can"),
  );

  const anonymous = await fetch(
    `${BASE}/extension/connect?redirect_uri=${encodeURIComponent(`https://${EXTENSION_ID}.chromiumapp.org/`)}`,
    { redirect: "manual" },
  );
  check(
    "a signed-out visitor is sent to sign in",
    anonymous.status === 307 || anonymous.status === 302,
    `got ${anonymous.status}`,
  );

  /* ------------------------------------------------------------- discovery --- */

  console.log("\nWATCHED COMPANIES\n" + "=".repeat(70));

  const { addSearch } = await import("../src/lib/db/store");
  await addSearch(userId, "GitLab", ["security"]);

  const withWatch = await page("/inbox");
  check("the inbox lists the watched company", withWatch.html.includes("GitLab"));
  check(
    "it offers to watch another",
    withWatch.html.includes("Watch a company"),
  );
  check(
    "it names the sources it reads, so nobody has to guess",
    withWatch.html.includes("Greenhouse") &&
      withWatch.html.includes("Lever") &&
      withWatch.html.includes("Ashby"),
  );
  check(
    "a watched company can be removed",
    withWatch.html.includes("Remove"),
  );

  /* -------------------------------------------------------------- linkedin --- */

  console.log("\nLINKEDIN IMPORT\n" + "=".repeat(70));

  /* Something unmistakable, so a leak from a skipped file cannot hide. */
  const secret = `PRIVATE-${randomBytes(8).toString("hex")}`;
  const zip = zipSync({
    "Positions.csv": strToU8(
      "Company Name,Title,Description,Location,Started On,Finished On\n" +
        "Halden Systems,Principal Engineer,Ran the platform group.,Oslo,Feb 2016,Aug 2019\n",
    ),
    "Skills.csv": strToU8("Name\nTerraform\nGraphQL\n"),
    "Profile.csv": strToU8("First Name,Last Name\nAlex,Rivera\n"),
    "Connections.csv": strToU8(`First Name,Company\n${secret},Acme\n`),
    "messages.csv": strToU8(`CONVERSATION ID,CONTENT\n1,${secret}\n`),
  });

  const noFile = await fetch(`${BASE}/api/linkedin`, {
    method: "POST",
    headers: { Cookie: cookie },
    body: new FormData(),
  });
  check("an upload with no file is refused", noFile.status === 400);

  const notZip = new FormData();
  notZip.append("archive", new File(["hello"], "cv.txt", { type: "text/plain" }));
  const wrongType = await fetch(`${BASE}/api/linkedin`, {
    method: "POST",
    headers: { Cookie: cookie },
    body: notZip,
  });
  check("a non-zip upload is refused", wrongType.status === 415);

  const signedOut = new FormData();
  signedOut.append("archive", new File([zip], "export.zip", { type: "application/zip" }));
  const anon = await fetch(`${BASE}/api/linkedin`, { method: "POST", body: signedOut });
  check("an anonymous upload is refused", anon.status === 401);

  const body = new FormData();
  body.append("archive", new File([zip], "export.zip", { type: "application/zip" }));
  const upload = await fetch(`${BASE}/api/linkedin`, {
    method: "POST",
    headers: { Cookie: cookie },
    body,
  });
  const imported = (await upload.json()) as {
    profile?: { positions: number; skills: number; skipped: string[] };
    diff?: { newRoles: unknown[]; newSkills: string[]; linkedInYears: number };
  };
  const importedRaw = JSON.stringify(imported);

  check("a real archive imports", upload.status === 200);
  check("it reads the position", imported.profile?.positions === 1);
  check("it reads the skills", imported.profile?.skills === 2);
  check(
    "it reports the files it did not open",
    Boolean(imported.profile?.skipped.includes("messages.csv")),
  );
  check(
    "nothing from those files reaches the response",
    !importedRaw.includes(secret),
    "connections and messages must never leave the archive",
  );
  check(
    "the comparison finds the role the CV lacks",
    imported.diff?.newRoles.length === 1,
  );
  check(
    "and the skills it lacks",
    Boolean(imported.diff?.newSkills.includes("GraphQL")),
    /* Not Terraform: the fixture CV already lists it, so the diff is right to
       leave it out. GraphQL is the one that CV genuinely lacks. */
  );

  const profilePage = await page("/profile");
  check("the profile page renders the comparison", profilePage.status === 200);
  check(
    "it names the role that would be added",
    profilePage.html.includes("Halden Systems"),
  );
  check(
    "it offers the merge",
    profilePage.html.includes("Add to my CV"),
  );
  check(
    "nothing private is rendered on the page",
    !profilePage.html.includes(secret),
  );

  /* --------------------------------------------------------------- cleanup --- */

  await deleteAccount(userId);
  await deleteAccount(other);

  console.log("\n" + "=".repeat(70));
  console.log(`${pass} passed, ${fail} failed`);
  if (failures.length) {
    console.log("\nFailures:");
    for (const f of failures) console.log(`  - ${f}`);
    process.exit(1);
  }
  console.log("All page checks passed.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
