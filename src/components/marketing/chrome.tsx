import Link from "next/link";
import { BRAND } from "@/lib/brand";
import { Button } from "@/components/ui/button";
import { ThemeToggleCompact } from "@/components/theme/theme-toggle";
import { cn } from "@/lib/utils";

export function Wordmark({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      className={cn(
        // The mark and the word stay their size; the row they sit in is 44px
        // on a phone, because this is the only way back to the home page from
        // most screens.
        "focus-ring inline-flex min-h-11 items-center gap-2 rounded text-lead font-semibold text-ink-strong sm:min-h-0",
        className,
      )}
    >
      <LensMark />
      {BRAND.name}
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
    <header className="nav-glass sticky top-0 z-40 backdrop-blur-[16px] backdrop-saturate-[1.7]">
      <div className="container flex h-14 items-center justify-between gap-4">
        <Wordmark />
        {action}
      </div>
    </header>
  );
}

/**
 * The mark: an aperture reduced to three strokes. Geometric, not illustrative —
 * it should sit quietly next to the wordmark at 20px.
 */
export function LensMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      className={cn("size-5", className)}
      aria-hidden="true"
      fill="none"
    >
      <circle cx="10" cy="10" r="8.25" stroke="hsl(var(--ink))" strokeWidth="1.5" />
      <path
        d="M10 1.75v8.5l7.4 4.1"
        stroke="hsl(var(--accent))"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

// MarketingNav lives in ./nav — it is a client component, and re-exporting it
// through here would make chrome.tsx import its own importer.

export function MarketingFooter() {
  return (
    <footer className="border-t border-line bg-surface">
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
              { label: "Where you stand", href: "/#positioning" },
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
