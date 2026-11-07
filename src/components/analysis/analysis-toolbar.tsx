"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { ChevronLeft } from "lucide-react";
import { jobHeading } from "@/lib/types";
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

  return (
    <div className="sticky top-[76px] z-30 sm:top-[80px]">
      <div className="container">
        <div
          className={cn(
            /* No max-width. The toolbar has to share an edge with the report
               beneath it, and the report now fills the container — a second cap
               here is what made both of them sit inside the page's own nav. */
            "nav-glass flex items-center gap-3 px-2 py-2",
          )}
        >
          <Link
            href={backHref}
            aria-label="Back"
            className={cn(
              "focus-ring grid size-9 shrink-0 place-items-center rounded-full text-ink-muted",
              "transition-colors duration-[var(--dur-react)] ease-[var(--ease-out)]",
              "hover:bg-sunken/70 hover:text-ink-strong active:opacity-70",
            )}
          >
            <ChevronLeft className="size-[18px]" />
          </Link>

          {/*
            The title truncates rather than wrapping. A toolbar that changes
            height as the job title gets longer is not a toolbar.
          */}
          <div className="hidden min-w-0 flex-1 lg:block">
            <p className="truncate text-caption text-ink-strong">
              {jobHeading(company, role).title}
              <span className="text-ink-subtle"> — {jobHeading(company, role).subtitle}</span>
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
                    "focus-ring relative flex min-h-11 items-center justify-center rounded-[2px] px-3.5 text-caption lg:min-h-0 lg:py-1.5",
                    "transition-colors duration-[var(--dur-react)] ease-[var(--ease-snap)]",
                    active ? "font-semibold text-ink-strong" : "text-print [@media(hover:hover)]:hover:text-ink-strong",
                  )}
                >
                  {active ? (
                    <motion.span
                      layoutId="analysis-view-indicator"
                      /* A tab mark on the rule, not a filled lozenge —
                         the same object as the filter strip, so the two
                         ways of changing what you are looking at agree. */
                      className="absolute inset-x-1 bottom-0 h-[2px] rounded-[1px] bg-accent-fill"
                      transition={
                        reduced
                          ? { duration: 0 }
                          : { type: "spring", stiffness: 480, damping: 40 }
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
