import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/shell/app-shell";
import { AppMotion } from "@/components/motion/app-motion";
import { requireUser, toPublicUser } from "@/lib/auth/session";
import { countWaitingLeads } from "@/lib/db/store";

/**
 * Nothing behind sign-in is ever indexed. robots.txt already disallows these
 * paths, but that file is advisory; this tag is the instruction a crawler
 * actually obeys if it reaches a page.
 */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

/**
 * Every signed-in screen sits in the same shell: the sidebar, the bell and
 * the account, and the bottom tabs on a phone. See `AppShell`.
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

  const waiting = await countWaitingLeads(user.id);

  return (
    <AppMotion>
      <AppShell user={toPublicUser(user)} waiting={waiting}>
        {children}
      </AppShell>
    </AppMotion>
  );
}
