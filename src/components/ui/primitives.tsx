import * as React from "react";
import Link from "next/link";
import { cva, type VariantProps } from "class-variance-authority";
import { Reveal } from "@/components/motion/reveal";
import { cn } from "@/lib/utils";
import { TextReveal } from "@/components/motion/text-reveal";

/* ----------------------------------------------------------------- Card --- */

/**
 * Cards are generously rounded and defined by a hairline border rather than a
 * shadow. White by default so a card stays legible on both the white canvas
 * and the tinted section fill; `tone="filled"` is the opt-in tint for cards
 * that need to read as a surface on a white page.
 */
/**
 * `Card` is the whole product's surface, so it carries the surface language.
 *
 * The analysis page had been given `.panel` — a gradient fill, a lit top edge,
 * violet-tinted depth — while every other route still rendered
 * `border-line bg-surface`, flat. Thirty-five call sites across sixteen files
 * were one class away from matching, and the fix was never to visit sixteen
 * files: it was to change the component they already share.
 *
 * `tone="filled"` keeps its distinct job — a tinted surface sitting *on* a
 * panel — so it deliberately does not inherit the gradient. Two surfaces at the
 * same depth would cancel each other out.
 */
export function Card({
  className,
  tone = "plain",
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { tone?: "filled" | "plain" }) {
  return (
    <div
      className={cn(
        tone === "filled"
          ? "rounded-2xl bg-raised"
          : "panel",
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("px-5 py-4", className)} {...props} />;
}

export function CardTitle({
  className,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={cn("display text-h3 text-ink-strong", className)}
      {...props}
    />
  );
}

export function CardDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p className={cn("mt-1 text-body leading-relaxed text-ink-muted", className)} {...props} />
  );
}

export function CardContent({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("px-5 pb-5", className)} {...props} />;
}

export function CardFooter({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      // A footer is set apart by sitting on its own quiet surface, not by a
      // rule drawn across the card it is already inside.
      className={cn("flex items-center gap-3 bg-raised/50 px-5 py-3.5", className)}
      {...props}
    />
  );
}

/* ---------------------------------------------------------------- Badge --- */

/*
 * A chip, on Apple's proportions.
 *
 * Theirs are small: 12px type, generous horizontal padding, fully round, and
 * filled with a tint rather than outlined. The outline variant survives for the
 * one place a chip has to sit on a coloured ground where a tint would not read,
 * but a bordered chip beside a filled one looks like two components.
 *
 * 12px rather than 14 matters more than it sounds. A chip set at body size
 * competes with the text it is annotating; at 12 it reads as metadata, which is
 * what a chip always is.
 */
const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-pill px-2.5 py-1 text-meta font-normal leading-none",
  {
    variants: {
      tone: {
        neutral: "bg-sunken text-ink-strong",
        outline: "border border-line-strong text-ink-muted",
        accent: "bg-accent-soft text-accent",
        positive: "bg-positive-soft text-positive",
        caution: "bg-caution-soft text-caution",
        negative: "bg-negative-soft text-negative",
        solid: "bg-ink-strong text-ink-inverted",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}

/* ---------------------------------------------------------------- Input --- */

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      /*
       * Apple's field is a filled shape, not an outlined one.
       *
       * Theirs sits on a light grey fill with no border at rest, and gains a
       * blue focus ring when you land in it. An outlined box on every input is
       * the Bootstrap idiom, and on a form of six fields it draws six
       * rectangles the eye has to parse before it reads a single label.
       *
       * The fill does the same job with no edge: you can see where to type,
       * and the page stays quiet until you interact with it.
       */
      "focus-ring h-11 w-full rounded-md border border-transparent bg-sunken/70 px-3.5 text-body text-ink-strong transition-colors duration-[var(--dur-react)] placeholder:text-ink-subtle hover:bg-sunken focus:bg-surface focus:border-accent disabled:cursor-not-allowed disabled:opacity-50",
      className,
    )}
    {...props}
  />
));
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "focus-ring w-full rounded-md border border-transparent bg-sunken/70 px-3.5 py-3 text-body leading-relaxed text-ink-strong transition-colors duration-[var(--dur-react)] placeholder:text-ink-subtle hover:bg-sunken focus:bg-surface focus:border-accent disabled:cursor-not-allowed disabled:opacity-50",
      className,
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      "focus-ring h-11 w-full appearance-none rounded-md border border-transparent bg-sunken/70 bg-[length:14px] bg-[right_0.7rem_center] bg-no-repeat px-3.5 pr-9 text-body text-ink-strong transition-colors duration-[var(--dur-react)] hover:bg-sunken focus:border-accent focus:bg-surface",
      className,
    )}
    style={{
      backgroundImage:
        "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='%236E6E73' stroke-width='1.6'%3E%3Cpath d='M4 6l4 4 4-4'/%3E%3C/svg%3E\")",
    }}
    {...props}
  >
    {children}
  </select>
));
Select.displayName = "Select";

