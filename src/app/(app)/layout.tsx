import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DeskBar } from "@/components/desk/desk-bar";
import { DeskTabs } from "@/components/desk/desk-nav";
import { RouteTransition } from "@/components/app/route-transition";
import { requireUser, toPublicUser } from "@/lib/auth/session";

/**
 * Nothing behind sign-in is ever indexed. robots.txt already disallows these
 * paths, but that file is advisory; this tag is the instruction a crawler
 * actually obeys if it reaches a page.
 */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

/**
 * The shell for every screen that is not the home.
 *
 * ## What changed
 *
 * This used to mount a sidebar of seven places on a desktop, a pill of five
 * links on a tablet and a five-tab bar on a phone. The app is organised
 * around the reader's CV now — `/cv`, with each job as a lens laid over it
 * — so these screens are details you open *from* the CV, not places with a
 * map of their own.
 *
 * They get the same single bar as the home: the mark goes back to the CV,
 * one button checks a new job, and the account menu holds everything you
 * reach for only now and then. One way of getting around, at every width.
 */
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();

  // Onboarding is a hard gate: the product cannot say anything useful without
  // a target role and a CV.
  if (!user.onboarded) redirect("/onboarding");

  return (
    <div className="min-h-screen">
      <DeskBar user={toPublicUser(user)} />
      {/* `app-shell` caps every page's container, so the bar and the content
          share one column edge — see globals.css. */}
      <main id="main" className="app-shell pb-[calc(7rem+env(safe-area-inset-bottom))] pt-[84px] sm:pt-[96px] md:pb-20">
        {/* Animates on a real change of screen, never on a filter tick —
            see route-transition. */}
        <RouteTransition>{children}</RouteTransition>
      </main>
      <DeskTabs />
    </div>
  );
}
