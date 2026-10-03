import "server-only";

/**
 * Reading events, and deciding which of them are interviews.
 *
 * ## Incremental sync
 *
 * The first call asks for a window; every call after it sends the `syncToken`
 * Google returned last time and gets back only what changed. That is the
 * difference between reading a calendar once a day and reading it again every
 * day forever.
 *
 * A token can expire — Google returns 410 when it does, and the documented
 * response is to throw the token away and do a full read. That is handled
 * rather than left to fail, because a 410 six weeks after launch is exactly the
 * kind of bug that never appears in testing.
 */

const CALENDAR_ENDPOINT =
  "https://www.googleapis.com/calendar/v3/calendars/primary/events";
const TIMEOUT_MS = 20_000;

/** How far ahead a first sync looks. Interviews are not booked a year out. */
export const SYNC_WINDOW_DAYS = 90;

export class CalendarError extends Error {
  constructor(
    message: string,
    /** The sync token was rejected; the caller must do a full read. */
    readonly syncTokenExpired = false,
    /** The grant is gone; the caller must ask the user to reconnect. */
    readonly unauthorised = false,
  ) {
    super(message);
    this.name = "CalendarError";
  }
}

export interface GoogleEvent {
  id: string;
  status?: string;
  summary?: string;
  description?: string;
  location?: string;
  hangoutLink?: string;
  htmlLink?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
  attendees?: { email?: string; self?: boolean; responseStatus?: string }[];
  organizer?: { email?: string; self?: boolean };
  conferenceData?: { entryPoints?: { entryPointType?: string; uri?: string }[] };
}

export interface EventPage {
  events: GoogleEvent[];
  nextSyncToken: string | null;
}

/**
 * Read one page-set of events.
 *
 * Pages are followed internally up to a bound, because a caller that has to
 * loop is a caller that will forget to. The bound exists so a calendar with
 * tens of thousands of events cannot hold a worker open indefinitely.
 */
