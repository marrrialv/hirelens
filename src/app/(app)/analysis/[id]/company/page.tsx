import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChevronDown, ExternalLink, Info } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { findAnalysis } from "@/lib/db/store";
import { Badge, Card, Caveat, Note, SectionHeading } from "@/components/ui/primitives";
import { Reveal } from "@/components/motion/reveal";
import { CompanyClaims } from "@/components/analysis/company-claims";
import { hiringProfile } from "@/lib/research/company";

export const metadata: Metadata = { title: "Inside the company" };

export default async function CompanyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser();
  const analysis = await findAnalysis(id, user.id);
  if (!analysis) notFound();

  const intel = analysis.company;
  const profile = hiringProfile(analysis.job, intel);

  return (
    <div className="space-y-20">
      <section>
        <SectionHeading
          title="Inside the company"
          description={intel.summary}
        />

        {!intel.hasDeepResearch ? (
          <Note
            className="mt-5"
            icon={<Info className="size-4" />}
            title="Limited public evidence."
          >
            We have not found enough sourced material about this company to make
            claims about how it hires. Everything below is derived from the
            listing itself, which is a primary source about what this team says
            it wants — but it is not company research, and we won&rsquo;t present
            it as such.
          </Note>
        ) : null}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,320px)] lg:items-start">
        <div className="space-y-16">
          <CompanyClaims
            groups={[
              {
                title: "What they appear to value",
                claims: intel.values,
                empty: "nothing sourced to report.",
              },
              {
                title: "Hiring signals",
                claims: intel.hiringSignals,
                empty: "none could be established.",
              },
              {
                title: "Interview signals",
                claims: intel.interviewSignals,
                empty: "no interview information available.",
              },
            ]}
          />

          {intel.conversationTopics.length ? (
            <Reveal>
              <h3 className="text-body font-semibold text-ink-strong">
                Potential conversation topics
              </h3>
              <p className="mt-0.5 text-body text-ink-muted">
                Things worth raising that show you have thought about their
                actual problems.
              </p>
              <ul className="mt-3 divide-y divide-line/70">
                {intel.conversationTopics.map((topic) => (
                  <li
                    key={topic}
                    className="py-3 text-body leading-relaxed text-ink-muted"
                  >
                    {topic}
                  </li>
                ))}
              </ul>
            </Reveal>
          ) : null}

          <Reveal>
            <h3 className="text-body font-semibold text-ink-strong">
              Worth being aware of
            </h3>
            <ul className="mt-3 divide-y divide-line/70">
              {intel.watchOuts.map((watchOut) => (
                <li
                  key={watchOut}
                  className="py-3 text-body leading-relaxed text-ink-muted"
                >
                  {watchOut}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>

        <div className="space-y-6">
          {/*
            One card system.

            These two panels carried a `border-b` header bar — a pattern removed
            from the main column and from `ScoreBreakdown`, and left here, so a
            single page rendered surfaces two different ways. The heading now
            sits in the padding like everywhere else in the product.

            The content is built from `job.requirements` — the listing's own
            stated requirements. It was headed "What successful candidates tend
            to have", which is an empirical claim about people who were actually
            hired, made over data that contains nothing about them. The product
            refuses to invent applicant statistics everywhere else; this heading
            quietly did it.
          */}
          <Card className="overflow-hidden">
            <div className="px-5 pb-1 pt-5">
              <p className="text-body font-semibold text-ink-strong">
                What this listing asks for
              </p>
              <p className="mt-0.5 text-caption text-ink-subtle">
                Stated by the employer, not observed from hires
              </p>
            </div>
            <div className="space-y-4 px-5 pb-5 pt-4">
              <ProfileBlock title="Skills">
                {profile.skills.length ? (
                  <div className="flex flex-wrap gap-1.5">
                    {profile.skills.map((skill) => (
                      <Badge key={skill} tone="neutral">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-body text-ink-muted">
                    The listing does not separate required skills.
                  </p>
                )}
              </ProfileBlock>

              <ProfileBlock title="Background">
                <ul className="space-y-1.5">
                  {profile.background.map((line) => (
                    <li key={line} className="text-body leading-relaxed text-ink-muted">
                      {line}
                    </li>
                  ))}
                </ul>
              </ProfileBlock>

              <ProfileBlock title="Experience">
                <p className="text-body leading-relaxed text-ink-muted">
                  {profile.experience}
                </p>
              </ProfileBlock>

              <ProfileBlock title="Education">
                <p className="text-body leading-relaxed text-ink-muted">
                  {profile.education}
                </p>
              </ProfileBlock>
            </div>
          </Card>

          {/*
            Sources are reference, so they fold away.

            They have to stay on the page — a claim labelled "observed" that
            cannot be traced is not observed — but they are what you open when
            you doubt something, not what you read on arrival. `details` rather
            than a component: no state, no JavaScript, and it works before
            hydration.
          */}
          <details className="panel group overflow-hidden">
            <summary className="focus-ring flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4">
              <span>
                <span className="text-body font-semibold text-ink-strong">Sources</span>
                <span className="tabular ml-1.5 text-caption text-ink-subtle">
                  {intel.sources.length}
                </span>
                <span className="mt-0.5 block text-caption text-ink-muted">
                  Every observed claim traces back to one of these.
                </span>
              </span>
              <ChevronDown className="size-4 shrink-0 text-ink-subtle transition-transform duration-200 group-open:rotate-180" />
            </summary>
            <ul className="divide-y divide-line/60">
              {intel.sources.map((source) => (
                <li key={source.label} className="px-5 py-3">
                  {source.url ? (
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="focus-ring inline-flex items-center gap-1.5 rounded text-body text-accent underline-offset-4 hover:underline"
                    >
                      {source.label}
                      <ExternalLink className="size-3" />
                    </a>
                  ) : (
                    <span className="text-body text-ink-muted">{source.label}</span>
                  )}
                </li>
              ))}
            </ul>
          </details>

          <Caveat>
            Observed claims come from public material we can link. Inferred
            claims are our reading of the listing and public positioning — they
            are labelled as such and should be treated as hypotheses, not facts.
          </Caveat>
        </div>
      </div>
    </div>
  );
}

function ProfileBlock({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="eyebrow mb-1.5">{title}</p>
      {children}
    </div>
  );
}

/* `ClaimCard` is gone — the three claim groups now render through
   `CompanyClaims`, which shares one Observed/Inferred filter across all of
   them. Three independent cards could not have had a shared control. */
