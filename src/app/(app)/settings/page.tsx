import type { Metadata } from "next";
import Link from "next/link";
import { requireUser, toPublicUser } from "@/lib/auth/session";
import {
  findConnection,
  listAnalyses,
  listApplications,
  listDevices,
  listUpcomingInterviews,
} from "@/lib/db/store";
import { googleConfig } from "@/lib/google/oauth";
import { Button } from "@/components/ui/button";
import { PageHeader, SectionHeading } from "@/components/ui/primitives";
import { DangerZone } from "@/components/app/danger-zone";
import { ConnectedDevices } from "@/components/app/connected-devices";
import { CalendarConnection } from "@/components/app/calendar-connection";
import { PlanControl } from "@/components/app/plan-control";
import { setPlan, proIsSelfServe } from "./plan-actions";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { deleteAccountAction } from "./actions";
import { formatDate } from "@/lib/utils";
import { isModelConfigured } from "@/lib/ai/provider";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ google?: string }>;
}) {
  const user = await requireUser();
  const publicUser = toPublicUser(user);
  const { google } = await searchParams;
  const [analyses, applications, devices, calendar, interviews] = await Promise.all([
    listAnalyses(user.id),
    listApplications(user.id),
    listDevices(user.id),
    findConnection(user.id, "google"),
    listUpcomingInterviews(user.id),
  ]);

  return (
    <div className="container max-w-3xl py-6 sm:py-12 lg:py-16">
      <PageHeader eyebrow="Account" title="Settings" description="Your account, your data, your rules." />

      {/* Every group on its own card: on the coloured ground, a bare list
          of rows reads as text that lost its box. */}
      {/* The stagger goes on the list, not the page: these two pages
          wrap their cards, so a `stagger` on the container would have had
          exactly two children to count — the heading and one box. */}
      <div className="stagger space-y-5">
        {/*
          Devices sit above the account details on purpose.

          This is the only page where a connected browser can be taken away, so
          it is the page someone arrives at when they want that done — usually
          in a hurry. Burying it under name, email and plan would put the
          urgent thing last.
        */}
        <section id="calendar" className="panel scroll-mt-24 p-6 sm:p-8">
          <SectionHeading
            title="Calendar"
            description="Find interviews as they're booked, and prepare before the day."
          />
          <CalendarConnection
            connection={calendar}
            configured={Boolean(googleConfig())}
            status={google ?? null}
            upcoming={interviews.length}
          />
        </section>

        <section id="devices" className="panel scroll-mt-24 p-6 sm:p-8">
          <SectionHeading
            title="Connected browsers"
            description="Browsers allowed to send job pages to your inbox."
          />
          <ConnectedDevices devices={devices} />
        </section>

        <section className="panel p-6 sm:p-8">
          <SectionHeading title="Account" />
          <div className="mt-5 divide-y divide-line">
            <SettingRow label="Name" value={user.name} />
            <SettingRow label="Email" value={user.email} />
            <SettingRow
              label="Sign-in method"
              value={
                user.provider === "google" ? "Google" : "Email and password"
              }
            />
            <SettingRow
              label="Member since"
              value={formatDate(user.createdAt)}
            />
          </div>
        </section>

        <section id="plan" className="panel scroll-mt-24 p-6 sm:p-8">
          <SectionHeading
            title="Plan"
            description="Change it whenever you like — nothing you've already analysed is lost either way."
          />
          <div className="mt-4">
            <PlanControl plan={user.plan} action={setPlan} selfServe={await proIsSelfServe()} />
          </div>
        </section>

        <section className="panel p-6 sm:p-8">
          <SectionHeading
            title="Appearance"
            description="Follows your operating system unless you choose otherwise."
          />
          <div className="mt-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-body font-semibold text-ink-strong">Theme</p>
                <p className="mt-0.5 text-body text-ink-muted">
                  Light, dark, or match your system setting.
                </p>
              </div>
              <ThemeToggle />
            </div>
          </div>
        </section>

        <section className="panel p-6 sm:p-8">
          <SectionHeading
            title="Your CV"
            description="Stored so we can analyse the jobs you choose against it."
          />
          <div className="mt-5">
            {publicUser.cv ? (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-body font-semibold text-ink">
                    {publicUser.cv.fileName}
                  </p>
                  <p className="mt-0.5 text-body text-ink-muted">
                    Uploaded {formatDate(publicUser.cv.uploadedAt)} &middot;{" "}
                    {publicUser.cv.totalYears} years detected
                  </p>
                </div>
                <Button asChild variant="secondary" size="sm">
                  <Link href="/profile">Manage</Link>
                </Button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <p className="text-body text-ink-muted">No CV on file.</p>
                <Button asChild size="sm">
                  <Link href="/profile">Add your CV</Link>
                </Button>
              </div>
            )}
          </div>
        </section>

        <section className="panel p-6 sm:p-8">
          <SectionHeading
            title="Privacy"
            description="What we hold, and what we do with it."
          />
          <div className="mt-5 divide-y divide-line">
            <PrivacyRow
              title="Your CV never goes to an employer"
              detail="It is used only to compare against listings you choose to analyse. We do not submit applications on your behalf."
            />
            <PrivacyRow
              title="Scores are computed on our own infrastructure"
              detail="Reading, comparing and scoring are plain code that gives the same answer every time. No AI produces the number, and the full breakdown is visible on every result."
            />
            <PrivacyRow
              title="Language generation"
              detail={
                isModelConfigured()
                  ? "An AI is switched on, and it only writes the summaries and the suggested CV wording. Your CV text is sent for those."
                  : "No AI is switched on here. Every sentence is written by our own code, and nothing leaves this server."
              }
            />
            <PrivacyRow
              title="Protected characteristics are never scored"
              detail="We only look at things related to the job. Your age, gender, race, nationality, religion, disability and anything similar are never guessed at and never used."
            />
          </div>
        </section>

        <section className="panel p-6 sm:p-8">
          <SectionHeading title="Delete account" />
          <div className="mt-4">
            <DangerZone
              analysisCount={analyses.length}
              applicationCount={applications.length}
              action={deleteAccountAction}
            />
          </div>
        </section>
      </div>
    </div>
  );
}

function SettingRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 px-5 py-3.5">
      <p className="text-body text-ink-muted">{label}</p>
      <p className="text-body font-semibold text-ink">{value}</p>
    </div>
  );
}

function PrivacyRow({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="px-5 py-3.5">
      <p className="text-body font-semibold text-ink">{title}</p>
      <p className="mt-1 text-body leading-relaxed text-ink-muted">{detail}</p>
    </div>
  );
}
