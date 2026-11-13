import * as React from "react";
import Link from "next/link";
import { LogoMark } from "@/components/brand/logo";
import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";
import { AmbientLayers } from "@/components/shell/ambient";
import { AppMotion } from "@/components/motion/app-motion";

/**
 * The screens on the way into the app and off its edges — onboarding, a
 * page that is not there, a page that failed — drawn the way the app is:
 * its palette, its lavender ground, the gradient mark. They used the
 * landing page's header and blue, so a 404 or an error inside the app
 * looked like falling out of it.
 */
export function Door({
  children,
  action,
  className,
}: {
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className="app-palette app-canvas flex min-h-screen flex-col">
      <AmbientLayers />
      <header className="mx-auto flex h-16 w-full max-w-[1180px] items-center justify-between px-4 sm:h-[72px] sm:px-6 lg:px-8">
        <Link
          href="/"
          className="focus-ring flex h-11 items-center gap-2.5 rounded-xl text-[1.25rem] font-semibold tracking-[-0.02em] text-ink-strong"
        >
          <LogoMark gradient className="logo-reveal size-6" />
          {BRAND.name}
        </Link>
        {action}
      </header>
      <main id="main" className={cn("door-stage mx-auto flex w-full max-w-[1180px] flex-1 px-4 sm:px-6 lg:px-8", className)}>
        <AppMotion>{children}</AppMotion>
      </main>
    </div>
  );
}

/** The two button shapes the app uses, for screens outside the shell. */
export function DoorAction({
  href,
  children,
  quiet,
}: {
  href: string;
  children: React.ReactNode;
  quiet?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "focus-ring pressable inline-flex h-11 items-center gap-2 rounded-xl px-5 text-body font-semibold",
        quiet ? "bg-surface text-ink-strong shadow-card ring-1 ring-line" : "app-gradient text-on-accent shadow-float",
      )}
    >
      {children}
    </Link>
  );
}
