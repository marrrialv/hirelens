"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
} from "motion/react";
import { ArrowRight, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggleCompact } from "@/components/theme/theme-toggle";
import { Wordmark } from "./chrome";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/#how-it-works", label: "How it works" },
  { href: "/example", label: "Example analysis" },
  { href: "/pricing", label: "Pricing" },
];

/**
 * Has the page scrolled far enough for the bar to resolve harder?
 *
 * This was `useScroll()` + `useMotionValueEvent` from motion, and measured on
 * the running page it never fired: scrolled to 600px, the lifted class was
 * still absent. Rather than chase why motion's scroll tracking does not attach
 * in this layout, the bar reads `window.scrollY` directly — it is three lines,
 * it has no dependency on a library being hydrated, and it works under
 * programmatic scrolls as well as real ones.
 *
 * Hysteresis is the point of the two thresholds: with a single boundary, a bar
 * resting exactly on it flickers on every sub-pixel scroll event.
 *
 * The listener is passive, so it cannot block scrolling. It reads once on
 * mount too, because a page restored mid-scroll would otherwise render the bar
 * in its at-rest state over content.
 */
function useLifted() {
  const [lifted, setLifted] = React.useState(false);

  React.useEffect(() => {
    /*
     * Read straight out of the handler, with no rAF throttle.
     *
     * The obvious version coalesces scroll events into a rAF callback. It also
     * silently stops working anywhere frames are not being composited — a
     * background tab, or a headless browser — because rAF simply does not fire
     * there and the bar keeps whatever state it mounted with.
     *
     * Throttling buys nothing here anyway: the handler compares two numbers and
     * calls `setLifted` with a boolean, and React bails out of the render
     * entirely when that boolean has not changed. So on all but the two scroll
     * positions where it flips, this costs a comparison.
     */
    const read = () => {
      const y = window.scrollY;
      setLifted((current) => (current ? y > 8 : y > 24));
    };
    read();
    window.addEventListener("scroll", read, { passive: true });
    return () => window.removeEventListener("scroll", read);
  }, []);

  return lifted;
}

/**
 * A floating navigation surface.
 *
 * The bar never touches the viewport edge and never docks — it holds a 14px
 * gap at every scroll position, which is the whole reason it reads as an object
 * resting above the page rather than a strip welded to it. Scrolling resolves
 * the material harder (more opaque, more blur, a firmer edge) but changes no
 * geometry: nothing resizes, nothing moves. A bar that shrinks on scroll draws
 * attention to itself, which is the opposite of what this should do.
 *
 * See `.nav-glass` for why the depth is carried by blur and saturation rather
 * than by a drop shadow.
 */
