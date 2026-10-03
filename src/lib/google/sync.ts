import "server-only";
import { randomBytes } from "node:crypto";
import {
  connectionSecrets,
  deleteCalendarEventByProviderId,
  dueConnections,
  enqueueJob,
  listApplications,
  markConnectionNeedsReauth,
  markConnectionSynced,
  saveConnection,
  upsertCalendarEvent,
} from "@/lib/db/store";
import { registerHandler } from "@/lib/jobs/runner";
import {
  CalendarError,
  attendeeDomains,
  classify,
  conferencingUrl,
  listEvents,
  type GoogleEvent,
} from "@/lib/google/calendar";
import { GoogleAuthError, googleConfig, refreshAccessToken } from "@/lib/google/oauth";
import type { Application, CalendarEvent } from "@/lib/types";

/**
 * Keeping a connected calendar in step, and guessing what each interview is for.
 *
 * ## What is written, and what is not
 *
 * The sync reads the calendar and keeps only events that classify as
 * interviews. Everything else is dropped in memory. That is the whole privacy
 * argument for the feature and it is enforced here, in one place, rather than
 * being a property of how carefully the rest of the code behaves.
 *
 * ## Matching suggests; it never decides
 *
 * A confirmed match writes into the application's timeline and next action —
 * the person's own record of their job search. Getting that wrong silently is
 * worse than not guessing at all, so every match lands as `suggested` and waits
 * for a click. `matchConfidence` and the reasons behind it are shown, not used
 * to skip the question.
 */

/** Refresh this far before expiry, so a long sync cannot age out mid-run. */
const REFRESH_MARGIN_MS = 2 * 60 * 1000;

function newId(prefix: string): string {
  return `${prefix}_${randomBytes(9).toString("base64url")}`;
}

/* --------------------------------------------------------------- tokens --- */

/**
 * A usable access token, refreshing if the stored one is close to expiry.
 *
 * Returns null when the connection cannot be revived — a dead refresh token, a
 * record that will not decrypt. The caller's job is then to mark the connection
 * as needing re-authorisation, not to retry: no amount of retrying fixes a
 * grant the user revoked in their Google account.
 */
export async function usableAccessToken(userId: string): Promise<string | null> {
  const config = googleConfig();
  if (!config) return null;

  const found = await connectionSecrets(userId, "google");
  if (!found) return null;

  const { connection, secrets } = found;
  if (connection.status === "revoked") return null;

  const stillGood =
    secrets.accessToken &&
    connection.expiresAt &&
    Date.parse(connection.expiresAt) - REFRESH_MARGIN_MS > Date.now();

  if (stillGood) return secrets.accessToken;

  if (!secrets.refreshToken) return null;

  try {
    const refreshed = await refreshAccessToken(config, secrets.refreshToken);
    await saveConnection({
      userId,
      provider: "google",
      providerAccountId: connection.providerAccountId,
      scopes: refreshed.scopes,
      accessToken: refreshed.accessToken,
      refreshToken: refreshed.refreshToken,
      expiresAt: refreshed.expiresAt,
      data: connection.data,
    });
    return refreshed.accessToken;
  } catch (error) {
    if (error instanceof GoogleAuthError) return null;
    throw error;
  }
}

/* -------------------------------------------------------------- matching --- */

