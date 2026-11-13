"use client";

import * as React from "react";
import { usePathname } from "next/navigation";

/**
 * The app's ground texture: a fine grain over the still colour field.
 *
 * An earlier version also ran a light after the cursor and lit the edge of
 * the card under it. Both went: motion that follows the pointer around a
 * working screen is decoration competing with the work.
 */
export function AmbientLayers() {
  return <div aria-hidden className="app-grain" />;
}

/**
 * A hairline across the top of the window while the next screen loads.
 *
 * A screen here does its database work on the server, so between a click
 * and the new screen there is a pause. The line starts the moment a link
 * inside the app is followed, creeps toward the far edge while it waits,
 * and finishes — fills, then fades — when the new screen arrives. It is a
 * response to a click, so it never runs on its own.
 */
export function NavProgress() {
  const pathname = usePathname();
  const bar = React.useRef<HTMLDivElement>(null);
  const running = React.useRef<Animation | null>(null);
  const started = React.useRef(false);

  React.useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname) return;
      const el = bar.current;
      if (!el || typeof el.animate !== "function") return;
      started.current = true;
      running.current?.cancel();
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      running.current = el.animate(
        [
          { scale: "0 1", opacity: 1 },
          { scale: "0.35 1", opacity: 1, offset: 0.15 },
          { scale: "0.82 1", opacity: 1 },
        ],
        { duration: calm ? 1 : 2600, easing: "cubic-bezier(0.16, 1, 0.3, 1)", fill: "forwards" },
      );
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  React.useEffect(() => {
    if (!started.current) return;
    started.current = false;
    const el = bar.current;
    if (!el || typeof el.animate !== "function") return;
    const current = getComputedStyle(el).scale;
    const from = current && current !== "none" ? current : "0 1";
    running.current?.cancel();
    running.current = el.animate(
      [
        { scale: from, opacity: 1 },
        { scale: "1 1", opacity: 1, offset: 0.55 },
        { scale: "1 1", opacity: 0 },
      ],
      { duration: 520, easing: "cubic-bezier(0.23, 1, 0.32, 1)", fill: "forwards" },
    );
  }, [pathname]);

  return <div aria-hidden ref={bar} className="nav-progress" />;
}

/**
 * Cards below the first screen settle in once, as they come into view.
 *
 * Each card under the fold is held at the first frame of its entrance —
 * hidden and 12px low — and played the first time it
 * enters the viewport; the animation is cancelled once it has landed, so
 * the card's own styles and hover transitions are its own again. Cards
 * already on screen are left alone: the screen's entrance has them. New
 * screens are scanned as they arrive.
 *
 * The Web Animations API rather than a class or attribute: on a first load
 * the shell is live before the page inside it has hydrated, and an
 * attribute written onto server HTML that React has not adopted yet is a
 * hydration mismatch. An animation leaves the markup untouched.
 */
const REVEAL: Keyframe[] = [
  { opacity: 0, translate: "0 12px" },
  { opacity: 1, translate: "0 0" },
];

export function ScrollReveal() {
  React.useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!("IntersectionObserver" in window)) return;
    const stage = document.querySelector(".route-stage");
    if (!stage || typeof stage.animate !== "function") return;

    const seen = new WeakSet<Element>();
    const held = new Map<Element, Animation>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const animation = held.get(entry.target);
          io.unobserve(entry.target);
          held.delete(entry.target);
          if (!animation) continue;
          animation.onfinish = () => animation.cancel();
          animation.play();
        }
      },
      { rootMargin: "0px 0px -6% 0px", threshold: 0.06 },
    );

    let frame = 0;
    const scan = () => {
      frame = 0;
      /* Cards from a screen that has gone. */
      held.forEach((animation, el) => {
        if (el.isConnected) return;
        io.unobserve(el);
        held.delete(el);
      });
      const fold = window.innerHeight;
      stage.querySelectorAll<HTMLElement>(".app-card, .panel").forEach((el) => {
        if (seen.has(el)) return;
        seen.add(el);
        /* A card inside a card goes in with its parent; a screen's own
           top-level block has the stage entrance instead. */
        if (el.parentElement?.closest(".app-card, .panel")) return;
        if (el.matches(".route-stage > * > *")) return;
        if (el.getBoundingClientRect().top < fold * 0.94) return;
        const animation = el.animate(REVEAL, {
          duration: 480,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          fill: "both",
        });
        animation.pause();
        held.set(el, animation);
        io.observe(el);
      });
    };
    scan();
    const mo = new MutationObserver(() => {
      if (!frame) frame = requestAnimationFrame(scan);
    });
    mo.observe(stage, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
      if (frame) cancelAnimationFrame(frame);
      held.forEach((animation) => animation.cancel());
    };
  }, []);
  return null;
}
