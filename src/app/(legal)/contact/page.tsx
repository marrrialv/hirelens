import type { Metadata } from "next";
import Link from "next/link";
import { Mail } from "lucide-react";
import { BRAND } from "@/lib/brand";
import { Clause, LegalHeader, Rows } from "../_parts";

export const metadata: Metadata = {
  title: "Contact",
  description: `How to reach ${BRAND.name} — support, Pro access, data requests and account recovery.`,
};

/**
 * Contact.
 *
 * A mailto page rather than a form, deliberately. A contact form needs an email
 * provider to deliver anything, and this product sends no email at all yet —
 * a form that silently drops messages is worse than no form. When transactional
 * email is connected, this is where the form goes.
 *
 * Account recovery is listed because there is no password reset flow yet, so
 * writing here is genuinely the only route back into a locked-out account. That
 * is worth saying out loud rather than leaving someone to discover it.
 */
export default function ContactPage() {
  return (
    <>
      <LegalHeader
        title="Contact"
        updated="25 August 2026"
        summary="One address, read by a person. Here is what to expect for each kind of message."
      />

      <a
        href={`mailto:${BRAND.supportEmail}`}
        className="focus-ring group flex items-center gap-4 rounded-xl bg-surface px-5 py-5 transition-colors hover:bg-raised"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-soft">
          <Mail className="size-4 text-accent" aria-hidden />
        </span>
        <span className="min-w-0">
          <span className="block text-caption text-ink-subtle">Write to us</span>
          <span className="block truncate text-lead font-semibold text-ink-strong">
            {BRAND.supportEmail}
          </span>
        </span>
      </a>

      <Clause heading="What to write about">
        <Rows
          items={[
            {
              term: "Pro access",
              detail:
                "Pro is not self-serve yet — we are still connecting payments, so we set accounts up by hand. Tell us the email you signed up with.",
            },
            {
              term: "Can't sign in",
              detail:
                "There is no automatic password reset yet, so this is the only way back into a locked-out account. Write from the address you registered with.",
            },
            {
              term: "Data and deletion",
              detail: (
                <>
                  You can delete your CV or your whole account yourself from
                  Settings. For a copy of your data, or anything else covered by
                  the <Link href="/privacy">privacy policy</Link>, write to us
                  and we will reply within 30 days.
                </>
              ),
            },
            {
              term: "A listing parsed badly",
              detail:
                "Genuinely useful to us — send the listing text or the URL. Job descriptions vary enormously and real examples are how the parser improves.",
            },
            {
              term: "Something looks wrong",
              detail:
                "If the product told you something about your CV that isn't true, we want to know. Include the company and role so we can find the analysis.",
            },
          ]}
        />
      </Clause>

      <Clause heading="What we won't do">
        <p>
          We never contact an employer on your behalf, and we never share your
          CV with anyone. If you get a message claiming to be us asking for your
          password, it is not from us — we will never ask for it.
        </p>
      </Clause>
    </>
  );
}
