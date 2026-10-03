import type { Metadata } from "next";
import Link from "next/link";
import { BRAND } from "@/lib/brand";
import { FREE_ANALYSES_PER_MONTH } from "@/lib/pricing";
import { Clause, LegalFooterNote, LegalHeader } from "../_parts";

export const metadata: Metadata = {
  title: "Terms",
  description:
    "The agreement between you and HireLens: what the product does, what it does not claim, and what each of us is responsible for.",
};

/**
 * Terms of service.
 *
 * The clause that matters most here is "What this product does not claim". This
 * is a product that scores people's job applications, and the single most
 * damaging thing it could do is let someone read a number as a prediction of
 * whether they will be hired. The product refuses that claim consistently in
 * its interface; the terms should not be the one place it goes soft.
 *
 * The plan clause describes the arrangement as it actually is today — Pro is
 * arranged by hand because no payment processor is connected. When billing is
 * wired, that clause and the pricing FAQ both need revisiting.
 */
export default function TermsPage() {
  return (
    <>
      <LegalHeader
        title="Terms"
        updated="25 August 2026"
        summary={`The agreement between you and ${BRAND.name}. It is short, and it is written to be read.`}
      />

      <Clause heading="What you are agreeing to">
        <p>
          By creating an account you accept these terms. If you do not, please
          do not use the product. You need to be at least 16 years old, and the
          details you give us — including the CV you upload — need to be yours.
        </p>
      </Clause>

      <Clause heading="What the product does">
        <p>
          It reads a job listing you choose, compares it against your CV, and
          reports how well your CV evidences what that listing asks for. It
          produces a score, the reasoning behind it, the specific gaps it found,
          and suggested changes.
        </p>
      </Clause>

      <Clause heading="What this product does not claim">
        <p>
          <strong>
            The score is not a prediction of whether you will be interviewed or
            hired.
          </strong>{" "}
          It measures one thing: how well your CV evidences the requirements a
          particular listing states. Hiring involves timing, headcount, internal
          candidates, budget and interview performance that nothing external can
          see, and we will not pretend otherwise.
        </p>
        <p>
          Where the product shows your position against other candidates, those
          candidates are estimated from the listing&rsquo;s own requirements. They
          are not real applicants. We have no access to any company&rsquo;s
          applicant pool and hold no data on who anyone has hired.
        </p>
        <p>
          Company research is drawn from public material and from the listing
          itself. Claims we can trace to a source are labelled observed; claims
          that are our reading of the evidence are labelled inferred, and should
          be treated as hypotheses rather than fact.
        </p>
        <p>
          We do not give legal, immigration or employment advice, and a
          suggestion from this product is never a substitute for your own
          judgement about your own career.
        </p>
      </Clause>

      <Clause heading="Your account">
        <p>
          Keep your password to yourself; you are responsible for what happens
          under your account. Tell us if you think someone else has access to it.
        </p>
        <p>
          Do not upload a CV that is not yours, do not use the product to
          impersonate anyone, and do not try to break, overload or scrape it.
        </p>
      </Clause>

      <Clause heading="Plans and payment">
        <p>
          The free plan includes {FREE_ANALYSES_PER_MONTH} analysis per month.
          Re-reading an analysis you have already run never counts again.
        </p>
        <p>
          <strong>Paid plans are not yet self-serve.</strong> We are still connecting a
          payment provider, so Plus and Pro accounts are arranged by hand — write to us
          and we will set yours up. Nothing in the product will charge you, and
          no card details are collected anywhere. When paid subscriptions open,
          we will publish the billing and cancellation terms here before anyone
          is charged.
        </p>
      </Clause>

      <Clause heading="Your content stays yours">
        <p>
          Your CV, your notes and your analyses belong to you. You give us
          permission to store and process them for the sole purpose of running
          the product for you — nothing else. We do not sell them, we do not
          share them with employers, and we do not use them to advertise to you.
        </p>
        <p>
          You can delete your CV, or your entire account, at any time from
          Settings. See the <Link href="/privacy">privacy policy</Link> for
          exactly what that removes.
        </p>
      </Clause>

      <Clause heading="Availability and liability">
        <p>
          The product is provided as it is. We work to keep it accurate and
          available, but we do not guarantee it will be uninterrupted, error
          free, or that every requirement it extracts from a listing will be
          right — parsing prose written by thousands of different employers is
          imperfect, and you should read what it tells you with that in mind.
        </p>
        <p>
          To the extent the law allows, we are not liable for job opportunities,
          income or other losses arising from your use of the product. Nothing
          here limits liability that cannot lawfully be limited.
        </p>
      </Clause>

      <Clause heading="Ending it">
        <p>
          You can stop at any time by deleting your account. We may suspend an
          account that is being used to break these terms or to harm other
          people, and we will tell you why where we can.
        </p>
      </Clause>

      <Clause heading="Changes">
        <p>
          If we change these terms materially we will update the date at the top
          and, for changes that affect you meaningfully, tell you before they
          take effect.
        </p>
      </Clause>

      <Clause heading="Contact">
        <p>
          Questions go to{" "}
          <a href={`mailto:${BRAND.supportEmail}`}>{BRAND.supportEmail}</a> or
          the <Link href="/contact">contact page</Link>.
        </p>
      </Clause>

      <LegalFooterNote>
        These terms are written in plain English on purpose. If anything in them
        is unclear, ask us — an agreement you cannot read is not one you have
        agreed to.
      </LegalFooterNote>
    </>
  );
}
