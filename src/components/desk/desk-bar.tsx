import Link from "next/link";
import { Plus } from "lucide-react";
import { signOut } from "@/app/(auth)/actions";
import { CommandPalette } from "@/components/app/command-palette";
import { UserMenu } from "@/components/app/top-nav";
import { DeskNav } from "@/components/desk/desk-nav";
import { LogoMark } from "@/components/brand/logo";
import type { PublicUser } from "@/lib/types";
import { BRAND } from "@/lib/brand";

/**
 * The one bar, on every signed-in screen.
 *
 * The name, the one action that adds a new lens, and the account. That is
 * all a shell has to carry in an app whose home is a document and whose
 * navigation is the strip of jobs on that document.
 *
 * It replaces a 232px sidebar with seven places in it on a desktop, a
 * floating pill of five links on a tablet, and a five-tab bar on a phone —
 * three different navigations for one product, each asking the reader to
 * learn the product's own objects before any of it was useful.
 *
 * Shared by the CV home and by every deeper screen, so opening "every
 * number" or the interview practice does not drop you into a different
 * app with a different way of getting around. The mark always goes home.
 *
 * Same glass as the landing page, on the same field of colour.
 */
export function DeskBar({ user }: { user: PublicUser }) {
  return (
    <header className="pointer-events-none fixed inset-x-0 top-3 z-40 px-3 sm:top-4 sm:px-4">
      {/* Ctrl+K still works everywhere; the palette has no visible chrome. */}
      <CommandPalette />
      <div className="nav-glass pointer-events-auto mx-auto flex h-[52px] max-w-6xl items-center justify-between gap-3 bg-surface/70 pl-4 pr-1.5 backdrop-blur-[28px] backdrop-saturate-[1.8] sm:pl-5">
        <Link
          href="/home"
          className="focus-ring flex min-h-11 items-center gap-2 rounded-lg text-lead font-semibold text-ink-strong"
        >
          <LogoMark className="size-5 text-brand-mark" />
          {BRAND.name}
        </Link>

        <DeskNav />

        <div className="flex items-center gap-1">
          <Link
            href="/analyze"
            className="focus-ring pressable inline-flex h-9 items-center gap-1.5 rounded-pill bg-accent-fill px-3.5 text-caption font-semibold text-on-accent sm:px-4 sm:text-body"
          >
            <Plus className="size-4" strokeWidth={2.4} aria-hidden />
            Check a job
          </Link>
          <UserMenu user={user} signOutAction={signOut} />
        </div>
      </div>
    </header>
  );
}
