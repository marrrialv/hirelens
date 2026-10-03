import { MarketingFooter } from "@/components/marketing/chrome";
import { MarketingNav } from "@/components/marketing/nav";

/**
 * The shell for the policy pages.
 *
 * These exist because the product stores full CV text — employment history,
 * education, and whatever else a person's CV happens to contain — which is
 * personal data under the GDPR and the UK GDPR. Collecting it with no privacy
 * policy, no terms and no contact route is not a gap in the marketing site; it
 * is operating without the thing that makes the collection lawful.
 *
 * They share a layout because three pages that disagree about their own
 * typography read as three pages written at three different times, which is
 * exactly the impression a policy page must not give.
 *
 * A note for whoever maintains this: the wording describes what the code
 * actually does, and it was written by reading the code rather than by adapting
 * a template. That makes it accurate, which is the hard part — but accurate is
 * not the same as legally sufficient in every jurisdiction you operate in. Have
 * a solicitor read it before you rely on it.
 */
export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <MarketingNav />

      <main id="main" className="flex-1 pt-24">
        <div className="container py-16 sm:py-20">
          {/*
            A measure of about 68 characters. Policy text is read in long
            paragraphs by someone who is usually hunting for one specific
            sentence, and a full-width column is where that reader gives up.
          */}
          {/* The policy on a card, like every other reading surface now that
              the ground carries colour. */}
          <div className="panel mx-auto w-full max-w-[min(100%,68ch+6rem)] px-6 py-10 sm:px-12 sm:py-14">{children}</div>
        </div>
      </main>

      <MarketingFooter />
    </div>
  );
}
