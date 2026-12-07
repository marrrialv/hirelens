"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { useReducedMotion } from "@/components/motion/use-reduced-motion";
import {
  Bell,
  Crown,
  Dna,
  FileOutput,
  FileText,
  Handshake,
  House,
  Network,
  Settings,
} from "lucide-react";
import { signOut } from "@/app/(auth)/actions";
import { CommandPalette } from "@/components/app/command-palette";
import { UserMenu } from "@/components/app/top-nav";
import { RouteTransition } from "@/components/app/route-transition";
import { AmbientLayers, NavProgress, ScrollReveal } from "@/components/shell/ambient";
import { LogoMark } from "@/components/brand/logo";
import { BRAND } from "@/lib/brand";
import type { PublicUser } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * The signed-in shell, built to Maria's mockups of 2026-11-12.
 *
 * A sidebar of seven places on a desktop, with the plan and the account at
 * its foot; the bell and the account at the top right of the page; and on
 * a phone, where there is no room for a sidebar, the same places as a bar
 * at the bottom where a thumb already is.
 *
 * The palette is set here and only here — see `.app-palette` in
 * globals.css — so the landing page keeps its own blue.
 */

const PLACES = [
  { href: "/home", label: "Dashboard", short: "Dashboard", icon: House, match: ["/home", "/dashboard", "/start"] },
  { href: "/cv", label: "My CVs", short: "My CV", icon: FileText, match: ["/cv", "/profile"] },
  { href: "/dna", label: "Career DNA", short: "DNA", icon: Dna, match: ["/dna"] },
  { href: "/inbox", label: "Job Matches", short: "Matches", icon: Network, match: ["/inbox"] },
  {
    href: "/applications",
    label: "Applications",
    short: "Applications",
    icon: FileOutput,
    match: ["/applications", "/analysis", "/compare", "/analyze"],
  },
  { href: "/interview", label: "Interview Coach", short: "Coach", icon: Handshake, match: ["/interview"] },
  { href: "/settings", label: "Settings", short: "Settings", icon: Settings, match: ["/settings"] },
] as const;

/* A phone gets four: the places visited every session. Matches and
   Settings are one tap away under the bell and the account; Career DNA is
   reached from My CVs, so the My CV tab stays lit on it. */
const TABS = PLACES.filter((p) => ["/home", "/cv", "/applications", "/interview"].includes(p.href)).map((p) =>
  p.href === "/cv" ? { ...p, match: [...p.match, "/dna"] } : p,
);

const isOn = (pathname: string, match: readonly string[]) =>
  match.some((m) => pathname === m || pathname.startsWith(`${m}/`));

