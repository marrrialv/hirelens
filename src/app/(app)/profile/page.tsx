import type { Metadata } from "next";
import { requireUser, toPublicUser } from "@/lib/auth/session";
import { Card, Note, PageHeader, SectionHeading } from "@/components/ui/primitives";
import { CvUpload } from "@/components/app/cv-upload";
import { ProfileForm } from "@/components/app/profile-form";
import { saveProfileAction } from "./actions";
import { Badge } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "My profile" };

export default async function ProfilePage() {
  const user = await requireUser();
  const publicUser = toPublicUser(user);
  const parsed = user.cv?.parsed ?? null;

  return (
    <div className="container max-w-3xl py-12 sm:py-16">
      <PageHeader
        title={<>My profile</>}
        description={<>What every analysis is measured against.</>}
      />

      <div className="space-y-20">
        <section>
          <SectionHeading
            title="Your CV"
            description="Replace it whenever you update it — past analyses keep the version they were run against."
          />
          <div className="mt-5">
            <CvUpload existing={publicUser.cv} />
          </div>
        </section>

        {parsed ? (
          <section>
            <SectionHeading
              title="What we read from it"
              description="If something here is wrong, the scoring will be too — worth checking."
            />

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Card className="p-6">
                <p className="eyebrow mb-3">Detected</p>
                <dl className="space-y-2.5 text-body">
                  <Row label="Name" value={parsed.name ?? "Not detected"} />
                  <Row
                    label="Experience"
                    value={`${parsed.totalYears} years across ${parsed.roles.length} roles`}
                  />
                  <Row
                    label="Level"
                    value={parsed.seniority ?? "Not determined"}
                  />
                  <Row
                    label="Industries"
                    value={parsed.industries.join(", ") || "None detected"}
                  />
                  <Row
                    label="Quantified bullets"
                    value={`${Math.round(parsed.evidence.quantifiedRatio * 100)}% of ${parsed.evidence.bulletCount}`}
                  />
                </dl>
              </Card>

              <Card className="p-6">
                <p className="eyebrow mb-3">Skills detected</p>
                <div className="flex flex-wrap gap-1.5">
                  {parsed.skills.slice(0, 24).map((skill) => (
                    <Badge key={skill.canonical} tone="neutral">
                      {skill.label}
                    </Badge>
                  ))}
                </div>
                {parsed.skills.length > 24 ? (
                  <p className="mt-3 text-caption text-ink-subtle">
                    +{parsed.skills.length - 24} more
                  </p>
                ) : null}
              </Card>
            </div>

            {/* `Note`, not a `Card` restyled into one. This was a card with a
                caution border and a caution fill — an approximation of the
                component that exists for exactly this, rendering the same
                content `CvUpload` already passes through `Note` a screen away. */}
            {parsed.warnings.length ? (
              <Note className="mt-4" tone="caution" title="Parsed with caveats">
                <ul className="space-y-1">
                  {parsed.warnings.map((warning) => (
                    <li key={warning} className="leading-relaxed">
                      {warning}
                    </li>
                  ))}
                </ul>
              </Note>
            ) : null}

            {parsed.roles.length ? (
              <div className="mt-5">
                <div className="pb-3">
                  <p className="text-body font-semibold text-ink-strong">
                    Roles detected
                  </p>
                </div>
                <ul className="divide-y divide-line">
                  {parsed.roles.map((role) => (
                    <li key={`${role.company}-${role.title}`} className="py-4">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="text-body font-semibold text-ink">
                          {role.title}
                          <span className="font-normal text-ink-muted">
                            {" "}
                            · {role.company}
                          </span>
                        </p>
                        <p className="text-caption text-ink-subtle">
                          {role.start ?? "?"} –{" "}
                          {role.current ? "Present" : (role.end ?? "?")}
                        </p>
                      </div>
                      <p className="mt-1 text-caption text-ink-subtle">
                        {role.bullets.length} achievement lines
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </section>
        ) : null}

        <section>
          <SectionHeading
            title="Your search"
            description="Used to judge how transferable your background is, and which companies to prioritise researching."
          />
          <div className="mt-5">
            <ProfileForm profile={user.profile} action={saveProfileAction} />
          </div>
        </section>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="text-right font-semibold text-ink">{value}</dd>
    </div>
  );
}
