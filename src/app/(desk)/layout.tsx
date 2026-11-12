import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/shell/app-shell";
import { requireUser, toPublicUser } from "@/lib/auth/session";
import { countWaitingLeads } from "@/lib/db/store";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

/** The dashboard and My CV, in the same shell as every other screen. */
export default async function DeskLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  if (!user.onboarded) redirect("/onboarding");

  const waiting = await countWaitingLeads(user.id);

  return (
    <AppShell user={toPublicUser(user)} waiting={waiting}>
      {children}
    </AppShell>
  );
}