export function AppShell({
  user,
  waiting,
  children,
}: {
  user: PublicUser;
  /** Jobs found for you that you have not looked at yet: the bell's dot. */
  waiting: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const reduced = useReducedMotion();

  /* Menus and toasts are portalled to <body>, outside this tree; while the
     shell is on screen the palette is on <body> too, so they match it. */
  React.useEffect(() => {
    document.body.classList.add("app-palette");
    return () => document.body.classList.remove("app-palette");
  }, []);

  const spring = reduced
    ? { duration: 0 }
    : ({ type: "spring", duration: 0.36, bounce: 0 } as const);

  return (
    <div className="app-palette app-canvas min-h-screen">
      <AmbientLayers />
      <NavProgress />
      <ScrollReveal />
      <CommandPalette />

      {/* ---------------------------------------------------- Sidebar --- */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[232px] flex-col border-r border-line bg-surface/75 backdrop-blur-xl lg:flex">
        <Link
          href="/home"
          className="focus-ring mx-4 mt-5 flex h-12 items-center gap-2.5 rounded-xl px-2.5 text-[1.3125rem] font-semibold tracking-[-0.02em] text-ink-strong"
        >
          <LogoMark gradient className="size-6" />
          {BRAND.name}
        </Link>

        <nav aria-label="Main" className="nav-stagger mt-8 flex flex-col gap-1 px-4">
          {PLACES.map((place, index) => {
            const on = isOn(pathname, place.match);
            const Icon = place.icon;
            return (
              <Link
                key={place.href}
                href={place.href}
                aria-current={on ? "page" : undefined}
                style={{ "--i": index } as React.CSSProperties}
                className={cn(
                  "side-place focus-ring relative flex h-11 items-center gap-3 rounded-xl px-3 text-[0.9375rem] transition-colors duration-150",
                  on
                    ? "font-semibold text-accent"
                    : "text-ink-muted [@media(hover:hover)]:hover:bg-ink/[0.035] [@media(hover:hover)]:hover:text-ink-strong",
                )}
              >
                {on ? (
                  <motion.span
                    layoutId="sidebar-pill"
                    className="absolute inset-0 rounded-xl bg-accent-soft ring-1 ring-accent/10"
                    transition={spring}
                  />
                ) : null}
                <Icon className="relative size-[18px] shrink-0" aria-hidden />
                <span className="relative">{place.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto px-4 pb-4">
          {user.plan !== "pro" ? (
            <div className="rounded-2xl border border-line bg-surface p-4 shadow-card">
              <p className="flex items-center gap-2 text-caption font-semibold text-ink-strong">
                <Crown className="size-4 text-[hsl(38_95%_52%)]" aria-hidden />
                Upgrade to Pro
              </p>
              <p className="mt-1.5 text-[0.8125rem] leading-snug text-ink-muted">
                Unlock the interview coach and check as many jobs as you like.
              </p>
              <Link
                href="/settings#plan"
                className="focus-ring pressable mt-3 flex h-9 items-center justify-center rounded-xl bg-ink-strong text-caption font-semibold text-surface"
              >
                Upgrade
              </Link>
            </div>
          ) : null}
          <div className="mt-4 border-t border-line pt-3">
            <UserMenu user={user} signOutAction={signOut} variant="sidebar" />
          </div>
        </div>
      </aside>

      {/* --------------------------------------------------- The page --- */}
      <div className="lg:pl-[232px]">
        {/* Not sticky: in the mockups the bell and the account sit at the top
            of the page and scroll away with it. A phone gets around with the
            tabs at the bottom. */}
        <header className="relative z-30 flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:h-[72px] lg:justify-end lg:px-8">
          <Link
            href="/home"
            className="focus-ring flex h-11 items-center gap-2 rounded-xl text-lead font-semibold text-ink-strong lg:hidden"
          >
            <LogoMark gradient className="size-6" />
            {BRAND.name}
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/inbox"
              aria-label={waiting ? `Jobs found for you: ${waiting} new` : "Jobs found for you"}
              className="focus-ring pressable relative grid size-10 place-items-center rounded-full bg-surface/80 text-ink-strong ring-1 ring-line backdrop-blur"
            >
              <Bell className="size-[18px]" aria-hidden />
              {waiting ? (
                <span className="absolute right-2 top-2 size-2 rounded-full bg-accent-fill ring-2 ring-surface" />
              ) : null}
            </Link>
            <UserMenu user={user} signOutAction={signOut} variant="plain" />
          </div>
        </header>

        <main
          id="main"
          className="app-shell pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-2 lg:pb-16 lg:pt-0"
        >
          <RouteTransition>{children}</RouteTransition>
        </main>
      </div>

      {/* ----------------------------------------------- Phone tabs --- */}
      <nav
        aria-label="Main"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:hidden"
      >
        {/* The landing page's bar, at the bottom: frosted glass, a hairline
            edge, quiet labels, and the current tab marked by a faint wash
            rather than a solid block of colour. A little more opaque than the
            landing bar, because it always sits over content and not every
            phone browser blurs what is behind it. */}
        <ul className="nav-glass pointer-events-auto mx-auto grid max-w-md grid-cols-4 gap-0.5 bg-surface/85 p-1 backdrop-blur-[28px] backdrop-saturate-[1.8]">
          {TABS.map((tab) => {
            const on = isOn(pathname, tab.match);
            const Icon = tab.icon;
            return (
              <li key={tab.href}>
                <Link
                  href={tab.href}
                  aria-current={on ? "page" : undefined}
                  className={cn(
                    "focus-ring relative flex h-12 flex-col items-center justify-center gap-1 rounded-full text-[0.6875rem] transition-[color,transform] duration-150 active:scale-95",
                    on ? "font-medium text-ink-strong" : "text-ink-muted",
                  )}
                >
                  {on ? (
                    <motion.span
                      layoutId="phone-tab-pill"
                      className="absolute inset-0 rounded-full bg-ink/[0.06]"
                      transition={spring}
                    />
                  ) : null}
                  <Icon className="relative size-[18px]" aria-hidden />
                  <span className="relative leading-none">{tab.short}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
