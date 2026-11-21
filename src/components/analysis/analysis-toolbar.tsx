"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { useReducedMotion } from "@/components/motion/use-reduced-motion";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { ChevronLeft, Ellipsis } from "lucide-react";
import { jobHeading } from "@/lib/types";
import { CompanyMark } from "@/components/ui/company-logo";
import type { CompanyLogo } from "@/lib/company-logo";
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
  { segment: "", label: "Analysis" },
  { segment: "cv", label: "Rewrites" },
  { segment: "interview", label: "Interview" },
  { segment: "company", label: "Company" },
];

/*
 * On the analysis itself the bar navigates the page, not the site: the four
 * parts of the analysis, with the pill following whichever one you are
 * reading. The interview and company views are one tap away under "More",
 * and in the next steps at the foot of the page.
 */
const SECTIONS = [
  { id: "overview", label: "Overview" },
  { id: "improve", label: "Improve CV" },
  { id: "requirements", label: "Requirements" },
  { id: "full-cv", label: "Full CV" },
];

const MORE_LABEL: Record<string, string> = {
  cv: "All line rewrites",
  interview: "Interview preparation",
  company: "About the company",
};

export function AnalysisToolbar({
  id,
  company,
  role,
  logo,
  backHref,
  backLabel = "Back to your applications",
  example = false,
}: {
  id: string;
  company: string;
  role: string;
  /** The company's logo, looked up on the server; null when unknown. */
  logo: CompanyLogo | null;
  backHref: string;
  backLabel?: string;
  /**
   * On the public example: always the section bar (the other views need an
   * account, so "More" goes), and it rests under the site's own bar.
   */
  example?: boolean;
}) {
  const pathname = usePathname();
  const reduced = useReducedMotion();
  const base = `/analysis/${id}`;
  const onMain = example || pathname === base;
  const [section, setSection] = React.useState("overview");

  const heading = jobHeading(company, role);
  const spring = reduced
    ? { duration: 0 }
    : ({ type: "spring", duration: 0.36, bounce: 0 } as const);

  /* The section crossing the middle of the screen is the one being read. */
  React.useEffect(() => {
    if (!onMain || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting);
        if (visible[0]) setSection(visible[0].target.id);
      },
      { rootMargin: "-40% 0px -55% 0px" },
    );
    for (const item of SECTIONS) {
      const el = document.getElementById(item.id);
      if (el) io.observe(el);
    }
    return () => io.disconnect();
  }, [onMain]);

  const tab = (on: boolean) =>
    cn(
      "focus-ring relative flex h-11 items-center justify-center whitespace-nowrap rounded-full px-2 text-[0.75rem] active:scale-95 sm:px-4 sm:text-body",
      "transition-[color,transform] duration-150",
      on ? "font-medium text-ink-strong" : "text-ink-muted [@media(hover:hover)]:hover:text-ink-strong",
    );

  /* The current section is marked the way the landing page's bar marks the
     current page: a faint wash, not a solid block of colour. */
  const pill = (
    <motion.span
      layoutId="analysis-view-indicator"
      className="absolute inset-0 rounded-full bg-ink/[0.06]"
      transition={spring}
    />
  );

  return (
    <div className={cn("sticky z-30", example ? "top-[4.5rem] sm:top-[4.875rem]" : "top-3")}>
      <div className="mx-auto w-full max-w-[1180px] px-4 sm:px-6 lg:px-8">
        <div
          className={cn(
            "nav-glass relative flex items-center gap-2 overflow-hidden bg-surface/76 p-1.5",
            "backdrop-blur-[28px] backdrop-saturate-[1.8]",
          )}
        >
          {/* How far down the analysis you are: the line is the scroll. */}
          {onMain ? (
            <span aria-hidden className="read-progress app-gradient absolute inset-x-0 bottom-0 h-[2px]" />
          ) : null}
          <Link
            href={backHref}
            aria-label={backLabel}
            className={cn(
              "focus-ring pressable size-11 shrink-0 place-items-center rounded-full text-ink-strong",
              "bg-ink/[0.05] [@media(hover:hover)]:hover:bg-ink/[0.09]",
              onMain ? "hidden sm:grid" : "grid",
            )}
          >
            <ChevronLeft className="size-5" aria-hidden />
          </Link>

          <div className="hidden min-w-0 flex-1 items-center gap-3 lg:flex">
            <CompanyMark name={heading.title} logo={logo} size={36} />
            <p className="min-w-0 truncate text-body">
              <span className="font-semibold text-ink-strong">{heading.title}</span>
              <span className="text-ink-muted"> · {heading.subtitle}</span>
            </p>
          </div>

          {onMain ? (
            <nav
              aria-label="Sections"
              className="grid w-full grid-cols-4 items-center gap-0.5 lg:flex lg:w-auto lg:flex-initial"
            >
              {SECTIONS.map((item) => {
                const on = section === item.id;
                return (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    aria-current={on ? "location" : undefined}
                    onClick={(event) => {
                      event.preventDefault();
                      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
                      document
                        .getElementById(item.id)
                        ?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
                      history.replaceState(null, "", `#${item.id}`);
                      setSection(item.id);
                    }}
                    className={tab(on)}
                  >
                    {on ? pill : null}
                    <span className="relative">{item.label}</span>
                  </a>
                );
              })}
            </nav>
          ) : (
            <nav
              aria-label="Views"
              className="grid w-full grid-cols-4 items-center gap-0.5 lg:flex lg:w-auto lg:flex-initial"
            >
              {VIEWS.map((view) => {
                const href = view.segment ? `${base}/${view.segment}` : base;
                const active = pathname === href;
                return (
                  <Link
                    key={view.segment}
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={tab(active)}
                  >
                    {active ? pill : null}
                    <span className="relative">{view.label}</span>
                  </Link>
                );
              })}
            </nav>
          )}

          {onMain && !example ? (
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <button
                  type="button"
                  aria-label="More views of this job"
                  className="focus-ring hidden size-11 shrink-0 place-items-center rounded-full text-ink-muted hover:bg-ink/[0.05] hover:text-ink-strong sm:grid"
                >
                  <Ellipsis className="size-5" aria-hidden />
                </button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="end"
                  sideOffset={8}
                  className="z-50 min-w-52 rounded-xl border border-line bg-surface p-1 shadow-pop data-[state=open]:animate-fade-in"
                >
                  {VIEWS.slice(1).map((view) => (
                    <DropdownMenu.Item key={view.segment} asChild>
                      <Link
                        href={`${base}/${view.segment}`}
                        className="flex cursor-pointer items-center rounded-lg px-3 py-2 text-caption text-ink outline-none data-[highlighted]:bg-accent-soft data-[highlighted]:text-ink-strong"
                      >
                        {MORE_LABEL[view.segment]}
                      </Link>
                    </DropdownMenu.Item>
                  ))}
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          ) : null}
        </div>
      </div>
    </div>
  );
}
