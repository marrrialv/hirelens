"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { ChevronLeft } from "lucide-react";
import { jobHeading } from "@/lib/types";
import { TINT, tintFor } from "@/components/desk/tints";
import { cn } from "@/lib/utils";

/**
 * The analysis toolbar: one navigation layer, floating, in glass.
 *
 * ## What it replaced
 *
 * Two. A decorative gradient band carried the company name, the location, the
 * date and two buttons; a row of underlined tabs sat beneath it. Between them
 * they occupied about 190 pixels above every analysis and duplicated the job
 * title that the page below then stated again.
 *
 * A native app has one chrome layer and it is a toolbar. Files, Music, Stocks,
 * Settings — the title and the view switcher live in the same bar, the bar
 * floats over the content, and the content starts immediately underneath.
 *
 * ## Why the segmented control instead of tabs
 *
 * Underlined tabs are a web convention that says "these are pages". A segmented
 * control says "these are views of one thing", which is what four aspects of a
 * single analysis actually are. It is also the control Apple uses everywhere
 * for exactly this — Files, Stocks, Health, Maps — and it collapses to a
 * scrollable row on a phone without becoming a different component.
 *
 * ## The moving indicator
 *
 * One shared element that slides between segments, rather than a background
 * appearing and disappearing per item. `layoutId` gives it continuity: the
 * selection is one object that moves, so the eye tracks it instead of
 * re-locating it. This is the single most valuable 200ms in the product.
 */

const VIEWS = [
  { segment: "", label: "Overview" },
  { segment: "cv", label: "CV" },
  { segment: "interview", label: "Interview" },
  { segment: "company", label: "Company" },
];

export function AnalysisToolbar({
  id,
  company,
  role,
  backHref,
}: {
  id: string;
  company: string;
  role: string;
  backHref: string;
}) {
  const pathname = usePathname();
  const reduced = useReducedMotion();
  const base = `/analysis/${id}`;

  const heading = jobHeading(company, role);
  const tint = TINT[tintFor(heading.title)];

  return (
    <div className="sticky top-[76px] z-30 sm:top-[84px]">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <div
          className={cn(
            /* The same glass as the phone's tab bar, and the same width as
               the screen beneath it, so the two share an edge. */
            "nav-glass flex items-center gap-2 rounded-[1.75rem] bg-surface/85 p-1.5 shadow-float",
            "backdrop-blur-[28px] backdrop-saturate-[1.8]",
          )}
        >
          <Link
            href={backHref}
            aria-label="Back to your CV"
            className={cn(
              "focus-ring pressable grid size-11 shrink-0 place-items-center rounded-full text-ink-strong",
              "bg-ink/[0.05] [@media(hover:hover)]:hover:bg-ink/[0.09]",
            )}
          >
            <ChevronLeft className="size-5" aria-hidden />
          </Link>

          {/*
            The job, in its colour: the same initial and tint as its card on
            the hub, so you can see which job this is without reading. It
            truncates rather than wrapping — a toolbar that grows taller as
            the job title gets longer is not a toolbar.
          */}
          <div className="hidden min-w-0 flex-1 items-center gap-3 lg:flex">
            <span
              className={cn(
                "grid size-9 shrink-0 place-items-center rounded-full text-body font-semibold",
                tint.chip,
              )}
            >
              {heading.title.charAt(0).toUpperCase()}
            </span>
            <p className="min-w-0 truncate text-body">
              <span className="font-semibold text-ink-strong">{heading.title}</span>
              <span className="text-ink-muted"> · {heading.subtitle}</span>
            </p>
          </div>

          {/*
            Four tabs that fit, rather than four tabs that scroll.

            `overflow-x-auto` with `shrink-0` pills measured 330px inside a
            261px strip on a phone: "Company" was off the right edge, behind a
            scroller with no affordance, on the screen where a reader is being
            asked to move between four views of their result. Below `lg` the
            row is now a four-column grid — every view visible, each pill an
            equal share of the width, and the targets 44px tall instead of 32.

            The desktop row is unchanged: `lg:flex` restores the auto-width
            pills beside the job title.
          */}
          <nav className="grid w-full grid-cols-4 items-center gap-0.5 lg:flex lg:w-auto lg:flex-initial">
            {VIEWS.map((view) => {
              const href = view.segment ? `${base}/${view.segment}` : base;
              const active = pathname === href;
              return (
                <Link
                  key={view.segment}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "focus-ring relative flex h-11 items-center justify-center rounded-full px-4 text-caption active:scale-95 sm:text-body",
                    "transition-[color,transform] duration-150",
                    active
                      ? "font-semibold text-on-accent"
                      : "text-ink-muted [@media(hover:hover)]:hover:text-ink-strong",
                  )}
                >
                  {active ? (
                    <motion.span
                      layoutId="analysis-view-indicator"
                      className="absolute inset-0 rounded-full bg-accent-fill shadow-float"
                      transition={
                        reduced
                          ? { duration: 0 }
                          : { type: "spring", duration: 0.42, bounce: 0.24 }
                      }
                    />
                  ) : null}
                  <span className="relative">{view.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>
    </div>
  );
}
