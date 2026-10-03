import Link from "next/link";
import { CalendarClock, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/primitives";
import { employerName, type Application, type CalendarEvent } from "@/lib/types";
import { confirmMatch, dismissMatch } from "@/app/(app)/dashboard/interview-actions";

/**
 * Interviews found on the calendar, and the preparation each one leads to.
 *
 * ## Two states, and the difference between them is a click
 *
 * A **suggested** match shows what we think it is and why, and asks. A
 * **confirmed** one shows the preparation. Nothing crosses that line on its
 * own, because confirming writes a timeline entry and a next action onto
 * somebody's own record of their job search.
 *
 * The reasons are shown rather than a bare percentage. "Someone from a
 * monzo.com address is on the invitation" is something a person can check in a
 * second; "84% confident" is something they can only take on faith.
 *
 * ## Why this lives on the dashboard
 *
 * The dashboard already answers "what should I do now?". An interview on
 * Thursday is the most complete answer that question can have, so it belongs
 * here rather than behind a Calendar tab nobody would open.
 */
export function UpcomingInterviews({
  events,
  applications,
}: {
  events: CalendarEvent[];
  applications: Application[];
}) {
  const relevant = events.filter((event) => event.matchState !== "ignored");
  if (!relevant.length) return null;

  const byId = new Map(applications.map((application) => [application.id, application]));

  return (
    <section>
      <div className="mb-4 flex items-center gap-2.5">
        <CalendarClock className="size-4 text-ink-muted" aria-hidden />
        <h2 className="display text-h3 text-ink-strong">Coming up</h2>
      </div>

      <div className="space-y-3">
        {relevant.slice(0, 4).map((event) => (
          <InterviewRow
            key={event.id}
            event={event}
            application={event.applicationId ? byId.get(event.applicationId) : undefined}
            applications={applications}
          />
        ))}
      </div>
    </section>
  );
}

function InterviewRow({
  event,
  application,
  applications,
}: {
  event: CalendarEvent;
  application: Application | undefined;
  applications: Application[];
}) {
  const when = new Date(event.startsAt);
  // Server component: rendered once per request, so the clock is read once.
  // eslint-disable-next-line react-hooks/purity
  const days = Math.round((when.getTime() - Date.now()) / 86_400_000);
  const confirmed = event.matchState === "confirmed" && application;

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1">
          <p className="display text-h3 leading-snug text-ink-strong">
            {event.summary?.trim() || "Interview"}
          </p>
          <p className="mt-1 text-body text-ink-muted">
            {when.toLocaleString(undefined, {
              weekday: "long",
              day: "numeric",
              month: "long",
              hour: "numeric",
              minute: "2-digit",
            })}
          </p>
        </div>
        <Badge tone={days <= 2 ? "caution" : "outline"} className="shrink-0">
          {days <= 0 ? "Today" : days === 1 ? "Tomorrow" : `In ${days} days`}
        </Badge>
      </div>

      {confirmed ? (
        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
          <Button asChild size="sm" className="group">
            <Link
              href={
                application.analysisId
                  ? `/analysis/${application.analysisId}/interview`
                  : `/applications/${application.id}`
              }
            >
              Prepare for {employerName(application.company, "this interview")}
            </Link>
          </Button>
          {event.conferencingUrl ? (
            <a
              href={event.conferencingUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center gap-1.5 text-caption text-ink-muted underline-offset-2 hover:text-ink hover:underline"
            >
              <Video className="size-3.5" aria-hidden />
              Join
            </a>
          ) : null}
        </div>
      ) : (
        <div className="mt-4">
          {/*
            The reasons, in the user's words.

            A confidence figure alone asks somebody to trust an inference they
            cannot inspect. "Someone from a monzo.com address is on the
            invitation" can be checked in a second, which is the difference
            between a suggestion and a guess.
          */}
          {event.data.reasons.length ? (
            <ul className="mb-3 space-y-1">
              {event.data.reasons.slice(0, 2).map((reason) => (
                <li key={reason} className="text-caption leading-relaxed text-ink-subtle">
                  {reason}
                </li>
              ))}
            </ul>
          ) : null}

          {application ? (
            <form action={confirmMatch} className="flex flex-wrap items-center gap-2">
              <input type="hidden" name="eventId" value={event.id} />
              <input type="hidden" name="applicationId" value={application.id} />
              <span className="text-body text-ink">
                Is this your {application.company} interview?
              </span>
              <Button type="submit" size="sm">
                Yes, link it
              </Button>
            </form>
          ) : applications.length ? (
            <form action={confirmMatch} className="flex flex-wrap items-end gap-2">
              <input type="hidden" name="eventId" value={event.id} />
              <label className="text-caption text-ink-muted">
                <span className="mb-1.5 block">Which application is this for?</span>
                <select
                  name="applicationId"
                  required
                  className="h-9 rounded-lg border border-line bg-surface px-3 text-body text-ink"
                >
                  <option value="">Choose one…</option>
                  {applications.map((candidate) => (
                    <option key={candidate.id} value={candidate.id}>
                      {candidate.company} — {candidate.role}
                    </option>
                  ))}
                </select>
              </label>
              <Button type="submit" size="sm">
                Link it
              </Button>
            </form>
          ) : (
            <p className="text-caption text-ink-subtle">
              Analyse the job first and we can link this interview to it.
            </p>
          )}

          <form action={dismissMatch} className="mt-2">
            <input type="hidden" name="eventId" value={event.id} />
            <Button type="submit" size="sm" variant="ghost">
              Not an interview
            </Button>
          </form>
        </div>
      )}
    </Card>
  );
}
