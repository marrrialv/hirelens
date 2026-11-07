import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * A register on the card.
 *
 * ## What this replaces
 *
 * A rounded white rectangle with a drop shadow, in one of six pastel
 * tints, repeated eleven times down a page. The tints were meant as a
 * bento — side by side, each colour meaning something — and the product
 * stacked them vertically, where four pastels in a column read as
 * colour-coding with no key.
 *
 * ## What it is now
 *
 * A section of a printed scorecard: a line of tracked small caps, a rule
 * under it, and the rows beneath. The heading is not a label floating
 * above a box; the *rule* is the component, and everything above it is
 * the column head.
 *
 * There is no tint and no elevation. Emphasis is carried by `weight`,
 * which controls how heavily the head is ruled — the way a scorebook
 * prints its total line heavier than its over lines. One register per
 * page may be `primary`; the rest are plain. A page where everything is
 * emphasised has emphasised nothing, which is what six tints in a column
 * were actually saying.
 */

const COUNT_LENGTH = 20;

export type Weight = "plain" | "primary";

export function AppCard({
  icon: Icon,
  title,
  note,
  description,
  action,
  level = 2,
  id,
  weight = "plain",
  collapsible,
  defaultOpen = false,
  className,
  bodyClassName,
  children,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  title: React.ReactNode;
  /** Right-aligned, in printed ink: a count, a source, a caveat. */
  note?: React.ReactNode;
  description?: React.ReactNode;
  /** A control on the head's right, in place of the note. */
  action?: React.ReactNode;
  level?: 1 | 2 | 3;
  id?: string;
  /**
   * `primary` rules the head heavily and sets the title a step larger.
   * At most one per page — see the note above.
   */
  weight?: Weight;
  /**
   * Render the rows closed, behind the head.
   *
   * For the registers that are evidence rather than answer. The head
   * still says what is inside and how much of it, so closing one never
   * hides the fact that it exists.
   */
  collapsible?: boolean;
  defaultOpen?: boolean;
  className?: string;
  bodyClassName?: string;
  children?: React.ReactNode;
}) {
  const Heading = level === 1 ? "h1" : level === 3 ? "h3" : "h2";
  const primary = weight === "primary";

  const head = (
    <header
      className={cn(
        "flex flex-wrap items-baseline justify-between gap-x-5 gap-y-1.5 pb-2.5",
        primary ? "border-b-2 border-line-heavy" : "border-b border-line-strong",
      )}
    >
      <div className="flex min-w-0 flex-1 items-baseline gap-2.5">
        {Icon ? (
          /* The icon sits on the baseline with the title, in printed ink —
             a mark stamped beside a column head, not a coloured badge in a
             rounded square. */
          <Icon className="size-[15px] shrink-0 translate-y-[2px] text-print" aria-hidden />
        ) : null}
        <Heading
          className={cn(
            "min-w-0 text-balance font-semibold text-ink-strong",
            primary ? "text-h3 tracking-[-0.018em]" : "text-lead tracking-[-0.012em]",
          )}
        >
          {title}
        </Heading>
      </div>
      {action ? (
        <div className="shrink-0">{action}</div>
      ) : note ? (
        /*
          A count sits at the right end of the head's rule. A sentence
          takes its own line.
          
          Sharing the row with the title squeezed "The shape of your
          search" to about 100px on a phone and broke it to one word per
          line. Twenty characters is the cut, measured against every note
          in the product: it holds "12 of 12", "15 tracked" and
          "4 applications" on the line and drops the glosses below it.
        */
        <p
          className={cn(
            "text-caption text-print",
            typeof note === "string" && note.length <= COUNT_LENGTH
              ? "shrink-0 text-right"
              : "order-last w-full sm:order-none sm:w-auto sm:shrink-0 sm:text-right",
          )}
        >
          {note}
        </p>
      ) : null}
    </header>
  );

  const body = children ? (
    <div className={cn("mt-4", bodyClassName)}>{children}</div>
  ) : null;

  return (
    <section
      id={id}
      className={cn("relative px-4 py-5 sm:px-6 sm:py-6", "panel", id && "scroll-mt-24", className)}
    >
      {head}
      {description ? (
        /* Under the rule, not above it: on a printed form the gloss on a
           column head is set below the line it explains. */
        <p className="mt-3 max-w-[64ch] text-body leading-relaxed text-ink-muted">{description}</p>
      ) : null}

      {!collapsible ? body : null}

      {collapsible && children ? (
        <details className="group/card mt-3.5" open={defaultOpen}>
          <summary
            className={cn(
              "focus-ring -mx-1 flex w-fit cursor-pointer list-none items-center gap-1.5 rounded-[2px] px-1 py-1",
              "microlabel text-accent transition-colors [&::-webkit-details-marker]:hidden",
              "[@media(hover:hover)]:hover:text-ink-strong",
            )}
          >
            <ChevronDown
              className="size-3.5 transition-transform duration-[var(--dur-fast)] ease-[var(--ease-out)] group-open/card:rotate-180"
              aria-hidden
            />
            <span className="group-open/card:hidden">Show the working</span>
            <span className="hidden group-open/card:inline">Hide</span>
          </summary>
          <div className={cn("mt-4", bodyClassName)}>{children}</div>
        </details>
      ) : null}
    </section>
  );
}

/**
 * The old tint names, kept so every call site keeps compiling while the
 * screens are converted. A tint maps to nothing: the world has two inks.
 */
export type Tint = "pink" | "mint" | "sky" | "lavender" | "peach" | "lime";
