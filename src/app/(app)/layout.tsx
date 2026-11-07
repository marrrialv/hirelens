import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TopNav } from "@/components/app/top-nav";
import { SideNav } from "@/components/app/side-nav";
import { RouteTransition } from "@/components/app/route-transition";
import { requireUser, toPublicUser } from "@/lib/auth/session";
import { signOut } from "@/app/(auth)/actions";

/**
 * Nothing behind sign-in is ever indexed. robots.txt already disallows these
 * paths, but that file is advisory; this tag is the instruction a crawler
 * actually obeys if it reaches a page.
 */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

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
    <div className="flex min-h-screen flex-col lg:flex-row">
      {/*
        The spine on a desktop; the top pill keeps the account menu and the
        search, and the phone keeps its bottom tabs. See side-nav.
      */}
      <SideNav />
      <div className="flex min-w-0 flex-1 flex-col">
      <TopNav user={toPublicUser(user)} signOutAction={signOut} />
      {/*
        Both bars float free of the document, so neither reserves space and the
        page has to leave room for both.

        Top: a 16px gap plus the 52px bubble. Mobile used to need 132px for a
        second row of tabs inside the header; that row is now a bottom bar, so
        the top inset is the same on every size.

        Bottom: the tab bar is a 56px pill floating 12px above the
        home-indicator inset, and the last card on a page must not sit under
        it. `pb-24` alone left content readable but untappable behind the bar
        on a phone.
      */}
      {/* `app-shell` caps every page's container at the nav pill's width, so
          the bar and the content share one column edge — see globals.css. */}
      <main id="main" className="app-shell flex-1 pt-[84px] pb-[calc(5rem+4.25rem+env(safe-area-inset-bottom))] md:pt-[104px] md:pb-24">
        {/* Keyed on the pathname, so filtering a list does not re-enter the
            whole screen — see route-transition. */}
        <RouteTransition>{children}</RouteTransition>
      </main>
      </div>
    </div>
  );
}
