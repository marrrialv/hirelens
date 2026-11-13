import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { TextReveal } from "@/components/motion/text-reveal";

/**
 * The top of a signed-in screen, as in the mockups: a bold title, one
 * plain line under it, and the screen's actions on the right.
 */
export function PageHeader({
  title,
  line,
  actions,
  className,
}: {
  title: string;
  line?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn(
        "stagger flex flex-wrap items-end justify-between gap-x-6 gap-y-4 pb-6 pt-1",
        className,
      )}
    >
      <div className="min-w-0">
        <h1 className="text-balance text-[2rem] font-bold leading-tight tracking-[-0.03em] text-ink-strong sm:text-[2.25rem]">
          <TextReveal text={title} />
        </h1>
        {line ? <p className="mt-1.5 max-w-[60ch] text-body text-ink-muted">{line}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2.5">{actions}</div> : null}
    </header>
  );
}

/** The two button shapes every header uses: the gradient one and a quiet one. */
export function HeaderAction({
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
        quiet
          ? "bg-surface text-ink-strong shadow-card ring-1 ring-line"
          : "app-gradient text-on-accent shadow-float",
      )}
    >
      {children}
    </Link>
  );
}
