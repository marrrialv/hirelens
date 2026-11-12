"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { FileText, House, Layers, MessageSquare } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The places, in the bar.
 *
 * Four words, not seven. Home is the hub; My CV is the marked-up page;
 * Jobs is the tracker; Practice is the interview room. Everything else is
 * a tile on the hub or a line in the account menu.
 *
 * One pill slides between them rather than each link fading its own
 * background, so the selection is always in exactly one place while it
 * moves.
 */
const LINKS = [
  { href: "/home", label: "Home", icon: House, match: ["/home"] },
  { href: "/cv", label: "My CV", icon: FileText, match: ["/cv", "/profile"] },
  {
    href: "/applications",
    label: "Jobs",
    icon: Layers,
    match: ["/applications", "/analysis", "/compare", "/inbox", "/analyze"],
  },
  { href: "/interview", label: "Practice", icon: MessageSquare, match: ["/interview"] },
];

const isOn = (pathname: string, match: string[]) =>
  match.some((m) => pathname === m || pathname.startsWith(`${m}/`));

export function DeskNav() {
  const pathname = usePathname();
  const reduced = useReducedMotion();

  return (
    <nav aria-label="Main" className="hidden items-center gap-0.5 md:flex">
      {LINKS.map((link) => {
        const on = isOn(pathname, link.match);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={on ? "page" : undefined}
            className={cn(
              "focus-ring relative rounded-pill px-3.5 py-1.5 text-body transition-colors duration-150",
              on
                ? "font-semibold text-ink-strong"
                : "text-ink-muted [@media(hover:hover)]:hover:text-ink-strong",
            )}
          >
            {on ? (
              <motion.span
                layoutId="desk-nav-pill"
                className="absolute inset-0 rounded-pill bg-ink/[0.07]"
                transition={
                  reduced ? { duration: 0 } : { type: "spring", duration: 0.4, bounce: 0.18 }
                }
              />
            ) : null}
            <span className="relative">{link.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * The same four places, at the bottom of a phone.
 *
 * The bar at the top of a phone only has room for the mark, the one
 * button and the account, so the four places had nowhere to go and a
 * phone could only get around through the hub's tiles. They live where a
 * thumb already is.
 *
 * The selected place is a blue pill that slides to the one you tap, with
 * a little spring in it — this is touched many times a session, so the
 * movement is short, but it should feel like something moved rather than
 * like a colour swapped.
 */
export function DeskTabs() {
  const pathname = usePathname();
  const reduced = useReducedMotion();

  return (
    <nav
      aria-label="Main"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:hidden"
    >
      <ul className="nav-glass pointer-events-auto mx-auto grid max-w-md grid-cols-4 gap-1 rounded-[1.75rem] bg-surface/80 p-1.5 shadow-float backdrop-blur-[28px] backdrop-saturate-[1.8]">
        {LINKS.map((link) => {
          const on = isOn(pathname, link.match);
          const Icon = link.icon;
          return (
            <li key={link.href}>
              <Link
                href={link.href}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "focus-ring relative flex h-14 flex-col items-center justify-center gap-1 rounded-[1.375rem] text-caption transition-[color,transform] duration-150 active:scale-95",
                  on ? "font-semibold text-on-accent" : "text-ink-muted",
                )}
              >
                {on ? (
                  <motion.span
                    layoutId="desk-tab-pill"
                    className="absolute inset-0 rounded-[1.375rem] bg-accent-fill shadow-float"
                    transition={
                      reduced ? { duration: 0 } : { type: "spring", duration: 0.42, bounce: 0.24 }
                    }
                  />
                ) : null}
                <Icon className="relative size-5" aria-hidden />
                <span className="relative leading-none">{link.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
