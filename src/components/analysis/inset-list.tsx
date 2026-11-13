"use client";

import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import { useReducedMotion } from "@/components/motion/use-reduced-motion";
import { DURATION, EASE_SNAP } from "@/lib/motion";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The inset grouped list, borrowed from Settings.
 *
 * ## Why this shape and not cards
 *
 * The analysis rendered one bordered card per finding. Eight findings meant
 * eight rounded rectangles stacked down a page, each with its own edge, its own
 * padding and its own internal layout — and the eye reads that as eight
 * unrelated objects rather than as one ranked list. Ranking is the entire point
 * of the section, and cards actively destroy it.
 *
 * Apple's own answer, used in Settings, Files, Wallet and half of Health, is the
 * **inset group**: one rounded white container on a tinted ground, with its
 * items separated by hairlines that stop short of the edge. It reads as a single
 * object containing an ordered list, which is what it is. It also collapses the
 * per-item chrome to nothing — a row is a row.
 *
 * ## The dividers are the exception, not a breach
 *
 * This product removed decorative rules everywhere. These are not decorative:
 * they mark where one item ends and the next begins inside a shared container,
 * which is the one job a rule does that whitespace cannot do as compactly. They
 * are inset from the leading edge, the way a native list insets them, so the
 * group still reads as one shape rather than a stack of bands.
 *
 * ## Expansion happens in place
 *
 * A row opens downward and pushes the rest of the list, rather than opening a
 * sheet or navigating away. The reader keeps their position in the ranking,
 * which matters when the ranking is the information.
 */

export function InsetGroup({
  label,
  footnote,
  children,
  className,
}: {
  /** Sits above the group, quiet and small. Never inside it. */
  label?: React.ReactNode;
  /** Sits below it, for a caveat or a definition. */
  footnote?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("min-w-0", className)}>
      {label ? (
        <h3 className="mb-2.5 px-1 text-caption font-normal text-ink-subtle">
          {label}
        </h3>
      ) : null}
      <div className="overflow-hidden rounded-xl bg-surface">{children}</div>
      {footnote ? (
        <p className="mt-2.5 px-1 text-caption leading-relaxed text-ink-subtle">
          {footnote}
        </p>
      ) : null}
    </section>
  );
}

/**
 * One row, optionally expandable.
 *
 * `leading` is a state mark, `trailing` a value — the two positions a native
 * list row uses, and keeping them fixed is what lets the eye scan a column of
 * rows without re-parsing each one.
 */
export function InsetRow({
  leading,
  title,
  subtitle,
  trailing,
  children,
  defaultOpen = false,
  first = false,
}: {
  leading?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  trailing?: React.ReactNode;
  /** Expandable content. Omit for a static row. */
  children?: React.ReactNode;
  defaultOpen?: boolean;
  /** Suppresses the divider on the first row of a group. */
  first?: boolean;
}) {
  const reduced = useReducedMotion();
  const [open, setOpen] = React.useState(defaultOpen);
  const expandable = Boolean(children);

  const body = (
    <>
      {leading ? <span className="mt-[3px] shrink-0">{leading}</span> : null}
      <span className="min-w-0 flex-1">
        <span className="block text-body text-ink-strong">{title}</span>
        {subtitle ? (
          <span className="mt-1 block text-caption leading-relaxed text-ink-muted">
            {subtitle}
          </span>
        ) : null}
      </span>
      {trailing ? <span className="mt-[1px] shrink-0">{trailing}</span> : null}
      {expandable ? (
        <ChevronRight
          className={cn(
            "mt-[3px] size-4 shrink-0 text-ink-subtle transition-transform duration-[var(--dur-fast)] ease-[var(--ease-out)]",
            open && "rotate-90",
          )}
          aria-hidden
        />
      ) : null}
    </>
  );

  return (
    <div
      className={cn(
        // The divider is inset from the leading edge, native-style, so the
        // group keeps reading as one shape.
        !first && "border-t border-line/70",
      )}
    >
      {expandable ? (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className={cn(
            "focus-ring flex w-full items-start gap-3.5 px-4 py-3.5 text-left sm:px-5",
            "transition-colors duration-[var(--dur-react)] ease-[var(--ease-out)]",
            "hover:bg-raised active:bg-sunken/60",
            open && "bg-raised",
          )}
        >
          {body}
        </button>
      ) : (
        <div className="flex items-start gap-3.5 px-4 py-3.5 sm:px-5">{body}</div>
      )}

      <AnimatePresence initial={false}>
        {open && expandable ? (
          <motion.div
            initial={reduced ? false : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={
              reduced ? { duration: 0 } : { duration: DURATION.fast, ease: EASE_SNAP }
            }
            className="overflow-hidden"
          >
            <div className="border-t border-line/50 bg-raised px-4 pb-5 pt-4 sm:px-5">
              {children}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

/**
 * The state mark: a filled dot, and nothing more.
 *
 * Colour is the only encoding here and it carries one bit — evidenced or not —
 * with amber for the middle. Everything else about the row is words, because a
 * legend is a tax on every reader and a dot that needs one is decoration.
 */
export function StateDot({ tone }: { tone: "negative" | "caution" | "positive" }) {
  return (
    <span
      aria-hidden
      className={cn(
        "block size-[7px] rounded-full",
        tone === "negative" && "bg-negative-fill",
        tone === "caution" && "bg-caution-fill",
        tone === "positive" && "bg-positive-fill",
      )}
    />
  );
}

/**
 * A points value, right-aligned in the trailing slot.
 *
 * Set in tabular figures so a column of them aligns on the digit rather than
 * on the glyph — the difference between a list you can scan and one you have to
 * read.
 */
/**
 * What a finding is worth, and what it costs.
 *
 * ## Why two numbers
 *
 * `points` is what rewriting can win back. It is zero for a requirement the
 * candidate does not meet, because no wording change creates experience — and
 * that used to render as nothing at all, so the requirements a reader most
 * obviously fails appeared to cost them nothing.
 *
 * `cost` is what the row is taking off the score today. Showing it lets the
 * page say the true and useful thing about an unmeetable requirement: *this is
 * costing you 9 points and no rewrite recovers them.* A reader can then decide
 * whether to apply anyway, which is a decision the product should support
 * rather than obscure.
 */
export function PointsBadge({ points, cost }: { points: number; cost?: number }) {
  if (points > 0) {
    return <span className="tabular text-body text-ink-subtle">+{points}</span>;
  }
  if (cost && cost > 0) {
    return (
      <span
        className="tabular text-body text-ink-subtle"
        title="Points this is costing your score. No rewrite recovers them — the experience itself is what is missing."
      >
        −{cost}
      </span>
    );
  }
  return null;
}