export async function listEvents(
  accessToken: string,
  syncToken: string | null,
): Promise<EventPage> {
  const events: GoogleEvent[] = [];
  let pageToken: string | null = null;
  let nextSyncToken: string | null = null;

  for (let page = 0; page < 10; page++) {
    const url = new URL(CALENDAR_ENDPOINT);
    url.searchParams.set("maxResults", "250");
    /* Recurring events are expanded, so a weekly slot that happens to be an
       interview is seen as the instance it is rather than as a rule. */
    url.searchParams.set("singleEvents", "true");

    if (syncToken) {
      url.searchParams.set("syncToken", syncToken);
    } else {
      url.searchParams.set("timeMin", new Date().toISOString());
      url.searchParams.set(
        "timeMax",
        new Date(Date.now() + SYNC_WINDOW_DAYS * 86_400_000).toISOString(),
      );
      url.searchParams.set("orderBy", "startTime");
    }
    if (pageToken) url.searchParams.set("pageToken", pageToken);

    let response: Response;
    try {
      response = await fetch(url, {
        headers: { authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new CalendarError("Google Calendar could not be reached.");
    }

    if (response.status === 410) {
      throw new CalendarError("The sync token has expired.", true, false);
    }
    if (response.status === 401 || response.status === 403) {
      throw new CalendarError("Access to the calendar was refused.", false, true);
    }
    if (!response.ok) {
      throw new CalendarError(`Google Calendar answered ${response.status}.`);
    }

    const payload = (await response.json()) as {
      items?: GoogleEvent[];
      nextPageToken?: string;
      nextSyncToken?: string;
    };

    events.push(...(payload.items ?? []));
    nextSyncToken = payload.nextSyncToken ?? nextSyncToken;
    pageToken = payload.nextPageToken ?? null;
    if (!pageToken) break;
  }

  return { events, nextSyncToken };
}

/* ------------------------------------------------------- classification --- */

/**
 * Words that make an event an interview.
 *
 * Deliberately a short, boring list. The alternative — asking a model whether
 * each of somebody's calendar entries is an interview — would mean sending
 * their entire calendar to a model provider, which is a far larger promise than
 * this feature is worth. A word list runs locally and can be read by the person
 * whose calendar it is.
 */
const STRONG = [
  "interview",
  "screening",
  "screen call",
  "technical screen",
  "hiring manager",
  "onsite",
  "on-site loop",
  "final round",
  "panel",
  "take-home review",
  "system design round",
  "coding round",
  "culture fit",
];

/** Enough on their own only when something else agrees. */
const WEAK = ["chat with", "intro call", "meet the team", "recruiter", "talent"];

/** Words that rule an event out even when a weak signal matched. */
const EXCLUDE = [
  "1:1",
  "standup",
  "stand-up",
  "retro",
  "sprint",
  "all hands",
  "all-hands",
  "lunch",
  "dentist",
  "doctor",
  "holiday",
  "pto",
  "birthday",
  "focus time",
  "no meetings",
  "out of office",
];

export interface Classification {
  isInterview: boolean;
  confidence: number;
  /** Plain-language reasons, shown to the user rather than kept internal. */
  reasons: string[];
}

/**
 * Does this look like a job interview?
 *
 * Errs toward *not* storing. A missed interview costs someone a suggestion they
 * can add by hand; a false positive means an unrelated private event was
 * written into this database, and the whole privacy argument for this feature
 * is that it keeps only interviews.
 */
export function classify(
  event: GoogleEvent,
  ownDomain: string | null,
  externalDomains: string[],
  /**
   * Companies the person has actually applied to.
   *
   * The signal that makes the difference between recall and privacy. Without
   * it, "Chat with Sarah" plus an outside attendee scores 0.45 and is dropped —
   * which is right for a sales call and wrong for a recruiter screen, and
   * nothing in the event distinguishes the two.
   *
   * With it, a title naming a company the person is mid-application with is
   * strong evidence, because that coincidence does not happen by accident. It
   * raises the hit rate on real interviews without lowering the bar for
   * unrelated meetings — which is the trade the threshold alone cannot make.
   */
  knownCompanies: string[] = [],
): Classification {
  const haystack = `${event.summary ?? ""} ${event.description ?? ""}`.toLowerCase();
  if (!haystack.trim()) return { isInterview: false, confidence: 0, reasons: [] };

  if (EXCLUDE.some((word) => haystack.includes(word))) {
    return { isInterview: false, confidence: 0, reasons: [] };
  }

  const reasons: string[] = [];
  let score = 0;

  const strong = STRONG.find((word) => haystack.includes(word));
  if (strong) {
    score += 0.6;
    reasons.push(`The title or notes mention “${strong}”.`);
  }

  const weak = WEAK.find((word) => haystack.includes(word));
  if (weak) {
    score += 0.2;
    reasons.push(`The title or notes mention “${weak}”.`);
  }

  /*
   * An outside organiser is a strong structural signal: an interview is, by
   * definition, a meeting with a company you do not work for.
   */
  if (externalDomains.length && ownDomain) {
    score += 0.25;
    reasons.push(
      `Someone from ${externalDomains.slice(0, 2).join(" and ")} is on the invitation.`,
    );
  }

  /* A company you are mid-application with, named in the event. */
  const applied = knownCompanies.find((company) => {
    const needle = company.trim().toLowerCase();
    return needle.length > 2 && haystack.includes(needle);
  });
  if (applied) {
    score += 0.4;
    reasons.push(`You have an open application at ${applied}.`);
  }

  return {
    isInterview: score >= 0.6,
    confidence: Math.min(1, Math.round(score * 100) / 100),
    reasons,
  };
}

/**
 * Attendee domains, with the user's own removed.
 *
 * Domains rather than addresses: `acme.com` is what matching needs, and
 * `alex@acme.com` is a person's contact details that this product has no reason
 * to hold. See the note on `CalendarEvent`.
 */
export function attendeeDomains(
  event: GoogleEvent,
  ownDomain: string | null,
): { own: string | null; external: string[] } {
  const domains = new Set<string>();
  const all = [...(event.attendees ?? []), event.organizer].filter(Boolean);

  for (const person of all) {
    const email = person?.email;
    if (!email || !email.includes("@")) continue;
    const domain = email.split("@")[1]?.toLowerCase();
    /* Google's own generated addresses for rooms and resources. */
    if (!domain || domain.endsWith("calendar.google.com") || domain.endsWith("resource.calendar.google.com")) {
      continue;
    }
    domains.add(domain);
  }

  const external = [...domains].filter((domain) => domain !== ownDomain);
  return { own: ownDomain, external };
}

/** Meet, Zoom or Teams — whichever the invitation carries. */
export function conferencingUrl(event: GoogleEvent): string | null {
  if (event.hangoutLink) return event.hangoutLink;

  const entry = event.conferenceData?.entryPoints?.find(
    (point) => point.entryPointType === "video" && point.uri,
  );
  if (entry?.uri) return entry.uri;

  const text = `${event.location ?? ""} ${event.description ?? ""}`;
  const match = /https:\/\/[^\s<>"]*(zoom\.us|teams\.microsoft\.com|meet\.google\.com)[^\s<>"]*/i.exec(
    text,
  );
  return match ? match[0] : null;
}