export function MarketingNav() {
  const pathname = usePathname();
  const reduced = useReducedMotion();
  const lifted = useLifted();
  const [open, setOpen] = React.useState(false);

  // Route changes close the menu; leaving it open across a navigation strands
  // a panel over the new page.
  React.useEffect(() => setOpen(false), [pathname]);

  return (
    <header className="pointer-events-none fixed inset-x-0 top-3 z-50 sm:top-4">
      <div className="container">
        <div
          className={cn(
            // The blur/saturation are utilities, not part of `.nav-glass` —
            // see the note on that class for why.
            "nav-glass pointer-events-auto relative mx-auto max-w-5xl",
            "backdrop-blur-[28px] backdrop-saturate-[1.8]",
            // Still glass once the page is under it — the blur, not opacity,
            // keeps the labels legible. Utilities, not a component class —
            // see the note in globals.css.
            lifted ? "bg-surface/76 shadow-float" : "bg-surface/66",
          )}
        >
          <div className="flex h-[52px] items-center gap-4 pl-5 pr-3 sm:h-[54px] sm:pl-6 sm:pr-4">
            {/* The mark carries more weight than the links beside it. */}
            <Wordmark name={false} className="text-lead" />

            <nav className="ml-3 hidden items-center gap-0.5 md:flex">
              {LINKS.map((link) => (
                <NavLink
                  key={link.href}
                  href={link.href}
                  active={pathname === link.href}
                >
                  {link.label}
                </NavLink>
              ))}
            </nav>

            <div className="ml-auto flex items-center gap-1.5">
              <ThemeToggleCompact />
              <Button
                asChild
                variant="ghost"
                size="sm"
                className="hidden sm:inline-flex"
              >
                <Link href="/signin">Sign in</Link>
              </Button>
              <Button asChild size="sm" className="group hidden sm:inline-flex">
                <Link href="/signup">
                  Analyze a job
                  <ArrowRight className="transition-transform duration-200 group-hover:translate-x-0.5" />
                </Link>
              </Button>

              <button
                type="button"
                onClick={() => setOpen((current) => !current)}
                aria-expanded={open}
                aria-controls="nav-menu"
                aria-label={open ? "Close menu" : "Open menu"}
                /* 36px was under the 44pt floor, on the only control that
                   opens navigation on a phone. */
                className="focus-ring -mr-1 grid size-11 place-items-center rounded-xl text-ink-muted transition-colors duration-150 hover:bg-ink/[0.05] hover:text-ink-strong md:hidden"
              >
                {open ? <X className="size-4" /> : <Menu className="size-4" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile menu: a second floating panel under the bar, same material,
            same inset. It is a sibling rather than a child so the bar's own
            height never changes when it opens. */}
        <AnimatePresence>
          {open ? (
            <motion.div
              id="nav-menu"
              /*
                The way in is transform-only; the way out may still fade.

                This is the mobile navigation. If its entrance is owned by an
                opacity animation and the compositor is not producing frames,
                tapping the menu button opens a panel nobody can see — the site
                becomes unnavigable on a phone, with no error and no way back.
                A stalled *exit*, by contrast, leaves the menu on screen, which
                is merely untidy.

                So the asymmetry is deliberate: arriving content never depends
                on a frame, departing content can.
              */
              initial={reduced ? false : { y: -6 }}
              animate={{ y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              // `rounded-2xl` overrides the pill the bar itself wears: a 980px radius on
              // a panel this tall turns its ends into a capsule.
              className="nav-glass pointer-events-auto mx-auto mt-2 max-w-5xl overflow-hidden rounded-2xl bg-surface/80 shadow-float backdrop-blur-[28px] backdrop-saturate-[1.8] md:hidden"
            >
              <nav className="flex flex-col p-2">
                {LINKS.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="focus-ring rounded-xl px-3 py-2.5 text-body text-ink transition-colors duration-150 hover:bg-ink/[0.05]"
                  >
                    {link.label}
                  </Link>
                ))}
                <Link
                  href="/signin"
                  className="focus-ring rounded-xl px-3 py-2.5 text-body text-ink transition-colors duration-150 hover:bg-ink/[0.05]"
                >
                  Sign in
                </Link>
              </nav>
              <div className="border-t border-ink/[0.07] p-2">
                <Button asChild className="w-full">
                  <Link href="/signup">
                    Analyze a job
                    <ArrowRight />
                  </Link>
                </Button>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </header>
  );
}

/**
 * A nav link.
 *
 * The active state is a translucent layer of the same family as the bar itself,
 * not a coloured pill — the accent is reserved for the candidate's own data and
 * spending it on "which page am I on" devalues it everywhere else. Hover uses
 * the same surface at half strength, so the two read as one control at two
 * intensities rather than as two different treatments.
 */
function NavLink({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "focus-ring relative whitespace-nowrap rounded-xl px-2.5 py-1.5 text-body transition-colors duration-150 lg:px-3",
        active
          ? "bg-ink/[0.06] text-ink-strong"
          : "text-ink-muted hover:bg-ink/[0.035] hover:text-ink-strong",
      )}
    >
      {children}
    </Link>
  );
}
