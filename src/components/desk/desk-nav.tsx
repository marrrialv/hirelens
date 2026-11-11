"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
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
  { href: "/home", label: "Home", match: ["/home"] },
  { href: "/cv", label: "My CV", match: ["/cv", "/profile"] },
  {
    href: "/applications",
    label: "Jobs",
    match: ["/applications", "/analysis", "/compare", "/inbox", "/analyze"],
  },
  { href: "/interview", label: "Practice", match: ["/interview"] },
];

export function DeskNav() {
  const pathname = usePathname();
  const reduced = useReducedMotion();

  return (
    <nav aria-label="Main" className="hidden items-center gap-0.5 md:flex">
      {LINKS.map((link) => {
        const on = link.match.some((m) => pathname === m || pathname.startsWith(`${m}/`));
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
