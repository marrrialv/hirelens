/**
 * Google Calendar: classification, matching, state, and confirmation.
 *
 *   npx tsx --conditions=react-server tests/calendar-report.ts
 *
 * Runs entirely offline. Google's own endpoints are not called — what is under
 * test is every decision made *around* them, which is where all the behaviour
 * that matters lives:
 *
 *   - which events are considered interviews, and therefore which are the only
 *     ones ever written to the database;
 *   - that attendee addresses are reduced to domains before storage;
 *   - which application an interview is matched to, and that a match is only
 *     ever a suggestion until somebody confirms it;
 *   - that confirming writes the right things onto the application, and only
 *     moves the stage forward.
 *
 * The OAuth `state` check gets its own section because it is the one piece of
 * this feature where a mistake lets somebody attach *their* calendar to another
 * person's account.
 */

import { randomBytes } from "node:crypto";

process.env.TOKEN_ENCRYPTION_KEY ??= randomBytes(32).toString("hex");
process.env.HIRELENS_DEMO ??= "0";

import {
  attendeeDomains,
  classify,
  conferencingUrl,
  type GoogleEvent,
} from "../src/lib/google/calendar";
import { suggestApplication } from "../src/lib/google/sync";
import { signState, verifyState } from "../src/lib/google/state";
import {
  confirmInterviewMatch,
  deleteAccount,
  ignoreInterviewMatch,
  insertApplication,
  insertUser,
  findApplication,
  listUpcomingInterviews,
  upsertCalendarEvent,
} from "../src/lib/db/store";
import type { Application, CalendarEvent } from "../src/lib/types";

