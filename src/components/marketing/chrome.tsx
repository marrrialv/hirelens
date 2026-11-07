import Link from "next/link";
import { BRAND } from "@/lib/brand";
import { LogoMark } from "@/components/brand/logo";
import { cn } from "@/lib/utils";

export function Wordmark({
  className,
  name = true,
}: {
  className?: string;
  /**
   * Print the name beside the mark. The bars do not: the mark is
   * distinctive enough to stand alone, and a bar that repeats the name on
   * every screen is spending its most valuable space on something the
   * reader learned once. The footer still says it, because a colophon is
   * exactly where a name belongs.
   */
  name?: boolean;
}) {
  return (
    <Link
      href="/"
      className={cn(
        // The mark and the word stay their size; the row they sit in is 44px
        // on a phone, because this is the only way back to the home page from
        // most screens.
        "focus-ring relative inline-flex min-h-11 items-center gap-2 rounded text-lead font-semibold text-ink-strong sm:min-h-0",
        // Alone, the mark is 24px of tappable width. The pseudo-element
        // widens the hit area to a thumb without moving the glyph.
        !name && "before:absolute before:-inset-x-3 before:-inset-y-2 before:content-['']",
        className,
      )}
    >
      <LensMark className={name ? undefined : "size-6"} />
      {name ? BRAND.name : <span className="sr-only">{BRAND.name}</span>}
    </Link>
  );
}

/**
 * The header for pages that have no navigation: sign in, sign up, onboarding,
 * the error boundary, the 404.
 *
 * Four of those had written the same thing — `<header className="border-b
 * border-line">` with a wordmark — which is a flat, drawn rule on a product
 * where every other bar is glass. The pages a first-time user meets *first*
 * were the ones still wearing the old chrome, which is the "redesigned homepage
 * surrounded by old screens" failure in its purest form.
 *
 * Deliberately not the full nav: these pages have nowhere to navigate, and a
 * floating pill with one link inside it would be costume rather than structure.
 * What they share is the *material* — the same translucent surface, the same
 * hairline, the same lit top edge — so signing in looks like the product you are
 * signing in to.
 */
export function MinimalHeader({ action }: { action?: React.ReactNode }) {
  return (
    /* The same floating pill as the marketing and app bars, so the sign-in
       screen is not the one page with a different top edge. */
    <header className="pointer-events-none fixed inset-x-0 top-3 z-40 px-4 sm:top-4">
      <div
        className={cn(
          "nav-glass pointer-events-auto mx-auto flex h-[52px] items-center justify-between gap-4 bg-surface/66 px-4 backdrop-blur-[28px] backdrop-saturate-[1.8] sm:px-5",
          /*
            With nothing on the right, the bar shrinks to the mark.
            
            Onboarding, the 404 and the error page all render this with no
            action, and at `max-w-5xl` that is a thousand pixels of empty
            white glass with one 20px logo at its left edge — which is what
            an interface looks like when something has failed to load. It is
            also the first screen a new account ever sees. A pill the width
            of its own contents is a badge; a pill the width of the page
            with nothing in it is a mistake.
          */
          action ? "max-w-5xl" : "w-fit",
        )}
      >
        <Wordmark name={!action} />
        {action}
      </div>
    </header>
  );
}

/**
 * The mark, kept under its old name so every caller stays put.
 *
 * It was a drawn placeholder — a ring with a clock hand — standing in until
 * there was a real one. There is: see `components/brand/logo`. It paints in
 * the brand blue here rather than `currentColor`, because beside the
 * wordmark the mark is the one thing on the bar that should not take the
 * page.s ink colour.
 */
export function LensMark({ className }: { className?: string }) {
  return <LogoMark className={cn("size-5 text-brand-mark", className)} />;
}

// MarketingNav lives in ./nav — it is a client component, and re-exporting it
// through here would make chrome.tsx import its own importer.

/**
 * `ground`: "mesh" (the default, now that every route sits on the fixed
 * field of colour) stays transparent; "surface" blends into off-white for a
 * page that opts out of the field.
 */
export function MarketingFooter({ ground = "mesh" }: { ground?: "surface" | "mesh" }) {
  return (
    <footer className={ground === "mesh" ? "border-t border-ink/[0.06]" : "footer-blend"}>
      <div className="container flex flex-col gap-8 py-12 md:flex-row md:items-start md:justify-between">
        <div className="max-w-xs">
          <Wordmark />
          <p className="mt-3 text-body leading-relaxed text-ink-muted">
            {BRAND.description}
          </p>
        </div>

        {/*
          A 48px gutter does not fit two columns at 375px, so the mobile
          gutter is halved. Desktop keeps the wider one.
        */}
        <div className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 sm:gap-x-12">
          <FooterColumn
            title="Product"
            links={[
              { label: "Example analysis", href: "/example" },
              { label: "Pricing", href: "/pricing" },
              { label: "Sign in", href: "/signin" },
            ]}
          />
          <FooterColumn
            title="Method"
            links={[
              { label: "How scoring works", href: "/#how-it-works" },
              { label: "How you compare", href: "/#positioning" },
            ]}
          />
          <FooterColumn
            title="Account"
            links={[
              { label: "Create account", href: "/signup" },
              { label: "Settings", href: "/settings" },
            ]}
          />
          {/*
            The legal column. Its absence was a launch blocker rather than a
            missing link: the product stores full CV text, and there was no
            policy saying what happens to it and no address to ask.
          */}
          <FooterColumn
            title="Legal"
            links={[
              { label: "Privacy", href: "/privacy" },
              { label: "Terms", href: "/terms" },
              { label: "Contact", href: "/contact" },
            ]}
          />
        </div>
      </div>

      <div>
        <div className="container flex flex-col gap-2 py-5 text-caption text-ink-subtle sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {BRAND.name}
          </p>
          <p className="max-w-xl sm:text-right">
            Scores describe application competitiveness against a specific
            listing. They are not predictions of hiring outcomes.
          </p>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({
  title,
  links,
}: {
  title: string;
  links: { label: string; href: string }[];
}) {
  return (
    <div>
      <p className="eyebrow mb-1">{title}</p>
      {/*
        The row is the target, not the word.

        These were inline links 20px tall — the height of the text and nothing
        else — in a column with 8px between them, which on a phone is a 20px
        strip to hit with a thumb and 8px of dead space on either side of a
        mis-tap. `flex min-h-11` makes each row 44px of hit area. No padding
        and no negative margin: the columns sit in a two-up grid at 375px and
        anything wider than the cell pushes the whole footer past the viewport.
      */}
      <ul>
        {links.map((link) => (
          <li key={link.href + link.label}>
            <Link
              href={link.href}
              className="focus-ring flex min-h-11 items-center rounded text-body text-ink-muted transition-colors hover:text-ink"
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
