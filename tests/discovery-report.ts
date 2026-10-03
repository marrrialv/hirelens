/**
 * Job discovery.
 *
 *   npx tsx --conditions=react-server tests/discovery-report.ts
 *
 * Two halves, and they fail for different reasons.
 *
 * The **offline** half covers everything that is our own logic: slug
 * generation, title matching, the schedule, and the entity decoding that cost
 * real debugging — Greenhouse serves its descriptions HTML-encoded twice.
 *
 * The **live** half actually calls Greenhouse, Lever and Ashby, and then drives
 * a whole poll through `pollSearch` against a real board: filtering, the cap,
 * the write into the inbox, and the deduplication on a second run. It is skipped
 * automatically when there is no network, because a test that fails on a train
 * teaches people to ignore it, and is opt-in via `--live`.
 * It exists because every one of those adapters is a guess about somebody
 * else's JSON until a real response has been read, and a silently-empty
 * normaliser is the exact failure it is there to catch.
 */

import { randomBytes } from "node:crypto";
import {
  candidateTokens,
  readBoard,
  type Posting,
} from "../src/lib/discovery/sources";
import { titleMatches } from "../src/lib/discovery/poll";
import { nextRunFor } from "../src/lib/db/store";
import { htmlToText } from "../src/lib/parsing/fetch-listing";

