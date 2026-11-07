"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Columns2,
  Compass,
  FileText,
  House,
  Inbox,
  Layers,
  MessageSquare,
  Plus,
  Settings,
} from "lucide-react";
import { LogoMark } from "@/components/brand/logo";
import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";

/**
 * The app's spine, on a desktop.
 *
 * A floating pill across the top is a *website's* navigation: it treats
 * every destination as equal and gives none of them room to say what they
 * are for. This product has eleven places and three reasons to go to
 * them, so the sidebar groups them by the question being asked — what is
 * happening, what am I working on, what am I getting ready for — which is
 * the arrangement a person already has in their head and the one the
 * flat bar could not express.
 *
 * Phones keep the bottom tab bar. A sidebar at 390px is a drawer, and a
 * drawer is a worse answer than five thumb-reachable tabs.
 */

const GROUPS: {
  label: string | null;
  items: { href: string; label: string; icon: React.ComponentType<{ className?: string }> }[];
}[] = [
  {
    label: null,
    items: [
      { href: "/dashboard", label: "Today", icon: House },
      { href: "/start", label: "Where to start", icon: Compass },
    ],
  },
  {
    label: "Your search",
    items: [
      { href: "/applications", label: "Applications", icon: Layers },
      { href: "/compare", label: "Compare", icon: Columns2 },
      { href: "/inbox", label: "Jobs found for you", icon: Inbox },
    ],
  },
  {
    label: "Get ready",
    items: [
      { href: "/interview", label: "Practice", icon: MessageSquare },
      { href: "/profile", label: "Your CV", icon: FileText },
    ],
  },
  {
    label: "Account",
    items: [
      { href: "/settings", label: "Settings", icon: Settings },
    ],
  },
];

export function SideNav() {
  const pathname = usePathname();
  const listRef = React.useRef<HTMLDivElement>(null);
  const [marker, setMarker] = React.useState<{ top: number; height: number } | null>(null);

  const isActive = React.useCallback(
    (href: string) => pathname === href || pathname.startsWith(`${href}/`),
    [pathname],
  );

  /*
   * The indicator is one element that moves, not a background on each item.
   *
   * Eleven items each transitioning their own background never lands
   * together — the one leaving and the one arriving cross in the middle and
   * for 80ms two look selected. One bar measured against the live DOM is
   * always in exactly one place.
   */
  React.useEffect(() => {
    const root = listRef.current;
    if (!root) return;
    const measure = () => {
      const el = root.querySelector<HTMLElement>("[data-active='true']");
      if (!el) return setMarker(null);
      setMarker({ top: el.offsetTop, height: el.offsetHeight });
    };
    measure();
    /* Fonts and the scrollbar both settle after first paint. */
    const ro = new ResizeObserver(measure);
    ro.observe(root);
    return () => ro.disconnect();
  }, [pathname]);

  return (
    <nav
      aria-label="Sections"
      className="sticky top-0 hidden h-screen w-[232px] shrink-0 flex-col overflow-y-auto px-4 py-5 lg:flex"
    >
      {/*
        The mark lives here on a desktop, because the header's copy of it is
        `lg:hidden` — without this row the product would have no name on the
        widest screen it ships to.
      */}
      <Link
        href="/dashboard"
        className="focus-ring mb-5 flex min-h-9 items-center gap-2 self-start rounded-[2px] text-lead font-semibold tracking-[-0.012em] text-ink-strong"
      >
        <LogoMark className="size-5 text-brand-mark" />
        {BRAND.name}
      </Link>

      <Link
        href="/analyze"
        /*
          The one stamped control on the card. Square, inked solid, and it
          presses in rather than lifting — a floating pill with a drop
          shadow is the object this world exists to refuse.
        */
        className="focus-ring mb-5 flex h-10 items-center justify-center gap-2 rounded-[2px] bg-accent-fill px-4 text-body font-medium tracking-[0.01em] text-on-accent transition-[background-color,transform] duration-[var(--dur-react)] ease-[var(--ease-snap)] active:translate-y-px [@media(hover:hover)]:hover:bg-accent-hover"
      >
        <Plus className="size-4" aria-hidden />
        Analyze a job
      </Link>

      <div ref={listRef} className="relative flex flex-col">
        {/*
          The travelling indicator. `transform` only, so it never reflows the
          list it sits behind; `top` is set once per item and the movement is
          a translate from there.
        */}
        {marker ? (
          <span
            aria-hidden
            /*
              The reading mark. A scorebook is kept with a rule drawn
              down the margin beside the line you are on, not a filled
              lozenge behind it — so this is a 2px bar at the spine edge
              plus the faintest wash, and it travels rather than
              crossfading.
            */
            className="pointer-events-none absolute inset-x-0 border-l-2 border-accent bg-accent/[0.055] motion-safe:transition-[transform,height] motion-safe:duration-[200ms] motion-safe:ease-[var(--ease-in-out)]"
            style={{ height: marker.height, transform: `translateY(${marker.top}px)` }}
          />
        ) : null}

        {GROUPS.map((group) => (
          <React.Fragment key={group.label ?? "top"}>
            {group.label ? (
              <p className="microlabel relative z-10 mb-1 mt-5 border-b border-line pb-1 pl-3 text-print">{group.label}</p>
            ) : null}
            {group.items.map((item) => {
              const on = isActive(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  data-active={on}
                  aria-current={on ? "page" : undefined}
                  className={cn(
                    "focus-ring relative z-10 flex items-center gap-2.5 rounded-[2px] py-[7px] pl-3 pr-2 text-body transition-colors duration-150",
                    on ? "font-semibold text-ink-strong" : "text-print [@media(hover:hover)]:hover:text-ink-strong",
                  )}
                >
                  <Icon className="size-4 shrink-0" aria-hidden />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </React.Fragment>
        ))}
      </div>
    </nav>
  );
}
