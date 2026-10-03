import type { Metadata } from "next";
import Link from "next/link";
import { BRAND } from "@/lib/brand";
import { Clause, LegalFooterNote, LegalHeader, Rows } from "../_parts";

export const metadata: Metadata = {
  title: "Privacy",
  description:
    "What HireLens stores, why, who processes it, and how to get it deleted.",
};

/**
 * The privacy policy.
 *
 * Every claim below was checked against the code rather than adapted from a
 * template, because a policy that overstates the protections is worse than no
 * policy — it is a published commitment that is not being met.
 *
 * The three that needed care:
 *
 *  - **CV text does leave the server.** When `ANTHROPIC_API_KEY` is set,
 *    `rewriteBullets` sends CV bullet points, `coachAnswer` sends interview
 *    answers, and `writeVerdict` sends the strengths and gaps summary. A policy
 *    saying "your CV never leaves our servers" would be false. It says so
 *    plainly instead, and names what is and is not sent.
 *  - **Deletion really is deletion.** `deleteAccount` hard-deletes across
 *    users, analyses, applications and simulations with no soft-delete and no
 *    recovery window, so the policy can promise it without hedging.
 *  - **There is exactly one cookie** and it is strictly necessary, so no
 *    consent banner is required. That is a real position worth stating rather
 *    than burying.
 */
