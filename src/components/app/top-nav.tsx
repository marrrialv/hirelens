"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  motion,
  useReducedMotion,
} from "motion/react";
import {
  ChevronDown,
  Columns2,
  LayoutGrid,
  Layers,
  LogOut,
  MessageSquare,
  Settings,
  Target,
  User as UserIcon,
} from "lucide-react";
import { Wordmark } from "@/components/marketing/chrome";
import { Badge } from "@/components/ui/primitives";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { CommandPalette, CommandTrigger } from "@/components/app/command-palette";
import type { PublicUser } from "@/lib/types";
import { cn, initials } from "@/lib/utils";

/*
 * Five destinations, one word each.
 *
 * "Analyze job" and "Interview prep" were two words where one does the work —
 * in a nav, the second word is only ever read once and occupies the bar
 * forever. Profile and settings live in the account menu; five top-level items
 * is the point at which a nav stops being scannable.
 */
const LINKS = [
  { href: "/dashboard", label: "Overview", icon: LayoutGrid },
  { href: "/applications", label: "Applications", icon: Layers },
  { href: "/compare", label: "Compare", icon: Columns2 },
  { href: "/analyze", label: "Analyze", icon: Target },
  { href: "/interview", label: "Interview", icon: MessageSquare },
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

export function TopNav({
  user,
  signOutAction,
}: {
  user: PublicUser;
  signOutAction: () => Promise<void>;
}) {
  const pathname = usePathname();
  const reduced = useReducedMotion();
  const lifted = useLifted();

  /*
   * The application bar is the same glass material as the marketing one.
   *
   * It stays docked and full-bleed — this bar anchors the app, and detaching it
   * into a floating pill would cost the full-width alignment that the page
   * container below it depends on. What it borrows is the *material*: a
   * translucent surface at 55% that lets content pass visibly underneath,
   * a hairline edge, the lit top rule from `.nav-glass::before`, and a shadow
   * that reads as depth rather than as a drawn line. `bg-canvas/80` with a
   * solid border, which this replaces, was opaque enough to read as a painted
   * strip: nothing showed through, so the blur behind it did nothing.
   *
   * Blur and saturation are Tailwind utilities rather than part of `.nav-glass`
   * because a raw `backdrop-filter` declared inside `@layer components` is
   * stripped by the CSS pipeline — the class silently loses its blur.
   *
   * `overflow-hidden` keeps the mobile tab row clipped to the corner radius.
   * The account dropdown is portalled, so it escapes the clip and is unaffected.
   */
  return (
    <>
      <MobileTabs pathname={pathname} />
      <header className="pointer-events-none fixed inset-x-0 top-3 z-40 sm:top-4">
      <CommandPalette />
      <div className="container">
        <div
          className={cn(
            // Blur and saturation are utilities rather than part of
            // `.nav-glass` — a raw `backdrop-filter` declared inside
            // `@layer components` gets stripped from the compiled stylesheet,
            // and the bar ships translucent with nothing resolving behind it.
            "nav-glass pointer-events-auto relative mx-auto max-w-5xl overflow-hidden",
            "backdrop-blur-[20px] backdrop-saturate-[1.8]",
            // The glass resolves harder once the page is under it. Utilities,
            // not a component class — see the note in globals.css.
            lifted ? "bg-surface/90 shadow-float" : "bg-surface/70",
          )}
        >
          <div className="flex h-[52px] items-center justify-between gap-6 pl-5 pr-3 sm:h-[54px] sm:pl-6 sm:pr-4">
            <div className="flex min-w-0 items-center gap-5">
              <Wordmark className="text-lead" />

              <nav className="hidden items-center gap-0.5 md:flex">
                {LINKS.map((link) => {
                  const active =
                    pathname === link.href || pathname.startsWith(`${link.href}/`);
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "focus-ring relative rounded-xl px-3 py-1.5 text-body transition-colors duration-150",
                        active
                          ? "text-ink-strong"
                          : "text-ink-muted hover:bg-ink/[0.035] hover:text-ink-strong",
                      )}
                    >
                      {active ? (
                        /*
                         * The filled pill of the marketing nav, kept as one
                         * shared element that slides between tabs. An underline
                         * hung below the row here, which worked against a
                         * full-bleed bar but would now sit on the glass edge.
                         */
                        <motion.span
                          layoutId="nav-indicator"
                          className="absolute inset-0 rounded-xl bg-ink/[0.06]"
                          transition={
                            reduced
                              ? { duration: 0 }
                              // Critically damped (2·√420 ≈ 41): it glides to
                              // the new tab and stops, rather than overshooting.
                              : { type: "spring", stiffness: 420, damping: 44 }
                          }
                        />
                      ) : null}
                      <span className="relative">{link.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>

            {/*
              Two controls, not four.

              The right side carried a search trigger, a three-segment theme
              control, a plan badge and the avatar. The theme control is a
              bordered radiogroup — the single heaviest object in a bar that is
              supposed to be glass — and the plan badge is a status, not an
              action. Both moved into the account menu, which is where a thing
              you touch twice a month belongs. What is left is the one control
              used constantly and the one that identifies you.
            */}
            <div className="flex items-center gap-2">
              <CommandTrigger />
              <UserMenu user={user} signOutAction={signOutAction} />
            </div>
          </div>

        </div>
      </div>
    </header>
    </>
  );
}

/**
 * The mobile navigation, which is not the desktop navigation.
 *
 * ## What this replaced
 *
 * A second row inside the header holding the same five text links, in
 * `overflow-x-auto`. Measured at 375px: 519px of tabs in a 325px strip, so
 * "Interview" — one of the product's five destinations — sat entirely
 * off-screen behind a sideways scroll with no scrollbar and no visual hint
 * that anything was there. The targets were 37px tall against Apple's 44pt
 * floor, and they were at the top of the screen, which on a phone is the part
 * of the display a thumb cannot reach.
 *
 * Squeezing a desktop tab row into a scroller is the failure mode this is
 * meant to avoid: nothing was broken, and a fifth of the product was hidden.
 *
 * ## The replacement
 *
 * A fixed bottom bar. Five equal columns, so every destination is visible at
 * once and none can be pushed off; icons above labels, because a 12px label
 * alone is not a target; a 56px row plus the home-indicator inset, which
 * clears 44pt with room. It sits at the bottom because that is where thumbs
 * are, and it is the same convention every phone app the user already has
 * follows.
 *
 * The header keeps the wordmark, search and account — identity and the two
 * controls that are not destinations.
 */
function MobileTabs({ pathname }: { pathname: string }) {
  return (
    <nav
      aria-label="Primary"
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 md:hidden",
        "border-t border-line/70 bg-surface/85 backdrop-blur-xl",
        // The home indicator on a modern iPhone overlaps the bottom ~34px.
        // Without this the labels sit underneath it.
        "pb-[env(safe-area-inset-bottom)]",
      )}
    >
      <ul className="grid grid-cols-5">
        {LINKS.map((link) => {
          const active =
            pathname === link.href || pathname.startsWith(`${link.href}/`);
          const Icon = link.icon;
          return (
            <li key={link.href}>
              <Link
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "focus-ring flex h-14 flex-col items-center justify-center gap-1 rounded-lg",
                  "text-meta transition-colors active:bg-ink/[0.04]",
                  active ? "text-ink-strong" : "text-ink-subtle",
                )}
              >
                <Icon
                  className={cn("size-5", active && "text-accent")}
                  strokeWidth={active ? 2.2 : 1.8}
                />
                {/*
                  `leading-none` and a hard truncate: "Applications" is the
                  longest label and at 75px per column it must not wrap to a
                  second line, or that one tab grows taller than the other four.
                */}
                <span className="max-w-full truncate leading-none tracking-tight">
                  {link.label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function UserMenu({
  user,
  signOutAction,
}: {
  user: PublicUser;
  signOutAction: () => Promise<void>;
}) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        {/*
          The avatar stays 28px; the thing you press is 44.

          Measured on a phone the trigger was 52×32, under the 44pt floor, and
          it is the only way into settings, the plan and signing out. `min-h`
          with the mark centred inside grows the target without growing the
          mark — the bar is 52px tall, so a visibly larger avatar would crowd it.
        */}
        <button
          className="focus-ring -my-2 flex min-h-11 items-center gap-1.5 rounded px-1 transition-opacity hover:opacity-80"
          aria-label="Account menu"
        >
          <span className="flex size-7 items-center justify-center rounded-full bg-dark text-meta font-semibold text-ink-inverted">
            {initials(user.name)}
          </span>
          <ChevronDown className="size-3.5 text-ink-subtle" />
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          className="z-50 min-w-56 rounded-lg border border-line bg-surface p-1 shadow-pop data-[state=open]:animate-fade-in"
        >
          <div className="px-2.5 py-2">
            <p className="truncate text-body font-semibold text-ink">{user.name}</p>
            <p className="truncate text-caption text-ink-subtle">{user.email}</p>
          </div>
          <DropdownMenu.Separator className="my-1 h-px bg-line" />

          {/*
            Plan, as a row rather than a badge in the bar.

            It is a status you check occasionally, not a control you reach for,
            and on the free plan it doubles as the one place the upgrade lives.
          */}
          <div className="flex items-center justify-between gap-3 px-2.5 py-1.5">
            <span className="text-body text-ink-muted">Plan</span>
            {user.plan === "free" ? (
              <DropdownMenu.Item asChild>
                <Link
                  href="/settings#plan"
                  className="focus-ring cursor-pointer rounded text-body text-accent underline-offset-4 outline-none hover:underline"
                >
                  Free — activate Pro
                </Link>
              </DropdownMenu.Item>
            ) : (
              <Badge tone="accent">Pro</Badge>
            )}
          </div>

          {/*
            The theme control, out of the bar.

            Plain children rather than a `DropdownMenu.Item`: an Item closes the
            menu when chosen, and choosing a theme you can immediately see is
            exactly when you do not want the surface showing it to vanish.
          */}
          <div className="flex items-center justify-between gap-3 px-2.5 py-1.5">
            <span className="text-body text-ink-muted">Theme</span>
            <ThemeToggle />
          </div>

          <DropdownMenu.Separator className="my-1 h-px bg-line" />

          <MenuLink href="/profile" icon={<UserIcon className="size-3.5" />}>
            My profile
          </MenuLink>
          <MenuLink href="/settings" icon={<Settings className="size-3.5" />}>
            Settings
          </MenuLink>

          <DropdownMenu.Separator className="my-1 h-px bg-line" />
          <form action={signOutAction}>
            <button
              type="submit"
              className="flex w-full items-center gap-2.5 rounded px-2.5 py-1.5 text-left text-body text-ink-muted transition-colors hover:bg-raised hover:text-ink"
            >
              <LogOut className="size-3.5" />
              Sign out
            </button>
          </form>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function MenuLink({
  href,
  icon,
  children,
}: {
  href: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <DropdownMenu.Item asChild>
      <Link
        href={href}
        className="flex cursor-pointer items-center gap-2.5 rounded px-2.5 py-1.5 text-body text-ink-muted outline-none transition-colors hover:bg-raised hover:text-ink data-[highlighted]:bg-raised data-[highlighted]:text-ink"
      >
        {icon}
        {children}
      </Link>
    </DropdownMenu.Item>
  );
}
