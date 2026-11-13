"use client";

import * as React from "react";
import { usePathname } from "next/navigation";

/**
 * The living parts of the app's ground — the cursor light, the light on
 * the card under the pointer — and the navigation hairline.
 *
 * One pointer listener for the whole app, throttled to one write per
 * frame. It moves the cursor light by setting two properties on that one
 * element, and tells the card under the pointer where the pointer is in it
 * (also two properties, on that card only). No other element restyles.
 *
 * Nothing runs for a touch screen or for someone who asked for less
 * motion: the CSS hides the light for them, and the listener does not
 * attach.
 */
export function AmbientLayers() {
  const light = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fine || calm) return;

    let frame = 0;
    let x = 0;
    let y = 0;
    let target: Element | null = null;

    const paint = () => {
      frame = 0;
      const el = light.current;
      if (el) {
        el.style.setProperty("--cx", `${x}px`);
        el.style.setProperty("--cy", `${y}px`);
        el.setAttribute("data-on", "");
      }
      const card = target instanceof Element ? target.closest<HTMLElement>(".app-card") : null;
      if (card) {
        const box = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${x - box.left}px`);
        card.style.setProperty("--my", `${y - box.top}px`);
      }
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      x = event.clientX;
      y = event.clientY;
      target = event.target as Element | null;
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const onLeave = () => light.current?.removeAttribute("data-on");

    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <>
      <div aria-hidden className="app-grain" />
      <div aria-hidden ref={light} className="app-cursor-light" />
    </>
  );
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
