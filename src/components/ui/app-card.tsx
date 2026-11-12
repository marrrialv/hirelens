import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The card every product section now sits on.
 *
 * Two registers, one shape. A *tinted* card is the landing page's bento
 * tile: a pastel ground, the title in the tint's own ink, and every piece
 * of data inside on a white tile. A *white* card is the landing page's
 * "one screen" panel: an icon in a small rounded square, the title beside
 * it, a note at the right edge, and the data on raised tiles. The product
 * uses both — tint for the sections that answer a question ("what is
 * costing you", "what is working"), white for the ones that list things
 * (applications, requirements) — so a page reads as a set of answers with
 * the evidence under them, which is the landing page's whole argument.
 *
 * Both registers share the header: a title, an optional note on the right,
 * an optional one-line description under it. `level` picks the heading
 * element so a page keeps a sane outline; `1` is for the page's own title.
 *
 * The tile that goes inside is `.tile` in globals.css: one class, so a tile
 * is one word everywhere.
 */
const COUNT_LENGTH = 20;

export type Tint = "pink" | "mint" | "sky" | "lavender" | "peach" | "lime";

/*
 * The softened text on a tinted card was at 80% of the tint ink, which put
 * the peach and lime cards at 3.9:1 and 4.2:1 — under AA for body text, on
 * the cards that carry "what to do now". 90% keeps the step down from the
 * title and clears 4.8:1 on the weakest tint.
 */
const TINT: Record<Tint, { bg: string; ink: string; soft: string; icon: string }> = {
  pink: { bg: "bg-tint-pink", ink: "text-tint-pink-ink", soft: "text-tint-pink-ink/90", icon: "bg-surface text-tint-pink-ink" },
  mint: { bg: "bg-tint-mint", ink: "text-tint-mint-ink", soft: "text-tint-mint-ink/90", icon: "bg-surface text-tint-mint-ink" },
  sky: { bg: "bg-tint-sky", ink: "text-tint-sky-ink", soft: "text-tint-sky-ink/90", icon: "bg-surface text-tint-sky-ink" },
  lavender: { bg: "bg-tint-lavender", ink: "text-tint-lavender-ink", soft: "text-tint-lavender-ink/90", icon: "bg-surface text-tint-lavender-ink" },
  peach: { bg: "bg-tint-peach", ink: "text-tint-peach-ink", soft: "text-tint-peach-ink/90", icon: "bg-surface text-tint-peach-ink" },
  lime: { bg: "bg-tint-lime", ink: "text-tint-lime-ink", soft: "text-tint-lime-ink/90", icon: "bg-surface text-tint-lime-ink" },
};

export function AppCard({
  tint,
  largeTitle,
  icon: Icon,
  title,
  note,
  description,
  action,
  level = 2,
  id,
  collapsible,
  defaultOpen = false,
  className,
  bodyClassName,
  children,
}: {
  tint?: Tint;
  icon?: React.ComponentType<{ className?: string }>;
  title: React.ReactNode;
  /** Right-aligned, quiet: a count, a source, a caveat. */
  note?: React.ReactNode;
  description?: React.ReactNode;
  /** A control on the header's right, in place of the note. */
  action?: React.ReactNode;
  level?: 1 | 2 | 3;
  id?: string;
  /**
   * Render the body closed, behind its own header.
   *
   * For the sections that are evidence rather than answer. The header still
   * says what is inside and how much of it, so closing one never hides the
   * fact that it exists.
   */
  collapsible?: boolean;
  defaultOpen?: boolean;
  /**
   * The tinted card's old heading size. Only the public example page asks
   * for it: inside the app every card title is `text-h3`, the one size a
   * row or card title has, so a tinted card no longer shouts over a white
   * one beside it.
   */
  largeTitle?: boolean;
  className?: string;
  bodyClassName?: string;
  children?: React.ReactNode;
}) {
  const Heading = level === 1 ? "h1" : level === 3 ? "h3" : "h2";
  const t = tint ? TINT[tint] : null;

  return (
    <section
      id={id}
      data-tint={tint}
      className={cn(
        "relative rounded-[1.25rem] p-4 sm:rounded-3xl sm:p-6",
        /* `app-tint-card`: inside the signed-in app a tinted card is drawn
           white, its tint kept on the icon chip — see globals.css. */
        t ? cn(t.bg, "app-tint-card") : "panel",
        id && "scroll-mt-24",
        className,
      )}
    >
      <header className="flex flex-wrap items-start gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          {Icon ? (
            <span className={cn("mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl", t ? cn(t.icon, "app-tint-icon shadow-card") : "bg-raised text-ink")}>
              <Icon className="size-4" />
            </span>
          ) : null}
          <div className="min-w-0">
            <Heading className={cn("display text-balance", tint && largeTitle ? "text-h2" : "text-h3", t ? cn(t.ink, "app-tint-title") : "text-ink-strong")}>{title}</Heading>
            {description ? (
              <p className={cn("mt-1.5 max-w-2xl text-body leading-relaxed", t ? cn(t.soft, "app-tint-soft") : "text-ink-muted")}>{description}</p>
            ) : null}
          </div>
        </div>
        {/*
          A short note — a count, "2 of 4", "12 of 12" — belongs on the
          title's line at the right edge. A *sentence* does not.

          Both used to go there from `sm` up, and on a desktop card that is
          1,000px wide it put "Where everything is, and how it scored"
          alone against the right rule, a quarter of a metre from the title
          it describes and level with it, so the two read as two unrelated
          headings rather than as a label and its gloss.

          A sentence now always takes its own full-width line under the
          header, where the eye already goes next. Twenty characters is
          the cut, measured against every note in the product: it holds
          "4 applications", "12 of 12", "15 tracked" and "Choose up to 3"
          on the line, and drops "The whole sum, part by part" and
          "nothing left to rewrite" below it.
          The action keeps its place at every width, because it is a
          control and controls belong where the hand expects them.
        */}
        {action ? (
          <div className="shrink-0">{action}</div>
        ) : note ? (
          <p
            className={cn(
              "text-caption",
              typeof note === "string" && note.length <= COUNT_LENGTH
                ? "shrink-0 pt-1.5 text-right"
                : "w-full",
              t ? cn(t.soft, "app-tint-soft") : "text-ink-subtle",
            )}
          >
            {note}
          </p>
        ) : null}
      </header>
      {children && !collapsible ? (
        <div className={cn("mt-4 sm:mt-5", bodyClassName)}>{children}</div>
      ) : null}

      {/*
        Closed by default, and the chevron is the only thing that moves.
        `<details>` rather than state: it works before hydration, the
        browser supplies the keyboard and screen-reader behaviour, and
        Ctrl-F opens a closed section to land on a match inside it.
      */}
      {children && collapsible ? (
        <details className="group/card mt-3" open={defaultOpen}>
          <summary
            className={cn(
              "focus-ring -mx-1 flex cursor-pointer list-none items-center gap-1.5 rounded-lg px-1 py-1.5 text-caption font-medium transition-colors [&::-webkit-details-marker]:hidden",
              t ? cn(t.soft, "app-tint-toggle") : "text-accent",
              "hover:opacity-80",
            )}
          >
            <ChevronDown
              className="size-3.5 transition-transform duration-[var(--dur-fast)] ease-[var(--ease-out)] group-open/card:rotate-180"
              aria-hidden
            />
            <span className="group-open/card:hidden">Show me</span>
            <span className="hidden group-open/card:inline">Hide</span>
          </summary>
          <div className={cn("mt-4 sm:mt-5", bodyClassName)}>{children}</div>
        </details>
      ) : null}
    </section>
  );
}