async function main() {
  let pass = 0;
  let fail = 0;
  let skipped = 0;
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
  function skip(name: string, why: string) {
    skipped++;
    console.log(`  SKIP  ${name} — ${why}`);
  }

  /* ---------------------------------------------------------------- slugs --- */

  console.log("BOARD SLUGS\n" + "=".repeat(70));

  check("a one-word company gives one slug", candidateTokens("Monzo")[0] === "monzo");
  const multi = candidateTokens("Match Group");
  check(
    "a two-word company is tried squashed and hyphenated",
    multi.includes("matchgroup") && multi.includes("match-group"),
    multi.join(", "),
  );
  check(
    "a legal suffix is dropped",
    candidateTokens("Acme Inc.").includes("acme"),
    candidateTokens("Acme Inc.").join(", "),
  );
  check("punctuation is stripped", candidateTokens("Ben & Jerry's").includes("benjerrys"));
  check("a one-character name yields nothing to try", candidateTokens("X").length === 0);

  /* -------------------------------------------------------------- matching --- */

  console.log("\nTITLE MATCHING\n" + "=".repeat(70));

  check("no keywords means everything matches", titleMatches("Warehouse Operative", []));
  check(
    "a matching keyword passes",
    titleMatches("Senior Backend Engineer", ["backend", "engineer"]),
  );
  check(
    "an unrelated title is filtered out",
    !titleMatches("Retail Assistant", ["backend", "engineer"]),
    "a 400-role board would otherwise bury the inbox",
  );
  check(
    "matching is case-insensitive",
    titleMatches("BACKEND ENGINEER", ["backend"]),
  );
  check(
    "a stretch role is not filtered on seniority",
    titleMatches("Staff Backend Engineer", ["backend", "engineer"]),
    "filtering on seniority would discard exactly the roles worth evaluating",
  );

  /* -------------------------------------------------------------- schedule --- */

  console.log("\nSCHEDULE\n" + "=".repeat(70));

  const from = new Date("2026-01-01T00:00:00.000Z");
  check(
    "daily schedules 24 hours out",
    nextRunFor("daily", from) === "2026-01-02T00:00:00.000Z",
  );
  check(
    "weekly schedules seven days out",
    nextRunFor("weekly", from) === "2026-01-08T00:00:00.000Z",
  );
  check(
    "paused schedules nothing at all",
    nextRunFor("paused", from) === null,
    "a paused search must leave the due index, not sit in it forever",
  );

  /* --------------------------------------------------------------- shapes --- */

  console.log("\nRESPONSE SHAPES\n" + "=".repeat(70));

  /*
   * Greenhouse serves its content HTML-entity-encoded, so a single decode pass
   * yields markup rather than text. This is the case that shipped a wall of
   * <div>s to the analyser before it was caught by reading a live response.
   */
  const doubled = "&lt;div&gt;&lt;p&gt;We need 5+ years of Go.&lt;/p&gt;&lt;/div&gt;";
  check(
    "one decode pass is not enough for Greenhouse",
    htmlToText(doubled).includes("<p>"),
    "this is why the adapter decodes twice",
  );
  check(
    "two passes give clean text",
    htmlToText(htmlToText(doubled)) === "We need 5+ years of Go.",
  );

  /* ------------------------------------------------------------------ live --- */

  console.log("\nLIVE BOARDS\n" + "=".repeat(70));

  /*
   * Live reads are opt-in via `--live`, not opt-out via an environment
   * variable.
   *
   * Two reasons. A default suite should not depend on three third-party APIs
   * being up — that makes a red run mean "somebody else deployed" as often as
   * "you broke something". And an env-var prefix (`DISCOVERY_LIVE=0 npm run`)
   * is bash syntax that npm hands to cmd on Windows, where it fails outright;
   * an argument works on every platform.
   */
  const wantLive = process.argv.includes("--live");
  let online = false;
  if (wantLive) {
    try {
      await fetch("https://boards-api.greenhouse.io/v1/boards/gitlab/jobs", {
        method: "HEAD",
        signal: AbortSignal.timeout(6000),
      });
      online = true;
    } catch {
      online = false;
    }
  }

  if (!wantLive) {
    skip("live board reads", "pass --live to read real boards");
  } else if (!online) {
    skip("live board reads", "no network");
  } else {
    const boards: [Parameters<typeof readBoard>[0], string][] = [
      ["greenhouse", "gitlab"],
      ["lever", "matchgroup"],
      ["ashby", "ashby"],
    ];

    /*
     * One retry, and a reachability failure is a skip rather than a failure.
     *
     * These three APIs rate-limit, and this file reads all of them in a few
     * seconds — the first run of it tripped Lever and Ashby into returning an
     * error page. That is not a defect in the adapter, and reporting it as one
     * would train people to ignore a red suite. A *shape* failure still fails,
     * because that is the thing this half exists to catch.
     */
    async function readTwice(
      source: Parameters<typeof readBoard>[0],
      token: string,
    ): Promise<{ postings: Posting[]; unreachable: string | null }> {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          return { postings: await readBoard(source, token), unreachable: null };
        } catch (e) {
          const message = e instanceof Error ? e.message : String(e);
          const notFound = (e as { notFound?: boolean }).notFound === true;
          /* A 404 is a real answer about a real board, so it is not a retry. */
          if (notFound) return { postings: [], unreachable: null };
          if (attempt === 1) return { postings: [], unreachable: message };
          await new Promise((resolve) => setTimeout(resolve, 2500));
        }
      }
      return { postings: [], unreachable: "unreachable" };
    }

    for (const [source, token] of boards) {
      const { postings, unreachable } = await readTwice(source, token);

      if (unreachable) {
        skip(`${source}: live shape`, unreachable);
        continue;
      }

      check(`${source}: it returns postings`, postings.length > 0);
      const sample = postings.find((p) => p.text.length > 400) ?? postings[0];
      if (!sample) continue;

      check(`${source}: every posting has an id, title and url`,
        postings.every((p) => Boolean(p.externalId && p.title && p.url)));
      check(
        `${source}: descriptions arrive as text, not markup`,
        !/<\/?(div|p|li|span)\b/i.test(sample.text),
        sample.text.slice(0, 80),
      );
      check(
        `${source}: a description is substantial enough to analyse`,
        sample.text.length > 400,
        `${sample.text.length} chars`,
      );
      check(
        `${source}: urls are absolute`,
        postings.every((p) => /^https?:\/\//.test(p.url)),
      );

      /* Lever's requirements live in `lists`, not in descriptionPlain. A run
         that imported only the description would score against no
         requirements at all. */
      if (source === "lever") {
        check(
          "lever: the requirement sections are included",
          sample.text.length > (600 as number),
          `${sample.text.length} chars — descriptionPlain alone is ~600`,
        );
      }
    }

    /* A slug nobody owns must be reported as "not here", not as an error —
       resolution relies on that distinction to keep trying other platforms. */
    let notFound: boolean | null = null;
    try {
      await readBoard("greenhouse", `nosuchcompany${randomBytes(4).toString("hex")}`);
      notFound = false;
    } catch (e) {
      const flagged = (e as { notFound?: boolean }).notFound;
      notFound = flagged === undefined ? null : flagged;
    }
    if (notFound === null) {
      skip("unknown board is reported as not-found", "greenhouse unreachable");
    } else {
      check("an unknown board is reported as not-found, so resolution keeps looking", notFound);
    }
  }

  /* ------------------------------------------------------------ full poll --- */

  console.log("\nA WHOLE POLL\n" + "=".repeat(70));

  if (!wantLive || !online) {
    skip("end-to-end poll", wantLive ? "no network" : "pass --live to read real boards");
  } else {
    const { insertUser, addSearch, findSearch, listLeads, deleteAccount } = await import(
      "../src/lib/db/store"
    );
    const { pollSearch } = await import("../src/lib/discovery/poll");

    const userId = `usr_disc_${randomBytes(6).toString("hex")}`;
    await insertUser({
      id: userId,
      email: `${userId}@example.test`,
      name: "Discovery Test",
      passwordHash: null,
      provider: "password",
      createdAt: new Date().toISOString(),
      onboarded: true,
      plan: "pro",
      profile: null,
      cv: null,
      linkedin: null,
    });

    try {
      /* A real board, and a keyword narrow enough that the cap is not what
         limits the result — otherwise "found" would prove nothing. */
      const search = await addSearch(userId, "GitLab", ["security"]);
      const first = await pollSearch((await findSearch(search.id, userId))!);

      check("a poll completes without error", first.error === null, first.error ?? "");
      check("it finds matching roles", first.found > 0, `found ${first.found}`);
      check("it writes them to the inbox", first.added > 0, `added ${first.added}`);

      const leads = await listLeads(userId, ["new"]);
      check("the leads are in the inbox", leads.length === first.added);
      check(
        "each lead carries the company being watched",
        leads.every((lead) => lead.company === "GitLab"),
      );
      check(
        "each lead carries a description long enough to analyse",
        leads.every((lead) => lead.data.text.length > 240),
      );
      check(
        "every lead's title matched the keyword",
        leads.every((lead) => /security/i.test(lead.role ?? "")),
        "the filter is what stops a 400-role board burying the inbox",
      );
      check(
        "the resolved board is remembered",
        (await findSearch(search.id, userId))?.query.boardToken === "gitlab",
        "so the next run is one request rather than a re-probe",
      );

      /* The whole point of content hashing: running again changes nothing. */
      const second = await pollSearch((await findSearch(search.id, userId))!);
      check("a second poll adds nothing", second.added === 0, `added ${second.added}`);
      check(
        "and the inbox has not grown",
        (await listLeads(userId, ["new"])).length === leads.length,
      );

      /* A company that is on none of the three platforms fails clearly. */
      const nowhere = await addSearch(
        userId,
        `Nonexistent${randomBytes(4).toString("hex")}`,
        [],
      );
      const missing = await pollSearch((await findSearch(nowhere.id, userId))!);
      check(
        "an unfindable company reports why, rather than failing silently",
        missing.error !== null && missing.added === 0,
        missing.error ?? "no error given",
      );
    } finally {
      await deleteAccount(userId);
    }
  }

  /* -------------------------------------------------------------- summary --- */

  console.log("\n" + "=".repeat(70));
  console.log(`${pass} passed, ${fail} failed, ${skipped} skipped`);
  if (failures.length) {
    console.log("\nFailures:");
    for (const f of failures) console.log(`  - ${f}`);
    process.exit(1);
  }
  console.log("All discovery checks passed.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
