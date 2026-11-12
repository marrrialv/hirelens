import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DeskBar } from "@/components/desk/desk-bar";
import { DeskTabs } from "@/components/desk/desk-nav";
import { RouteTransition } from "@/components/app/route-transition";
import { requireUser, toPublicUser } from "@/lib/auth/session";

/**
 * The shell for the home: your CV.
 *
 * No sidebar. "Which job am I looking through" is the only navigation the
 * home needs, and it lives on the page itself as the strip of lenses above
 * the CV. See `DeskBar` for what the bar carries and why.
 */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function DeskLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  if (!user.onboarded) redirect("/onboarding");

  return (
    <div className="min-h-screen">
      <DeskBar user={toPublicUser(user)} />
      <main id="main" className="pb-[calc(7rem+env(safe-area-inset-bottom))] pt-[84px] sm:pt-[96px] md:pb-20">
        <RouteTransition>{children}</RouteTransition>
      </main>
      <DeskTabs />
    </div>
  );
}
