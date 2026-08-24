import type { Metadata } from "next";
import Link from "next/link";
import { requireUser, toPublicUser } from "@/lib/auth/session";
import { listAnalyses, listApplications } from "@/lib/db/store";
import { Button } from "@/components/ui/button";
import { Badge, PageHeader, SectionHeading } from "@/components/ui/primitives";
import { DangerZone } from "@/components/app/danger-zone";
import { PlanControl } from "@/components/app/plan-control";
import { setPlan, proIsSelfServe } from "./plan-actions";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { deleteAccountAction } from "./actions";
import { formatDate } from "@/lib/utils";
import { isModelConfigured } from "@/lib/ai/provider";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  const publicUser = toPublicUser(user);
  const [analyses, applications] = await Promise.all([
    listAnalyses(user.id),
    listApplications(user.id),
  ]);

  return (
    <div className="container max-w-3xl py-12 sm:py-16">
      <PageHeader title="Settings" />

      <div className="space-y-20">
        <section>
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

        <section
          id="plan">
          <SectionHeading
            title="Plan"
            description="Change it whenever you like — nothing you've already analysed is lost either way."
          />
          <div className="mt-4">
            <PlanControl plan={user.plan} action={setPlan} selfServe={await proIsSelfServe()} />
          </div>
        </section>

        <section>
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

        <section>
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

        <section>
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
              detail="Parsing, comparison and scoring are deterministic code. No model produces the number, and the full breakdown is visible on every result."
            />
            <PrivacyRow
              title="Language generation"
              detail={
                isModelConfigured()
                  ? "A language model is configured for narrative summaries and CV phrasing only. Your CV text is sent for those calls."
                  : "No language model is configured on this deployment. All copy is generated deterministically and nothing leaves this server."
              }
            />
            <PrivacyRow
              title="Protected characteristics are never scored"
              detail="The model considers job-relevant qualifications only. Age, gender, race, nationality, religion, disability and similar attributes are neither inferred nor used."
            />
          </div>
        </section>

        <section>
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