export function Label({
  className,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn("block text-body font-semibold text-ink", className)}
      {...props}
    />
  );
}

export function Field({
  label,
  hint,
  error,
  htmlFor,
  children,
  className,
}: {
  label: string;
  hint?: string;
  error?: string | null;
  htmlFor?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error ? (
        <p className="text-body text-negative">{error}</p>
      ) : hint ? (
        <p className="text-body text-ink-muted">{hint}</p>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------ Structure --- */

export function Separator({ className }: { className?: string }) {
  return <div className={cn("h-px w-full bg-line", className)} />;
}

export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("skeleton rounded", className)} {...props} />;
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line-strong bg-raised px-6 py-16 text-center">
      {icon ? <div className="mb-3 text-ink-subtle">{icon}</div> : null}
      <p className="display text-h3 text-ink-strong">{title}</p>
      <p className="mt-2 max-w-sm text-body leading-relaxed text-ink-muted">
        {description}
      </p>
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}

/**
 * Section heading used across the results pages: an eyebrow, a title, and an
 * optional subtitle that explains what the reader is looking at.
 */
/**
 * Section heading: a title, an optional subtitle, an optional action.
 *
 * There is deliberately no kicker. This component used to accept an `eyebrow`
 * that rendered a tiny all-caps label above the title, and every caller used
 * it — so every section on every screen opened with the same three-line
 * cadence: micro-label, heading, paragraph. That rhythm repeated twenty times
 * is what makes a product read as generated rather than composed, and the
 * label never carried information the heading didn't already have.
 *
 * All twelve call sites have been updated; the prop is gone rather than
 * accepted-and-ignored, so nothing can quietly pass one again.
 */
export function SectionHeading({
  title,
  description,
  action,
  className,
  animate = true,
  level = 2,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
  /** Off for headings inside already-animating containers, to avoid stacking. */
  animate?: boolean;
  /**
   * `1` when this heading is the page's title. The analysis sub-pages (CV,
   * company, interview) open with one of these and had no h1 at all, so a
   * screen reader's page outline began at the second level.
   */
  level?: 1 | 2;
}) {
  const Heading = level === 1 ? "h1" : "h2";
  const content = (
    <>
      <div className="min-w-0">
        <Heading className="display text-h2 text-ink-strong">{title}</Heading>
        {description ? (
          <p className="mt-3 max-w-2xl text-lead leading-relaxed text-ink-muted">
            {description}
          </p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </>
  );

  const layout = cn("flex items-end justify-between gap-6", className);

  return animate ? (
    <Reveal className={layout}>{content}</Reveal>
  ) : (
    <div className={layout}>{content}</div>
  );
}

/**
 * The header at the top of a route.
 *
 * Eight pages had each rebuilt this by hand. The `h1` was identical everywhere
 * — `display text-h1 text-ink-strong` — but the wrapper around it was not:
 * `mb-7` on one, `mb-8` on four, nothing at all on two, and the action slot
 * present on some and absent on others. So the one thing that should have been
 * identical across every route in the product, the distance from the page title
 * to the content under it, was the thing that varied.
 *
 * Mirrors `SectionHeading` deliberately: same prop names, same action slot, one
 * level up in the hierarchy. A page has one of these; a section has the other.
 */
export function PageHeader({
  title,
  description,
  action,
  className,
}: {
  /**
   * One small coloured line above the title — "Today", "Your search",
   * "Coach". The product pages this shell now matches open every section
   * with one, and a page has exactly one, so it stays a signpost rather than
   * the cadence it became when every section carried it.
   */
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    /*
      `items-start`, and a smaller bottom margin.

      The action used to be bottom-aligned, so beside a two-line description it
      sank to the baseline of the second line and sat marooned in the top right
      with white space on every side. Aligning it to the title puts the primary
      call to action level with the thing it belongs to.

      `mb-8` also stacked on top of the first section own top margin, which on
      the dashboard added up to 152px of nothing between the greeting and any
      content. The header owns a smaller share of that gap now.
    */
    <div className={cn("mb-5 flex flex-wrap items-start justify-between gap-x-6 gap-y-3 sm:mb-6", className)}>
      <div className="min-w-0 max-w-2xl">
        {/*
          A tracked, uppercase, quiet label — not a coloured sentence.

          "Today", "Your search", "Side by side" were set in brand blue at
          caption size in sentence case, which reads as a *link* above a
          heading and competes with the title for the first look. Every
          reference page the brief names opens the same way and none of
          them does this: the label is small caps, widely tracked and the
          quietest thing in the block, so it signposts without arguing.

          `.microlabel` is that treatment, already in the system and
          already used for the labels above figures. The eyebrow was the
          one place still doing it differently.
        */}
        {/* No eyebrow: the mockups (2026-11-12) open every screen with the
            title alone. The prop is still accepted so callers need not
            change, and ignored. */}
        {/*
          The iOS large title: 34px, tight, on a phone; the section scale
          from `sm`, tightened a step further.

          -0.028em rather than the scale's -0.022em, and only at display
          size. Inter's own curve keeps tightening as size grows and the
          token stops at the section step; the references all set their
          page titles tighter still, which is most of why theirs read as
          set and this one read as default.
        */}
        <h1 className="text-balance text-[2rem] font-bold leading-tight tracking-[-0.03em] text-ink-strong sm:text-[2.25rem]">
          {typeof title === "string" ? <TextReveal text={title} /> : title}
        </h1>
        {description ? (
          <p className="mt-1.5 max-w-[60ch] text-body leading-relaxed text-ink-muted">{description}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

/* ----------------------------------------------------------- FilterPill --- */

/**
 * The one filter control.
 *
 * Seven files had written this: the analysis tab bar, the applications stage
 * filter, the requirement map, the company claim filter, the CV accept/reject
 * buttons, the question browser and the pricing toggle. They had drifted into
 * two visual species — outlined-and-filled versus borderless — and even after
 * the styling was reconciled by hand, seven copies of one control means the
 * eighth will diverge again the moment someone adds a filter somewhere.
 *
 * It renders a `Link` when given `href` and a `button` otherwise, because the
 * two cases are genuinely different: a filter that belongs in the URL should be
 * navigable and shareable, and one that is transient component state should not
 * put a history entry on the stack for every click.
 *
 * The count is dimmed rather than bracketed — "Waiting (3)" reads as two things,
 * "Waiting 3" as one.
 */
export function FilterPill({
  active,
  count,
  href,
  onClick,
  disabled,
  className,
  children,
}: {
  active: boolean;
  count?: number;
  href?: string;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const classes = cn(
    "focus-ring inline-flex items-center rounded-full px-3.5 py-1.5 text-body transition-colors duration-150",
    active
      ? "bg-dark text-ink-inverted"
      : "text-ink-muted hover:bg-raised hover:text-ink-strong",
    /* Inside the app the selected pill is the accent's, as on every other
       filter there — see `.filter-pill` in globals.css. */
    "filter-pill",
    disabled && "pointer-events-none opacity-40",
    className,
  );

  const body = (
    <>
      {/* One span, so a label with markup in it ("Questions <em>you</em>
          ask") keeps its spaces: as loose flex items they were dropped. */}
      <span>{children}</span>
      {typeof count === "number" ? (
        <span className={cn("tabular ml-1.5", active ? "opacity-60" : "text-ink-subtle")}>
          {count}
        </span>
      ) : null}
    </>
  );

  if (href) {
    return (
      <Link href={href} aria-current={active ? "page" : undefined} data-active={active || undefined} className={classes}>
        {body}
      </Link>
    );
  }

  return (
    <button type="button" onClick={onClick} aria-pressed={active} data-active={active || undefined} disabled={disabled} className={classes}>
      {body}
    </button>
  );
}

/* ------------------------------------------------------------- Segments --- */

/**
 * Progress through a fixed sequence of steps.
 *
 * Distinct from `Meter`, which shows a *proportion* — this shows position in a
 * countable sequence, where the number of steps is itself information. Question
 * three of eight and stage three of seven are the same object; they were written
 * twice, at different sizes, in the same week.
 *
 * `current` is a zero-based index. Passing `-1` renders the track empty, which
 * is what a sequence that has not started should look like.
 */
export function Segments({
  total,
  current,
  tone = "bg-accent",
  size = "md",
  label,
  className,
}: {
  total: number;
  current: number;
  /** Tailwind background class for reached steps. */
  tone?: string;
  size?: "sm" | "md";
  /** Accessible name. Omit only when an adjacent label already says it. */
  label?: string;
  className?: string;
}) {
  return (
    <div
      className={cn("flex", size === "sm" ? "gap-[3px]" : "gap-1", className)}
      role={label ? "progressbar" : undefined}
      aria-label={label}
      aria-valuenow={label ? current + 1 : undefined}
      aria-valuemin={label ? 1 : undefined}
      aria-valuemax={label ? total : undefined}
    >
      {Array.from({ length: total }).map((_, index) => (
        <span
          key={index}
          className={cn(
            "rounded-full transition-colors duration-300",
            size === "sm" ? "h-[2px] w-2.5" : "h-1 flex-1",
            index < current
              ? cn(tone, "opacity-45")
              : index === current
                ? tone
                : "bg-ink/10",
          )}
        />
      ))}
    </div>
  );
}

/* ----------------------------------------------------------------- Note --- */

/**
 * An aside — a caveat, a warning, an error, a limitation of the data.
 *
 * Nine screens had each built this by hand, and each had reached for the same
 * shape: `rounded-lg border border-<tone> bg-<tone>-soft p-4`. A closed,
 * outlined, tinted rectangle — sitting, almost every time, inside a `Card` that
 * was itself a closed outlined rectangle. Two boxes to deliver one sentence.
 *
 * It is a soft tinted surface and nothing else: no border, no left rule, no
 * shadow. The tint is what sets the aside apart, and being flat rather than a
 * fading wash it keeps a single readable contrast the whole width of the note
 * instead of drifting toward the page colour under the last few words.
 *
 * The earlier version drew a rule down the left margin the way prose does. That
 * is exactly the register this product is moving away from — with a label above
 * it, an aside marked by a marginal bar reads as a pull-quote in a report.
 */
type NoteTone = "neutral" | "accent" | "caution" | "negative" | "positive";

/**
 * Tone is carried by the surface and the icon, not by a bar.
 *
 * Each tone used to pair a 2px left rule with a gradient wash that faded to
 * transparent — a bar, a gradient and an icon all saying "this one is a
 * warning". The bar is the blockquote of a printed page, and with a label
 * above it the note read as a pull-quote in a report.
 *
 * A flat tint of the same hue says it once. It is set low enough to stay under
 * AA body text in both themes, and the neutral tone gets the plain quiet
 * surface every other set-apart region in the product now uses.
 */
const NOTE_TONE: Record<NoteTone, { icon: string; wash: string }> = {
  neutral: { icon: "text-ink-muted", wash: "bg-raised/60" },
  accent: { icon: "text-accent", wash: "bg-accent/[0.055]" },
  caution: { icon: "text-caution", wash: "bg-caution-fill/[0.07]" },
  negative: { icon: "text-negative", wash: "bg-negative-fill/[0.07]" },
  positive: { icon: "text-positive", wash: "bg-positive-fill/[0.06]" },
};

export function Note({
  tone = "neutral",
  icon,
  title,
  children,
  className,
}: {
  tone?: NoteTone;
  icon?: React.ReactNode;
  title?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  const t = NOTE_TONE[tone];
  return (
    <div
      className={cn(
        "flex items-start gap-2.5 rounded-lg px-4 py-3",
        t.wash,
        className,
      )}
    >
      {icon ? <span className={cn("mt-0.5 shrink-0", t.icon)}>{icon}</span> : null}
      <div className="min-w-0">
        {/* The title is `ink-strong` whatever the tone. The surface and the
            icon already say which kind of note this is; colouring the sentence
            too would make a warning shout twice. */}
        {title ? <p className="text-body font-semibold text-ink-strong">{title}</p> : null}
        {children ? (
          <div
            className={cn(
              "max-w-2xl text-body leading-relaxed text-ink-muted",
              title && "mt-1",
            )}
          >
            {children}
          </div>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Small inline note used for honesty caveats. Never decorative.
 *
 * Set in `ink-muted` rather than `ink-subtle`: these carry the limits of what
 * the product is claiming, and they hold AA on the tinted surfaces they most
 * often sit on. The quietest text on the page should not be the text that
 * qualifies the numbers.
 */
export function Caveat({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-body leading-relaxed text-ink-muted">{children}</p>
  );
}
