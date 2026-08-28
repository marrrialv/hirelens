import * as React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Check, Minus } from "lucide-react";
import { MarketingFooter } from "@/components/marketing/chrome";
import { MarketingNav } from "@/components/marketing/nav";
import { PricingTable } from "@/components/marketing/pricing-table";
import { Card, SectionHeading } from "@/components/ui/primitives";
import { PLAN_COMPARISON } from "@/lib/pricing";
import { currentUser } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    "Start free with one analysis a month. Pro removes the limit and adds CV optimisation, the interview simulator and application tracking.",
};

const FAQS = [
  {
    question: "What counts as an analysis?",
    answer:
      "One CV measured against one job listing. Re-reading a result you already ran, re-running the interview simulator, and updating an application never count again.",
  },
  {
    // This used to describe paying for a period and keeping Pro until it ran
    // out. Nothing charges anyone yet, so that answer described an arrangement
    // that does not exist.
    question: "How do I get Pro?",
    answer:
      "By asking us. We're still connecting a payment provider, so Pro accounts are set up by hand for now — write to us from Settings and we'll sort it. Nothing in the product will charge you, and no card details are collected anywhere yet. You can drop back to Free from Settings whenever you like, and your analyses stay readable either way.",
  },
  {
    question: "Do you sell or share my CV?",
    answer:
      "No. Your CV is used to analyse the jobs you choose and nothing else. It is never sent to an employer, never sold, and you can delete it — and your whole account — from Settings.",
  },
  {
    question: "Is the score a prediction of whether I'll get hired?",
    answer:
      "No, and we won't claim otherwise. It measures how competitive your application is against that specific listing's stated requirements. Hiring decisions involve timing, headcount, internal candidates and interview performance that no external tool can see.",
  },
  {
    question: "Where do the candidate profiles in the chart come from?",
    answer:
      "They are modelled from the listing's own requirements — synthesised profiles that give your position a frame of reference. They are not real applicants. No product has access to a company's applicant pool.",
  },
];

export default async function PricingPage() {
  const signedIn = Boolean(await currentUser());

  return (
    <div className="flex min-h-screen flex-col">
      <MarketingNav />

      {/* The nav floats with a top gap, so pages without a hero reserve its
          full height plus that gap. */}
      <main className="flex-1 pt-24">
        <section className="py-16">
          <div className="container">
            <div className="max-w-2xl">
              <p className="eyebrow">Pricing</p>
              <h1 className="mt-4 display text-section text-ink-strong">
                Start free. Upgrade when it&rsquo;s earning its keep.
              </h1>
              <p className="mt-4 text-lead leading-relaxed text-ink-muted">
                One analysis costs you nothing. If it changes how you apply, the
                rest is worth paying for.
              </p>
            </div>

            <div className="mt-12">
              <PricingTable ctaHref={signedIn ? "/settings#plan" : "/signup"} />
            </div>
          </div>
        </section>

        <section className="bg-raised py-16">
          <div className="container">
            <SectionHeading
              title="What's in each plan"
              description="No asterisks. If it's listed, it works as described."
            />

            {/*
              On a phone this is a list, not a table.

              The table below needs 386px of column widths. The panel it sits in
              is 327px wide at 375px and clips its overflow — so the Pro column,
              the one a person on the pricing page is trying to read, was cut
              off the right edge and could not be scrolled to. Not squeezed:
              gone.

              A three-column comparison does not survive being narrowed, because
              the feature labels are sentences. So the phone gets the same
              information transposed: one card per feature, the two plans side
              by side underneath it. Every value is reachable and nothing is
              abbreviated.
            */}
            <div className="mt-8 space-y-6 sm:hidden">
              {PLAN_COMPARISON.map((group) => (
                <section key={group.group}>
                  <h3 className="px-1 text-caption font-semibold text-ink">
                    {group.group}
                  </h3>
                  <ul className="panel mt-2 divide-y divide-line">
                    {group.rows.map((row) => (
                      <li key={`${group.group}-${row.label}`} className="px-4 py-3">
                        <p className="text-body text-ink">{row.label}</p>
                        <dl className="mt-2 grid grid-cols-2 gap-3">
                          {(
                            [
                              ["Free", row.free],
                              ["Pro", row.pro],
                            ] as const
                          ).map(([plan, value]) => (
                            <div
                              key={plan}
                              className="flex items-center gap-2 rounded-lg bg-raised px-3 py-2"
                            >
                              <dt className="text-caption text-ink-muted">{plan}</dt>
                              <dd className="ml-auto flex items-center">
                                <PlanCell value={value} />
                              </dd>
                            </div>
                          ))}
                        </dl>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>

            <div className="panel mt-8 hidden overflow-hidden sm:block">
              <table className="w-full text-left text-body">
                <thead>
                  <tr className="border-b border-line bg-raised">
                    <th className="px-5 py-3 text-caption font-normal text-ink-muted">
                      Feature
                    </th>
                    <th className="w-32 px-5 py-3 text-center text-caption font-normal text-ink-muted">
                      Free
                    </th>
                    <th className="w-32 px-5 py-3 text-center text-caption font-normal text-ink-muted">
                      Pro
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {PLAN_COMPARISON.map((group) => (
                    <React.Fragment key={group.group}>
                      <tr className="border-b border-line bg-raised/60">
                        <td
                          colSpan={3}
                          className="px-5 py-2 text-caption font-semibold text-ink"
                        >
                          {group.group}
                        </td>
                      </tr>
                      {group.rows.map((row) => (
                        <tr
                          key={`${group.group}-${row.label}`}
                          className="border-b border-line last:border-0"
                        >
                          <td className="px-5 py-3 text-ink-muted">{row.label}</td>
                          <td className="px-5 py-3 text-center [&_svg]:mx-auto">
                            <PlanCell value={row.free} />
                          </td>
                          <td className="px-5 py-3 text-center [&_svg]:mx-auto">
                            <PlanCell value={row.pro} />
                          </td>
                        </tr>
                      ))}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section className="py-16">
          <div className="container">
            <SectionHeading title="Questions" />
            <div className="mt-8 grid gap-4 lg:grid-cols-2">
              {FAQS.map((faq) => (
                <Card key={faq.question} className="p-6">
                  <p className="display text-h3 text-ink-strong">
                    {faq.question}
                  </p>
                  <p className="mt-2 text-body leading-relaxed text-ink-muted">
                    {faq.answer}
                  </p>
                </Card>
              ))}
            </div>

            <p className="mt-8 text-body text-ink-muted">
              Still unsure?{" "}
              <Link
                href="/example"
                className="text-accent underline-offset-4 hover:underline"
              >
                Look at a complete example analysis
              </Link>{" "}
              before you sign up.
            </p>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}

function PlanCell({ value }: { value: string | boolean }) {
  if (value === true) {
    return (
      <Check
        className="size-4 text-positive"
        strokeWidth={2.5}
        aria-label="Included"
      />
    );
  }
  if (value === false) {
    return (
      <Minus
        className="size-4 text-ink-subtle/50"
        aria-label="Not included"
      />
    );
  }
  return <span className="text-body text-ink">{value}</span>;
}