function normalise(value: string): string {
  return value
    .toLowerCase()
    .replace(/\b(inc|ltd|limited|llc|gmbh|plc|corp|corporation)\b\.?/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export interface Suggestion {
  applicationId: string | null;
  confidence: number;
  reasons: string[];
}

/**
 * Which application is this interview probably for?
 *
 * Three signals, in the order they deserve trust:
 *
 *   1. **An attendee's email domain matches the company.** Nearly conclusive —
 *      the company invited them from its own domain.
 *   2. **The company name appears in the title.** Strong, and the common case:
 *      "Interview — Monzo".
 *   3. **The role title appears.** Weak on its own, useful as a tie-break.
 *
 * Only applications already in flight are considered. Matching an interview to
 * something the person marked rejected six months ago would be worse than
 * leaving it unmatched.
 */
export function suggestApplication(
  event: { summary: string | null; domains: string[] },
  applications: Application[],
): Suggestion {
  const open = applications.filter(
    (application) => application.stage !== "rejected" && application.stage !== "offer",
  );
  if (!open.length) return { applicationId: null, confidence: 0, reasons: [] };

  const haystack = normalise(event.summary ?? "");
  let best: Suggestion = { applicationId: null, confidence: 0, reasons: [] };

  for (const application of open) {
    const company = normalise(application.company);
    if (!company) continue;

    let score = 0;
    const reasons: string[] = [];

    const squashed = company.replace(/\s+/g, "");
    if (
      event.domains.some((domain) => {
        const host = domain.split(".")[0];
        return host === squashed || host.includes(squashed) || squashed.includes(host);
      })
    ) {
      score += 0.6;
      reasons.push(`Someone from a ${application.company} address is on the invitation.`);
    }

    if (haystack.includes(company)) {
      score += 0.35;
      reasons.push(`“${application.company}” appears in the event title.`);
    }

    const role = normalise(application.role);
    if (role && role.length > 4 && haystack.includes(role)) {
      score += 0.15;
      reasons.push(`The role “${application.role}” appears in the title.`);
    }

    if (score > best.confidence) {
      best = {
        applicationId: application.id,
        confidence: Math.min(1, Math.round(score * 100) / 100),
        reasons,
      };
    }
  }

  /* Below this it is a coincidence, and offering it would train people to
     dismiss the suggestions without reading them. */
  return best.confidence >= 0.35 ? best : { applicationId: null, confidence: 0, reasons: [] };
}

/* ------------------------------------------------------------------ sync --- */

export interface SyncOutcome {
  scanned: number;
  interviews: number;
  removed: number;
  error: string | null;
  needsReauth: boolean;
}

export async function syncCalendar(userId: string): Promise<SyncOutcome> {
  const empty: SyncOutcome = {
    scanned: 0,
    interviews: 0,
    removed: 0,
    error: null,
    needsReauth: false,
  };

  const found = await connectionSecrets(userId, "google");
  if (!found) return { ...empty, error: "No calendar is connected." };

  const accessToken = await usableAccessToken(userId);
  if (!accessToken) {
    await markConnectionNeedsReauth(userId, "google");
    return {
      ...empty,
      error: "Google has ended this connection.",
      needsReauth: true,
    };
  }

  const ownDomain =
    typeof found.connection.data.email === "string" &&
    found.connection.data.email.includes("@")
      ? found.connection.data.email.split("@")[1].toLowerCase()
      : null;

  let page;
  try {
    page = await listEvents(accessToken, found.connection.syncCursor);
  } catch (error) {
    if (error instanceof CalendarError && error.syncTokenExpired) {
      /* Documented behaviour: drop the token and read the window again. */
      page = await listEvents(accessToken, null);
    } else if (error instanceof CalendarError && error.unauthorised) {
      await markConnectionNeedsReauth(userId, "google");
      return { ...empty, error: "Access to the calendar was refused.", needsReauth: true };
    } else {
      return {
        ...empty,
        error: error instanceof Error ? error.message : "The calendar could not be read.",
      };
    }
  }

  const applications = await listApplications(userId);
  let interviews = 0;
  let removed = 0;

  for (const event of page.events) {
    /*
     * A cancelled event arrives in an incremental sync as a tombstone. If it
     * was an interview we stored, it has to go — a prep brief for a meeting
     * that was called off is worse than no prep brief.
     */
    if (event.status === "cancelled") {
      if (await deleteCalendarEventByProviderId(found.connection.id, event.id)) removed += 1;
      continue;
    }

    const stored = await considerEvent(
      userId,
      found.connection.id,
      event,
      ownDomain,
      applications,
    );
    if (stored) interviews += 1;
  }

  await markConnectionSynced(userId, "google", page.nextSyncToken);

  return { scanned: page.events.length, interviews, removed, error: null, needsReauth: false };
}

/** Classify one event and store it only if it is an interview. */
async function considerEvent(
  userId: string,
  connectionId: string,
  event: GoogleEvent,
  ownDomain: string | null,
  applications: Application[],
): Promise<CalendarEvent | null> {
  const startsAt = event.start?.dateTime ?? event.start?.date ?? null;
  if (!startsAt) return null;

  const { external } = attendeeDomains(event, ownDomain);
  const verdict = classify(
    event,
    ownDomain,
    external,
    applications
      .filter((a) => a.stage !== "rejected")
      .map((a) => a.company),
  );
  if (!verdict.isInterview) return null;

  const suggestion = suggestApplication(
    { summary: event.summary ?? null, domains: external },
    applications,
  );

  return upsertCalendarEvent({
    id: newId("cal"),
    userId,
    connectionId,
    providerEventId: event.id,
    startsAt: new Date(startsAt).toISOString(),
    endsAt: event.end?.dateTime ?? event.end?.date
      ? new Date(event.end.dateTime ?? event.end.date!).toISOString()
      : null,
    summary: event.summary ?? null,
    conferencingUrl: conferencingUrl(event),
    applicationId: suggestion.applicationId,
    matchState: "suggested",
    matchConfidence: suggestion.confidence || verdict.confidence,
    updatedAt: new Date().toISOString(),
    data: {
      domains: external,
      location: event.location ?? null,
      reasons: [...verdict.reasons, ...suggestion.reasons],
    },
  });
}

/** How often a connected calendar is re-read. */
const SYNC_INTERVAL_MS = 6 * 60 * 60 * 1000;

/** Calendars read per sweep. Small, because each one is a Google request. */
const SWEEP_LIMIT = 25;

/**
 * Queue a sync for every calendar that is due.
 *
 * Called from the cron route beside `sweepDiscovery`. Driving it from the
 * connection's own `lastSyncAt` rather than from a chain of self-rescheduling
 * jobs means a calendar that failed permanently is picked up again on the next
 * sweep instead of going quiet forever.
 */
export async function sweepCalendars(): Promise<number> {
  const due = await dueConnections("google", new Date(Date.now() - SYNC_INTERVAL_MS), SWEEP_LIMIT);

  for (const connection of due) {
    await enqueueJob("calendar.sync", connection.userId, {});
    /*
     * Stamp the sync time before the job runs, for the same reason discovery
     * advances its schedule in the sweep: otherwise a calendar whose sync keeps
     * failing stays due and is re-enqueued on every single sweep.
     */
    await markConnectionSynced(connection.userId, "google", connection.syncCursor);
  }

  return due.length;
}

registerHandler("calendar.sync", async (job) => {
  if (!job.userId) return;
  const outcome = await syncCalendar(job.userId);
  /*
   * A sync that needs re-authorisation is not retried. The connection has
   * already been marked, the user has to act, and a queue that keeps asking
   * Google for a grant that was revoked is a queue making pointless requests
   * until it exhausts its attempts.
   */
  if (outcome.error && !outcome.needsReauth) throw new Error(outcome.error);
});
