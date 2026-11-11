import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { signOut } from "@/app/(auth)/actions";
import { UserMenu } from "@/components/app/top-nav";
import { LogoMark } from "@/components/brand/logo";
import { requireUser, toPublicUser } from "@/lib/auth/session";
import { BRAND } from "@/lib/brand";

/**
 * The shell for an app whose home is a document.
 *
 * ## What is not here
 *
 * A sidebar with seven places in it. The product used to be organised
 * around its own objects — a dashboard, an applications list, a compare
 * screen, an inbox, a practice area, a profile — and a person had to
 * learn that map before any of it was useful.
 *
 * The CV is the home now, and a job is a lens laid over it, so the only
 * navigation the product needs is "which job am I looking through" —
 * and that lives on the page itself, as the strip of lenses above the
 * CV. What is left for a shell to carry is three things: the name, the
 * one action that adds a new lens, and the account.
 *
 * Same glass bar as the landing page, on the same field of colour, so
 * signing in does not feel like walking into a different building.
 */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function DeskLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  if (!user.onboarded) redirect("/onboarding");

  return (
    <div className="min-h-screen">
      <header className="pointer-events-none fixed inset-x-0 top-3 z-40 px-3 sm:top-4 sm:px-4">
        <div className="nav-glass pointer-events-auto mx-auto flex h-[52px] max-w-6xl items-center justify-between gap-3 bg-surface/70 pl-4 pr-1.5 backdrop-blur-[28px] backdrop-saturate-[1.8] sm:pl-5">
          <Link
            href="/cv"
            className="focus-ring flex min-h-11 items-center gap-2 rounded-lg text-lead font-semibold text-ink-strong"
          >
            <LogoMark className="size-5 text-brand-mark" />
            {BRAND.name}
          </Link>

          <div className="flex items-center gap-1">
            <Link
              href="/analyze"
              className="focus-ring pressable inline-flex h-9 items-center gap-1.5 rounded-pill bg-accent-fill px-3.5 text-caption font-semibold text-on-accent sm:px-4 sm:text-body"
            >
              <Plus className="size-4" strokeWidth={2.4} aria-hidden />
              Check a job
            </Link>
            <UserMenu user={toPublicUser(user)} signOutAction={signOut} />
          </div>
        </div>
      </header>

      <main id="main" className="pb-20 pt-[84px] sm:pt-[96px]">
        {children}
      </main>
    </div>
  );
}
