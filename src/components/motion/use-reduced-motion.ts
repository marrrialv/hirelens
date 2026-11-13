"use client";

import { useSyncExternalStore } from "react";

/**
 * Whether the reader asked for less motion — answered the same way on the
 * server and in the first client render, so hydration agrees.
 *
 * motion's own `useReducedMotion` reads the media query synchronously on the
 * client's first render but cannot on the server, so with reduced motion on
 * the two disagree: the server sends `initial` (opacity 0, pushed down), the
 * client hydrates with `initial={false}`, and React does not patch style
 * attributes on hydration. The result was the dashboard's hero line, every
 * kanban card and every score ring stuck invisible or undrawn for exactly
 * the readers who turned motion down.
 *
 * Here the server snapshot is `false`, hydration uses it too, and React
 * re-renders with the real answer straight after. Movement is still taken
 * out for those readers: the app's `MotionConfig reducedMotion="user"`
 * (components/motion/app-motion.tsx) makes motion jump every transform and
 * keep only the fade.
 *
 * The landing page has the same hook as `useReducedMotionSafe` in
 * motion/scene.tsx. This copy is for the app, so its screens do not pull
 * in the landing page's scroll-scene module, and the landing page is not
 * touched by app work.
 */
const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void) {
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
}
