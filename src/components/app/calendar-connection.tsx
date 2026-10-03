import { AlertCircle, Calendar, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/primitives";
import { formatDate } from "@/lib/utils";
import type { Connection } from "@/lib/types";
import {
  disconnectCalendar,
  syncCalendarNow,
} from "@/app/(app)/settings/calendar-actions";

/**
 * Connecting a Google Calendar, and saying plainly what that means.
 *
 * ## The limits are the interesting half
 *
 * A consent screen that says "allow access to your calendar" teaches people to
 * click through consent screens. What this lists instead is the two things that
 * make the permission narrow enough to accept: it is **read-only**, and only
 * events that look like interviews are ever stored. The rest of somebody's
 * calendar is read, classified in memory, and dropped.
 *
 * That second sentence is the one worth reading twice, and it is true because
 * of `syncCalendar`, not because of a promise on this page.
 */
export function CalendarConnection({
  connection,
  configured,
  status,
  upcoming,
}: {
  connection: Connection | null;
  /** Whether this deployment has Google credentials at all. */
  configured: boolean;
  /** The `?google=` outcome from the OAuth redirect, if any. */
  status: string | null;
  /** Interviews found so far — the evidence that it worked. */
  upcoming: number;
}) {
  if (!configured) {
    return (
      <div className="mt-5 rounded-xl border border-line bg-raised/60 px-5 py-5">
        <p className="text-body text-ink-strong">Calendar sync isn&rsquo;t set up yet.</p>
        <p className="mt-1 max-w-lg text-caption leading-relaxed text-ink-muted">
          This deployment has no Google credentials configured, so the connection
          can&rsquo;t be offered. Everything else on this page works normally.
        </p>
      </div>
    );
  }

  const problem = status && status !== "connected" ? MESSAGES[status] : null;

  return (
    <div className="mt-5">
      {problem ? (
        <div className="mb-4 flex items-start gap-2.5 rounded-xl bg-caution-soft px-4 py-3.5">
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-caution" aria-hidden />
          <p className="text-caption leading-relaxed text-ink">{problem}</p>
        </div>
      ) : null}

      {connection ? (
        <div className="rounded-xl border border-line px-5 py-5">
          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent/10 text-accent">
                  <Calendar className="size-4" aria-hidden />
                </span>
                <span className="text-body text-ink-strong">
                  {typeof connection.data.email === "string"
                    ? connection.data.email
                    : "Google Calendar"}
                </span>
                {connection.status === "needs_reauth" ? (
                  <Badge tone="caution">Reconnect needed</Badge>
                ) : (
                  <Badge tone="positive">Connected</Badge>
                )}
              </div>
              <p className="mt-1.5 pl-[42px] text-caption text-ink-subtle">
                {connection.status === "needs_reauth"
                  ? "Google ended this connection. Reconnect to keep finding interviews."
                  : connection.lastSyncAt
                    ? `Last checked ${formatDate(connection.lastSyncAt)} · ${upcoming} ${
                        upcoming === 1 ? "interview" : "interviews"
                      } found`
                    : "Checking your calendar now…"}
              </p>
            </div>

            <div className="flex items-center gap-1">
              {connection.status === "needs_reauth" ? (
                <Button asChild size="sm">
                  <a href="/api/integrations/google">Reconnect</a>
                </Button>
              ) : (
                <form action={syncCalendarNow}>
                  <Button type="submit" size="sm" variant="ghost">
                    Check now
                  </Button>
                </form>
              )}
              <form action={disconnectCalendar}>
                <Button type="submit" size="sm" variant="ghost">
                  Disconnect
                </Button>
              </form>
            </div>
          </div>

          <p className="mt-4 max-w-lg text-caption leading-relaxed text-ink-subtle">
            Disconnecting revokes our access at Google and deletes every interview
            we found. You can also remove it from your{" "}
            <a
              href="https://myaccount.google.com/permissions"
              target="_blank"
              rel="noreferrer noopener"
              className="underline underline-offset-2 hover:text-ink"
            >
              Google account permissions
            </a>
            .
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-line px-5 py-5">
          <p className="text-body text-ink-strong">
            Let your calendar start the preparation
          </p>
          <p className="mt-1 max-w-lg text-body leading-relaxed text-ink-muted">
            Connect Google Calendar and we&rsquo;ll spot interviews as they get
            booked, match them to the job you applied for, and put the
            preparation in front of you before the day.
          </p>

          <ul className="mt-4 space-y-2">
            <Grant>Read your calendar events, and nothing else</Grant>
            <Grant>Suggest which application each interview is for</Grant>
          </ul>

          <div className="mt-4 rounded-xl bg-raised/70 px-4 py-3.5">
            <p className="text-caption font-semibold text-ink-strong">
              What we don&rsquo;t do
            </p>
            <ul className="mt-2 space-y-1.5">
              <Limit>Change, add or delete anything on your calendar</Limit>
              <Limit>
                Store events that aren&rsquo;t interviews — the rest is read and
                discarded
              </Limit>
              <Limit>Keep attendees&rsquo; email addresses, only their domains</Limit>
              <Limit>Move an application forward without you confirming it</Limit>
            </ul>
          </div>

          <div className="mt-5">
            <Button asChild>
              <a href="/api/integrations/google">Connect Google Calendar</a>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

const MESSAGES: Record<string, string> = {
  declined: "You cancelled the Google sign-in. Nothing was connected.",
  failed: "Google couldn't complete the connection. Try again in a moment.",
  state_mismatch:
    "That connection attempt couldn't be verified, so it was refused. Start again from this page.",
  not_configured: "Calendar sync isn't configured on this deployment.",
  signed_out: "You were signed out during the connection. Sign in and try again.",
};

function Grant({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2.5">
      <Check className="mt-0.5 size-4 shrink-0 text-positive" aria-hidden />
      <span className="text-body leading-relaxed text-ink">{children}</span>
    </li>
  );
}

function Limit({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2.5">
      <X className="mt-0.5 size-3.5 shrink-0 text-ink-subtle" aria-hidden />
      <span className="text-caption leading-relaxed text-ink-muted">{children}</span>
    </li>
  );
}
