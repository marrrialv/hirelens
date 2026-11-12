"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Plus } from "lucide-react";
import { JobTile, type JobCardData } from "@/components/desk/tile";
import { cn } from "@/lib/utils";

/**
 * Every job you are tracking, as cards you can sort by where they stand.
 *
 * ## Filtering moves the cards, it does not reload the page
 *
 * The filters used to be links, so choosing "Interviewing" was a trip to
 * the server and a new page with fewer rows on it. Here they are a choice
 * on the screen: the cards that no longer belong shrink away, the ones
 * that stay slide into the gaps, and the pill under the filter slides to
 * the one you picked. The address still changes, so a filtered view can
 * be bookmarked or sent to someone — it just no longer costs a reload.
 *
 * Nothing animates on the first paint: the page arrives from the server
 * already showing the right cards, at rest. The movement is the answer to
 * a tap, never a show on arrival.
 */

export interface BoardJob extends JobCardData {
  group: string;
}

export interface BoardGroup {
  key: string;
  label: string;
}

export function JobsBoard({
  jobs,
  groups,
  initial,
}: {
  jobs: BoardJob[];
  groups: BoardGroup[];
  initial: string | null;
}) {
  const reduced = useReducedMotion();
  const [active, setActive] = React.useState<string | null>(
    initial && groups.some((g) => g.key === initial) ? initial : null,
  );

  const choose = (key: string | null) => {
    setActive(key);
    const url = key ? `${window.location.pathname}?stage=${key}` : window.location.pathname;
    window.history.replaceState(null, "", url);
  };

  const visible = active ? jobs.filter((job) => job.group === active) : jobs;
  const filters = [
    { key: null, label: "All", count: jobs.length },
    ...groups
      .map((g) => ({ key: g.key, label: g.label, count: jobs.filter((j) => j.group === g.key).length }))
      .filter((g) => g.count > 0),
  ];

  const spring = reduced
    ? { duration: 0 }
    : ({ type: "spring", duration: 0.45, bounce: 0.16 } as const);

  return (
    <section className="mt-8 sm:mt-10">
      <div
        role="tablist"
        aria-label="Filter by stage"
        className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden"
      >
        {filters.map((filter) => {
          const on = active === filter.key;
          return (
            <button
              key={filter.key ?? "all"}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => choose(filter.key)}
              className={cn(
                "focus-ring relative flex h-10 shrink-0 items-center gap-2 rounded-pill px-4 text-body transition-colors duration-150 active:scale-[0.97]",
                on ? "font-semibold text-on-accent" : "text-ink-muted [@media(hover:hover)]:hover:text-ink-strong",
              )}
            >
              {on ? (
                <motion.span
                  layoutId="jobs-filter-pill"
                  className="absolute inset-0 rounded-pill bg-accent-fill shadow-float"
                  transition={spring}
                />
              ) : null}
              <span className="relative">{filter.label}</span>
              <span
                className={cn(
                  "tabular relative rounded-pill px-1.5 text-caption",
                  on ? "bg-surface/25" : "bg-ink/[0.06]",
                )}
              >
                {filter.count}
              </span>
            </button>
          );
        })}
      </div>

      <motion.ul
        layout={!reduced}
        className="stagger mt-5 grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
      >
        <AnimatePresence mode="popLayout" initial={false}>
          {visible.map((job) => (
            <motion.li
              key={job.id}
              layout={!reduced}
              initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.88 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.88 }}
              transition={spring}
              className="min-w-0"
            >
              <JobTile job={job} className="h-full w-full" />
            </motion.li>
          ))}
          <motion.li key="add" layout={!reduced} transition={spring} className="min-w-0">
            <Link
              href="/analyze"
              className="hub-tile focus-ring grid h-full min-h-[18rem] place-items-center rounded-3xl border-2 border-dashed border-line-strong bg-surface/50 p-4"
            >
              <span className="relative z-[2] text-center">
                <span className="hub-icon mx-auto grid size-12 place-items-center rounded-full bg-accent-fill text-on-accent">
                  <Plus className="size-6" aria-hidden />
                </span>
                <span className="mt-3 block text-lead font-semibold text-ink-strong">Check a new job</span>
                <span className="mt-1 block text-caption text-ink-muted">Paste it. Two minutes.</span>
              </span>
            </Link>
          </motion.li>
        </AnimatePresence>
      </motion.ul>
    </section>
  );
}
