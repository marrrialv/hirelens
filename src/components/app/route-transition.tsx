"use client";

import * as React from "react";
import { usePathname } from "next/navigation";

/**
 * The transition between screens — and only between screens.
 *
 * ## What this replaces, and why
 *
 * This was `app/(app)/template.tsx`, and the reasoning there was sound as
 * far as it went: a layout is preserved across navigations, so a CSS
 * animation on it plays once and never again, while a template remounts
 * on every route change. The animation needs a remount, so: template.
 *
 * What that misses is that a template remounts on **every navigation**,
 * and a query string change is a navigation. The application list filters
 * through links — `/applications?stage=interviewing` — because that keeps
 * the filtered view shareable, bookmarkable and server-rendered. So
 * ticking "Interviewing" re-entered the entire screen: the page title,
 * the search chart, every card header, all of them sliding up six pixels,
 * to change which rows were in one list.
 *
 * That is the failure the motion was added to prevent, arriving from the
 * other direction. A hard cut between the dashboard and an analysis reads
 * as a page load. A full-screen re-entrance when you tick a filter reads
 * as the page having thrown away your place in it.
 *
 * ## Why this is not simply `key={pathname}`
 *
 * That was the first attempt and it does not work. The signed-in layout
 * is an async server component — it calls `requireUser()`, so it is
 * dynamic — and the router regenerates its payload on a query change.
 * Measured: the marked DOM node does not survive, so a stable key does
 * not keep the subtree mounted and the CSS animation runs again anyway.
 *
 * So the animation is not driven by mounting at all. The last pathname
 * lives in a module variable, which outlives any remount inside a page
 * session, and the element animates only when the pathname actually
 * differs. A query change leaves it alone; a real navigation plays it.
 *
 * WAAPI rather than a class, for the same reason: adding a class on an
 * element that may have just remounted is back to depending on mount
 * order. `element.animate()` runs exactly when it is called.
 *
 * Nothing here affects the resting state. If the effect never runs — no
 * JavaScript, reduced motion, a hidden tab — the page is simply there,
 * correctly, which is the property every entrance in this codebase is
 * chosen for.
 */

/*
 * Module scope on purpose: a ref would be reset by the very remount this
 * is working around. Reset by a full page load, which is right — the
 * first screen of a session has nothing to transition from.
 */
let lastPath: string | null = null;

export function RouteTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const previous = lastPath;
    lastPath = pathname;

    /* First paint of the session: nothing to move from. */
    if (previous === null || previous === pathname) return;

    const el = ref.current;
    if (!el || typeof el.animate !== "function") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    /* The house curve and duration, read from the tokens rather than
       repeated here, so this moves when the scale does. */
    const root = getComputedStyle(document.documentElement);
    const easing = root.getPropertyValue("--ease-out").trim() || "ease-out";
    const ms = parseFloat(root.getPropertyValue("--dur-base")) || 320;

    el.animate(
      [{ transform: "translateY(6px)" }, { transform: "none" }],
      { duration: ms, easing, fill: "none" },
    );
  }, [pathname]);

  return <div ref={ref}>{children}</div>;
}
