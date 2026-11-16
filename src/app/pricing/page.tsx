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
    "Start free with one analysis a month. Plus adds ten a month and the CV rewrite; Pro removes the limit and adds the interview simulator.",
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
    question: "How do I get Plus or Pro?",
    answer:
      "Just ask us. We are still setting up payments, so for now we turn paid plans on by hand. Write to us from Settings and we will do it. Nothing here will charge you, and we do not collect card details anywhere yet. You can go back to Free from Settings at any time, and everything you have checked stays readable either way.",
  },
  {
    question: "Do you sell or share my CV?",
    answer:
      "No. We use your CV to check the jobs you choose, and nothing else. We never send it to an employer and never sell it. You can delete it, and your whole account, from Settings.",
  },
  {
    question: "Is the score a prediction of whether I'll get hired?",
    answer:
      "No, and we will never claim it does. It measures how strong your application is against what this one job asks for. Who gets hired also depends on timing, how many people they need, people already inside the company, and how the interview goes. No outside tool can see any of that.",
  },
  {
    question: "Where do the candidate profiles in the chart come from?",
    answer:
      "We work them out from what the job asks for. They are made-up people, there to give you something to compare against. They are not real applicants. No product can see who really applied to a company.",
  },
];

export default async function PricingPage() {
  const signedIn = Boolean(await currentUser());

  return (
    <div className="flex min-h-screen flex-col">
      <MarketingNav />

      {/* The nav floats with a top gap, so pages without a hero reserve its
          full height plus that gap. */}
      <main id="main" className="flex-1 pt-24">
        <section className="py-16">
          <div className="container">
            <div className="mx-auto max-w-2xl text-center">
              <p className="eyebrow text-accent">Pricing</p>
              <h1 className="display-lg mt-4 text-balance text-section text-ink-strong">
                Simple pricing that scales with{" "}
                <span className="rounded-lg px-2 outline-dashed outline-1 outline-offset-2 outline-accent/60">you</span>
              </h1>
              <p className="mx-auto mt-5 max-w-xl text-balance text-lead leading-relaxed text-ink-muted">
                Start free. Upgrade when every application matters. Cancel any time.
              </p>
            </div>

            <div className="mt-12">
              <PricingTable ctaHref={signedIn ? "/settings#plan" : "/signup"} />
            </div>
          </div>
        </section>

        <section className="py-16">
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

              A four-column comparison does not survive being narrowed, because
              the feature labels are sentences. So the phone gets the same
              information transposed: one card per feature, the three plans
              side by side underneath it. Every value is reachable and nothing is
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
                        <dl className="mt-2 grid grid-cols-3 gap-2">
                          {(
                            [
                              ["Free", row.free],
                              ["Plus", row.plus],
                              ["Pro", row.pro],
                            ] as const
                          ).map(([plan, value]) => (
                            <div
                              key={plan}
                              className="flex items-center gap-2 rounded-lg bg-raised px-2.5 py-2"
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
                      Plus
                    </th>
                    <th className="w-32 px-5 py-3 text-center text-caption font-normal text-accent">
                      Pro
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {PLAN_COMPARISON.map((group) => (
                    <React.Fragment key={group.group}>
                      <tr className="border-b border-line bg-raised/60">
                        <td
                          colSpan={4}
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
                            <PlanCell value={row.plus} />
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