function event(partial: Partial<GoogleEvent>): GoogleEvent {
  return { id: `evt_${randomBytes(4).toString("hex")}`, ...partial };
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

  /* -------------------------------------------------------- classification --- */

  console.log("WHAT COUNTS AS AN INTERVIEW\n" + "=".repeat(70));

  const own = "gmail.com";

  check(
    "an event titled Interview is one",
    classify(event({ summary: "Interview — Monzo" }), own, ["monzo.com"]).isInterview,
  );
  check(
    "a technical screen is one",
    classify(event({ summary: "Technical screen with Acme" }), own, ["acme.com"])
      .isInterview,
  );
  check(
    "a final round is one",
    classify(event({ summary: "Final round — panel" }), own, []).isInterview,
  );

  check(
    "a standup is not",
    !classify(event({ summary: "Daily standup" }), own, ["work.com"]).isInterview,
  );
  check(
    "a dentist appointment is not",
    !classify(event({ summary: "Dentist" }), own, []).isInterview,
  );
  check(
    "a 1:1 is not, even with an outside domain present",
    !classify(event({ summary: "1:1 with Sam" }), own, ["acme.com"]).isInterview,
    "an exclusion must beat a structural signal",
  );
  check(
    "an untitled event is not",
    !classify(event({}), own, ["acme.com"]).isInterview,
    "erring toward not storing is the whole privacy argument",
  );
  check(
    "a vague chat with no outside attendee is not",
    !classify(event({ summary: "Intro call" }), own, []).isInterview,
    "a weak signal alone must not be enough",
  );
  check(
    "a vague chat with an unknown outside company is still not",
    !classify(event({ summary: "Intro call" }), own, ["stranger.com"]).isInterview,
    "could be a sales call; storing it would break the promise to keep only interviews",
  );
  check(
    "the same chat is, once it names a company you applied to",
    classify(event({ summary: "Intro call — Monzo" }), own, ["monzo.com"], ["Monzo"])
      .isInterview,
    "this is what buys recall on recruiter screens without lowering the bar",
  );
  check(
    "and the reason says why",
    classify(event({ summary: "Intro call — Monzo" }), own, ["monzo.com"], ["Monzo"])
      .reasons.some((r) => r.includes("open application")),
  );
  check(
    "a company you applied to is not enough on its own",
    !classify(event({ summary: "Monzo product launch" }), own, [], ["Monzo"]).isInterview,
    "0.4 alone stays under the bar",
  );
  check(
    "the reasons are in plain language",
    classify(event({ summary: "Interview — Monzo" }), own, ["monzo.com"]).reasons[0]?.includes(
      "interview",
    ) === true,
  );

  /* -------------------------------------------------------------- privacy --- */

  console.log("\nWHAT IS KEPT\n" + "=".repeat(70));

  const invited = event({
    summary: "Interview",
    attendees: [
      { email: "me@gmail.com", self: true },
      { email: "alex.rivera@monzo.com" },
      { email: "room-3@resource.calendar.google.com" },
    ],
    organizer: { email: "talent@monzo.com" },
  });
  const domains = attendeeDomains(invited, "gmail.com");

  check("attendee domains are extracted", domains.external.includes("monzo.com"));
  check(
    "no email address survives",
    !JSON.stringify(domains).includes("alex.rivera"),
    "addresses are contact details this product has no reason to hold",
  );
  check("the user's own domain is not external", !domains.external.includes("gmail.com"));
  check(
    "Google's room resources are ignored",
    !domains.external.some((d) => d.includes("resource.calendar.google.com")),
  );

  check(
    "a Meet link is found",
    conferencingUrl(event({ hangoutLink: "https://meet.google.com/abc-defg-hij" })) ===
      "https://meet.google.com/abc-defg-hij",
  );
  check(
    "a Zoom link in the description is found",
    conferencingUrl(event({ description: "Join https://acme.zoom.us/j/123 at 2pm" })) ===
      "https://acme.zoom.us/j/123",
  );
  check("no link is null, not an empty string", conferencingUrl(event({})) === null);

  /* ------------------------------------------------------------- matching --- */

  console.log("\nMATCHING TO AN APPLICATION\n" + "=".repeat(70));

  const base: Omit<Application, "id" | "company" | "role" | "stage"> = {
    userId: "u",
    analysisId: null,
    location: null,
    score: 70,
    appliedAt: null,
    updatedAt: new Date().toISOString(),
    nextAction: null,
    notes: "",
    timeline: [],
    sourceUrl: null,
  };
  const apps: Application[] = [
    { ...base, id: "app_monzo", company: "Monzo", role: "Backend Engineer", stage: "applied" },
    { ...base, id: "app_acme", company: "Acme Payments", role: "Staff Engineer", stage: "applied" },
    { ...base, id: "app_old", company: "Northgate", role: "Engineer", stage: "rejected" },
  ];

  check(
    "an email domain matches the company",
    suggestApplication({ summary: "Interview", domains: ["monzo.com"] }, apps)
      .applicationId === "app_monzo",
    "the strongest signal there is",
  );
  check(
    "the company name in the title matches",
    suggestApplication({ summary: "Chat with Acme Payments", domains: [] }, apps)
      .applicationId === "app_acme",
  );
  check(
    "an unrelated event matches nothing",
    suggestApplication({ summary: "Interview", domains: ["stranger.com"] }, apps)
      .applicationId === null,
    "a coincidence offered as a match trains people to ignore suggestions",
  );
  check(
    "a rejected application is never suggested",
    suggestApplication({ summary: "Interview with Northgate", domains: ["northgate.com"] }, apps)
      .applicationId === null,
    "matching to something closed six months ago is worse than not matching",
  );
  check(
    "the reasons explain the match",
    suggestApplication({ summary: "Interview", domains: ["monzo.com"] }, apps).reasons[0]?.includes(
      "Monzo",
    ) === true,
  );

  /* ----------------------------------------------------------- oauth state --- */

  console.log("\nOAUTH STATE\n" + "=".repeat(70));

  const good = signState("usr_a", "nonce", Date.now() + 60_000);
  check("a state we issued verifies", verifyState(good, "usr_a"));
  check(
    "it does not verify for a different account",
    !verifyState(good, "usr_b"),
    "this is what stops somebody attaching their calendar to another person's account",
  );
  check("an expired state is refused", !verifyState(signState("usr_a", "n", Date.now() - 1), "usr_a"));
  check("a tampered state is refused", !verifyState(`${good}x`, "usr_a"));
  check("nonsense is refused", !verifyState("not-a-state", "usr_a"));
  check(
    "two states differ",
    signState("usr_a", randomBytes(8).toString("hex"), Date.now() + 60_000) !== good,
  );

  /* --------------------------------------------------------- confirmation --- */

  console.log("\nCONFIRMING A MATCH\n" + "=".repeat(70));

  const userId = `usr_cal_${randomBytes(6).toString("hex")}`;
  await insertUser({
    id: userId,
    email: `${userId}@example.test`,
    name: "Calendar Test",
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
    const application = await insertApplication({
      ...base,
      userId,
      id: `app_${randomBytes(4).toString("hex")}`,
      company: "Monzo",
      role: "Backend Engineer",
      stage: "applied",
    });

    const startsAt = new Date(Date.now() + 3 * 86_400_000).toISOString();
    const stored = await upsertCalendarEvent({
      id: `cal_${randomBytes(4).toString("hex")}`,
      userId,
      connectionId: "con_test",
      providerEventId: "evt_1",
      startsAt,
      endsAt: null,
      summary: "Interview — Monzo",
      conferencingUrl: null,
      applicationId: application.id,
      matchState: "suggested",
      matchConfidence: 0.6,
      updatedAt: new Date().toISOString(),
      data: { domains: ["monzo.com"], location: null, reasons: [] },
    });

    check("a suggested interview is listed", (await listUpcomingInterviews(userId)).length === 1);
    check("it starts as a suggestion", stored.matchState === "suggested");

    const before = await findApplication(application.id, userId);
    check(
      "nothing is written to the application before confirmation",
      before?.timeline.length === 0 && before?.stage === "applied",
      "a sync must never move somebody's application on its own",
    );

    await confirmInterviewMatch(stored.id, userId, application.id);
    const after = await findApplication(application.id, userId);

    check("confirming advances the stage to interview", after?.stage === "interview");
    check(
      "it adds a timeline entry",
      after?.timeline.some((entry) => entry.label === "Interview scheduled") === true,
      "the timeline already existed; this is what makes it native rather than bolted on",
    );
    check(
      "it sets the next action",
      after?.nextAction?.includes("Monzo") === true,
    );

    /* Confirming again must not duplicate the entry. */
    await confirmInterviewMatch(stored.id, userId, application.id);
    const twice = await findApplication(application.id, userId);
    check(
      "confirming twice does not duplicate the timeline entry",
      twice?.timeline.filter((e) => e.label === "Interview scheduled").length === 1,
    );

    /* A later stage must not be dragged backwards. */
    await confirmInterviewMatch(stored.id, userId, application.id);
    const finalApp = await findApplication(application.id, userId);
    check("the stage is not moved backwards", finalApp?.stage === "interview");

    const other = `usr_cal_${randomBytes(6).toString("hex")}`;
    await insertUser({
      id: other,
      email: `${other}@example.test`,
      name: "Other",
      passwordHash: null,
      provider: "password",
      createdAt: new Date().toISOString(),
      onboarded: true,
      plan: "free",
      profile: null,
      cv: null,
      linkedin: null,
    });
    check(
      "another account cannot confirm your interview",
      (await confirmInterviewMatch(stored.id, other, application.id)) === null,
    );
    check(
      "and cannot see it",
      (await listUpcomingInterviews(other)).length === 0,
    );
    await deleteAccount(other);

    const ignored = await ignoreInterviewMatch(stored.id, userId);
    check("an interview can be dismissed", ignored?.matchState === "ignored");
    check("dismissing clears the link", ignored?.applicationId === null);

    /*
     * A re-sync must not undo a decision. Google sends the same event again
     * with refreshed times; the person's answer has to survive it.
     */
    const resynced = await upsertCalendarEvent({
      ...stored,
      summary: "Interview — Monzo (moved)",
      matchState: "suggested",
      applicationId: null,
      updatedAt: new Date().toISOString(),
    });
    check(
      "a re-sync refreshes the facts",
      resynced.summary === "Interview — Monzo (moved)",
    );
    check(
      "but does not reset the person's decision",
      resynced.matchState === "ignored",
      "their answer is theirs; only Google's facts are refreshed",
    );

    const cleared = await deleteAccount(userId);
    void cleared;
    check(
      "deleting the account removes the interviews",
      (await listUpcomingInterviews(userId)).length === 0,
    );
  } finally {
    await deleteAccount(userId).catch(() => undefined);
  }

  /* ---------------------------------------------------------------- done --- */

  console.log("\n" + "=".repeat(70));
  console.log(`${pass} passed, ${fail} failed`);
  if (failures.length) {
    console.log("\nFailures:");
    for (const f of failures) console.log(`  - ${f}`);
    process.exit(1);
  }
  console.log("All calendar checks passed.");
}

void (async () => {
  try {
    await main();
  } catch (error) {
    console.error(error);
    process.exit(1);
  }
})();

export type { CalendarEvent };
