import type { Metadata } from "next";
import { requireUser, toPublicUser } from "@/lib/auth/session";
import { Note, PageHeader } from "@/components/ui/primitives";
import { AppCard } from "@/components/ui/app-card";
import { FileText, ScanSearch, Target, UserRound } from "lucide-react";
import { CvUpload } from "@/components/app/cv-upload";
import { ProfileForm } from "@/components/app/profile-form";
import { LinkedInImport } from "@/components/app/linkedin-import";
import { diffProfile } from "@/lib/linkedin/merge";
import { saveProfileAction } from "./actions";
import { Badge } from "@/components/ui/primitives";
import { KnowledgePanel } from "@/components/app/knowledge-panel";
import { knowledgeFrom } from "@/lib/knowledge";

export const metadata: Metadata = { title: "My profile" };

export default async function ProfilePage() {
  const user = await requireUser();
  const publicUser = toPublicUser(user);
  const parsed = user.cv?.parsed ?? null;

  /*
   * The comparison is computed here rather than stored.
   *
   * Both sides of it change — the CV when it is re-uploaded, the import when a
   * newer archive arrives — so a cached diff would go stale silently and show
   * someone a role as "missing" that they added last week. It is a pure
   * function over two things already in memory, so recomputing costs nothing.
   */
  const linkedin = user.linkedin;
  const diff = linkedin ? diffProfile(linkedin, parsed) : null;

  return (
    <div className="container max-w-3xl py-6 sm:py-12 lg:py-16">
      <PageHeader
        eyebrow="Your CV"
        title={<>Your profile</>}
        description={<>What every analysis is measured against.</>}
      />

      {/* The stagger goes on the list, not the page: these two pages
          wrap their cards, so a `stagger` on the container would have had
          exactly two children to count — the heading and one box. */}
      <div className="stagger space-y-5">
        <AppCard
          tint="sky"
          icon={FileText}
          title="Your CV"
          description="Replace it whenever you update it — past analyses keep the version they were run against."
        >
          <CvUpload existing={publicUser.cv} />
        </AppCard>

        <AppCard
          icon={UserRound}
          title="LinkedIn"
          description="Your profile usually remembers roles and dates your CV has dropped."
        >
          <div>
            <LinkedInImport
              hasCv={Boolean(user.cv)}
              diff={diff}
              summary={
                linkedin
                  ? {
                      importedAt: linkedin.importedAt,
                      fileName: linkedin.fileName,
                      positions: linkedin.positions.length,
                      skills: linkedin.skills.length,
                      skipped: linkedin.skipped,
                      warnings: linkedin.warnings,
                    }
                  : null
              }
            />
          </div>
        </AppCard>

        {/*
          What we know, and what we do not.
          A score is only as good as what it was computed from, and that was
          invisible — so when one felt wrong there was nowhere to look.
        */}
        {parsed ? <KnowledgePanel knowledge={knowledgeFrom(parsed)} /> : null}

        {parsed ? (
          <AppCard
            tint="lavender"
            icon={ScanSearch}
            title="The detail, as we read it"
            description="The raw fields behind the summary above."
            collapsible
            note="Every field"
          >
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="tile p-6">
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
              </div>

              <div className="tile p-6">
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
              </div>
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
              <div className="mt-2">
                <ul className="grid gap-2">
                  {parsed.roles.map((role) => (
                    <li key={`${role.company}-${role.title}`} className="tile px-5 py-4">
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
          </AppCard>
        ) : null}

        <AppCard
          icon={Target}
          title="Your search"
          description="Used to judge how transferable your background is, and which companies to prioritise researching."
        >
          <ProfileForm profile={user.profile} action={saveProfileAction} />
        </AppCard>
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