export default function PrivacyPage() {
  return (
    <>
      <LegalHeader
        title="Privacy"
        updated="25 August 2026"
        summary={`${BRAND.name} reads your CV so it can compare it against jobs you choose. This page says exactly what is stored, what leaves our servers, and how to get all of it deleted.`}
      />

      <Clause heading="What we store">
        <p>
          Everything here is something you gave us or something the product
          derived from it. We do not buy data about you, and we do not track you
          across other sites.
        </p>
        <Rows
          items={[
            {
              term: "Your account",
              detail:
                "Name, email address, and a scrypt hash of your password. We never store the password itself and cannot recover it.",
            },
            {
              term: "Your CV",
              detail:
                "The full text of the file you upload or paste, plus the structured version we parse from it — roles, dates, bullet points, skills, education.",
            },
            {
              term: "Jobs you analyse",
              detail:
                "The listing text you paste, or the page we fetch from a URL you give us, and the analysis produced from it.",
            },
            {
              term: "Your applications",
              detail:
                "The stage you set, your notes, and the timeline of changes you make.",
            },
            {
              term: "Interview practice",
              detail:
                "The answers you type or speak into the simulator, and the feedback produced for them.",
            },
            {
              term: "Your preferences",
              detail:
                "The profile details you enter during setup, and your light or dark theme choice, which is kept in your browser rather than on our servers.",
            },
          ]}
        />
      </Clause>

      <Clause heading="What leaves our servers">
        <p>
          <strong>Parts of your CV are sent to Anthropic.</strong> The score
          itself is computed by our own code and involves no third party, but the
          product uses Anthropic&rsquo;s Claude to write some of the wording
          around it. When it does, it sends:
        </p>
        <ul className="ml-5 list-disc space-y-1.5">
          <li>
            the single CV lines being rewritten, when you ask us to rewrite
            your CV;
          </li>
          <li>
            the answer you gave, when you ask for feedback in the interview
            simulator;
          </li>
          <li>
            a summary of the strengths and gaps already found, when the
            one-paragraph verdict is written.
          </li>
        </ul>
        <p>
          Your name, email address, and the CV as a whole document are not sent.
          Anthropic processes this text in order to return a result, under{" "}
          <a
            href="https://www.anthropic.com/legal/commercial-terms"
            target="_blank"
            rel="noreferrer noopener"
          >
            their commercial terms
          </a>
          . If this feature is switched off on the deployment you are using,
          nothing is sent at all and the product falls back to wording our own
          code produces.
        </p>
        <p>
          Beyond that, your data reaches two kinds of service, and nothing else:
        </p>
        <Rows
          items={[
            {
              term: "Our hosting and database provider",
              detail:
                "Stores the database that runs the product, and the product itself.",
            },
            {
              term: "Our email provider",
              detail:
                "Receives your email address, and only that, when you ask for a password-reset link. No other email is sent — there is no newsletter and no marketing mail.",
            },
          ]}
        />
        <p>
          Nothing is sold, and nothing is shared with an employer — we never
          contact anyone on your behalf.
        </p>
      </Clause>

      <Clause heading="Things you can choose to connect">
        <p>
          Two features reach outside the product, and both are off until you
          turn them on.
        </p>
        <Rows
          items={[
            {
              term: "Google Calendar",
              detail:
                "If you connect it, we read your calendar events (read-only) to find interviews and show them alongside your applications. We store the connection token encrypted, and the events we read. We never create, change or delete events, and disconnecting removes the token.",
            },
            {
              term: "The browser extension",
              detail:
                "If you install it, it sends us the text, title and address of a job page only when you press its button on that page. It does not read other tabs, your browsing history, or anything you do not send. Its device token can be revoked from Settings.",
            },
          ]}
        />
      </Clause>

      <Clause heading="Fetching a job listing">
        <p>
          If you give us a URL instead of pasting the text, our server requests
          that page so it can read the listing. The site you name will see a
          request from us, identified as{" "}
          <code className="rounded bg-sunken px-1 py-0.5 font-mono text-meta text-ink">
            HireLens/1.0
          </code>
          , and will not see anything about you — not your name, not your email,
          not your CV.
        </p>
      </Clause>

      <Clause heading="Cookies">
        <p>
          <strong>One cookie, and it is the one that signs you in.</strong> It
          holds your user id and an expiry, signed so it cannot be altered, and
          it lasts 30 days. There are no advertising cookies, no analytics
          cookies and no third-party trackers on this site, which is why you have
          not been asked to accept anything.
        </p>
        <p>
          Your theme preference is kept in your browser&rsquo;s local storage and
          never sent to us.
        </p>
      </Clause>

      <Clause heading="How long we keep it">
        <p>
          Until you delete it. There is no retention timer running in the
          background: your analyses stay readable for as long as your account
          exists, because looking back at an application from three months ago is
          part of what the product is for.
        </p>
        <p>
          You can remove your CV on its own from your{" "}
          <Link href="/profile">profile</Link> at any time, which leaves your
          analyses intact.
        </p>
      </Clause>

      <Clause heading="Deleting everything">
        <p>
          Settings has a delete control that asks you to type{" "}
          <strong>DELETE</strong> to confirm. When you do, we remove your
          account, your CV, every analysis, every application and every interview
          session immediately and permanently.
        </p>
        <p>
          <strong>There is no recovery window and no backup we will restore
          from.</strong> If someone asks us to delete their data, the honest
          implementation deletes it — so please export anything you want to keep
          first.
        </p>
      </Clause>

      <Clause heading="Your rights">
        <p>
          If you are in the UK or the EU, the GDPR gives you the right to access
          your data, correct it, have it erased, restrict or object to how it is
          used, and receive a copy in a portable form. You can exercise the main
          ones yourself from Settings; for anything else, write to us and we will
          respond within 30 days.
        </p>
        <p>
          You also have the right to complain to your data protection authority —
          in the UK, the Information Commissioner&rsquo;s Office.
        </p>
      </Clause>

      <Clause heading="Contact">
        <p>
          Data questions and deletion requests go to{" "}
          <a href={`mailto:${BRAND.supportEmail}`}>{BRAND.supportEmail}</a>, or
          use the <Link href="/contact">contact page</Link>.
        </p>
      </Clause>

      <LegalFooterNote>
        If this policy changes in a way that affects how your data is used, we
        will say so on this page and update the date at the top before the change
        takes effect.
      </LegalFooterNote>
    </>
  );
}
