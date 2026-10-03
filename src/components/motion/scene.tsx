"use client";

import * as React from "react";
import {
  type MotionValue,
  useMotionValue,
  useMotionValueEvent,
  useScroll,
  useTransform,
} from "motion/react";
import { cn } from "@/lib/utils";

/**
 * A pinned scene.
 *
 * The landing page used to be fourteen sections of the same shape — a heading,
 * a paragraph, a panel — each fading up as it entered. Scroll *triggered*
 * things; it never *drove* anything. A reader learns that rhythm in two
 * screens and stops looking, which is what "static" means on a page where
 * every element technically animates.
 *
 * This is the other grammar. The section is `length` viewports tall, and a
 * stage inside it is stuck to the top for the whole distance. The reader's
 * scroll position through that distance is exposed as a 0→1 progress value,
 * and everything on the stage — a number counting, a requirement resolving,
 * two scores diverging — is a function of it. Scrolling back rewinds. Nothing
 * plays on a timer; the reader holds the scrubber.
 *
 * ## What it costs
 *
 * `useScroll` reads `scrollY` on the compositor-driven scroll event and writes
 * to a MotionValue; the children subscribe to that value and write styles
 * directly to their nodes. No React render happens per frame. The discrete
 * hooks below (`useSceneStep`) re-render only when the step index changes,
 * which is a handful of times per scene.
 *
 * ## Reduced motion
 *
 * A pinned scene under `prefers-reduced-motion` would be several screens of
 * empty scrolling with a stage that never changes. So there is no pin: the
 * section takes its natural height, the stage sits in flow, and progress is a
 * constant 1 — the resolved state, the one a screen reader gets as well.
 */

const SceneContext = React.createContext<MotionValue<number> | null>(null);

/**
 * `prefers-reduced-motion`, safe to hydrate against.
 *
 * Motion's own `useReducedMotion` reads the media query synchronously on the
 * client's first render, so a reader with the preference set gets markup
 * that disagrees with the server's — and here the disagreement is
 * structural (a 320svh section against an in-flow one), which React reports
 * as a hydration failure and repairs by re-rendering the whole tree. This
 * hook hands React the server's answer (`false`) for hydration and the real
 * one immediately after, which is the one exchange React is built to make
 * without complaint. It also follows the setting if it changes mid-visit.
 */
const REDUCE = "(prefers-reduced-motion: reduce)";
function subscribeReduce(onChange: () => void) {
  const query = window.matchMedia(REDUCE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}
export function useReducedMotionSafe(): boolean {
  return React.useSyncExternalStore(
    subscribeReduce,
    () => window.matchMedia(REDUCE).matches,
    () => false,
  );
}

export function Scene({
  length = 3,
  pinFrom = "always",
  id,
  className,
  stageClassName,
  children,
}: {
  /** How many viewports of scroll the scene holds the reader for. */
  length?: number;
  /**
   * `"lg"` pins only from the `lg` breakpoint and sits in flow below it —
   * for stages whose content cannot fit a phone viewport, where a pin would
   * clip the bottom of the stage for the whole scroll.
   */
  pinFrom?: "always" | "lg";
  id?: string;
  className?: string;
  stageClassName?: string;
  children: React.ReactNode;
}) {
  const ref = React.useRef<HTMLElement>(null);
  const reduced = useReducedMotionSafe();
  /*
   * `["0 0", "1 1"]` is `["start start", "end end"]` — the section top at the
   * viewport top, to the section bottom at the viewport bottom — written in
   * numbers on purpose. Motion 13 recognises the named pair as a preset and
   * promotes any `opacity` derived from the progress to a native Web
   * Animation on a ViewTimeline `contain` range. For a subject taller than
   * the scrollport that range runs backwards, and the promoted value
   * disagreed with the JS one (measured: opacity 0.42 where progress said 1,
   * and falling as the reader scrolled down). Numeric edges resolve to the
   * same range in motion's own parser and are not a preset, so every value
   * stays on the one JS timeline the stage is written against.
   */
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["0 0", "1 1"],
  });
  const resolved = useMotionValue(1);

  const pinned = !reduced;
  const fromLg = pinFrom === "lg";

  return (
    <section
      ref={ref}
      id={id}
      className={cn(
        "relative scroll-mt-16",
        pinned && fromLg && "lg:h-[calc(var(--scene-length)*100svh)]",
        className,
      )}
      style={
        pinned
          ? fromLg
            ? ({ "--scene-length": length } as React.CSSProperties)
            : { height: `${length * 100}svh` }
          : undefined
      }
    >
      <div
        className={cn(
          !pinned && "relative py-24",
          pinned && !fromLg && "sticky top-0 flex h-svh flex-col overflow-hidden",
          pinned && fromLg && "relative py-24 lg:sticky lg:top-0 lg:flex lg:h-svh lg:flex-col lg:overflow-hidden lg:py-0",
          stageClassName,
        )}
      >
        <SceneContext.Provider value={reduced ? resolved : scrollYProgress}>
          {children}
        </SceneContext.Provider>
      </div>
    </section>
  );
}

/** The scene's 0→1 progress. Throws outside a `Scene` so misuse is loud. */
export function useSceneProgress(): MotionValue<number> {
  const value = React.useContext(SceneContext);
  if (!value) throw new Error("useSceneProgress must be used inside <Scene>");
  return value;
}

/**
 * A window of the scene, as its own 0→1.
 *
 * `useSegment(0.2, 0.5)` is 0 before a fifth of the way through, 1 after
 * half, and linear between — the building block for "this element's entrance
 * happens during this part of the scroll".
 */
export function useSegment(from: number, to: number): MotionValue<number> {
  const progress = useSceneProgress();
  return useTransform(progress, [from, to], [0, 1], { clamp: true });
}

/**
 * How many of `count` steps have happened, as React state.
 *
 * For the discrete things — which requirement has resolved, which fix is
 * applied — where the DOM has to change shape rather than a style. Updates
 * only when the step changes, so a five-step scene re-renders five times on
 * the way down, not five hundred.
 *
 * `range` is the part of the scene the steps occupy; the rest is a hold at
 * either end so the reader sees the empty stage before it starts filling and
 * the finished stage before it releases.
 */
export function useSceneStep(count: number, range: [number, number] = [0.1, 0.85]): number {
  const progress = useSceneProgress();
  const at = (p: number) => {
    const t = (p - range[0]) / (range[1] - range[0]);
    return Math.max(0, Math.min(count, Math.floor(t * count + 1e-6)));
  };
  const [step, setStep] = React.useState(() => at(progress.get()));
  useMotionValueEvent(progress, "change", (p) => {
    const next = at(p);
    setStep((current) => (current === next ? current : next));
  });
  return step;
}

/**
 * A number written straight to the DOM as a MotionValue changes.
 *
 * The score counting up on the stage is the most-updated thing on the page;
 * routing it through React state would re-render the whole scene on every
 * scroll frame. This subscribes once and sets `textContent`. Server-rendered
 * with the resolved value, so the number is right before hydration and for
 * anything reading the DOM.
 */
export function LiveNumber({
  value,
  resolved,
  className,
  format = (n) => String(Math.round(n)),
}: {
  value: MotionValue<number>;
  /** What the number is at the end of the scene — the value rendered on the server. */
  resolved: number;
  className?: string;
  format?: (n: number) => string;
}) {
  const ref = React.useRef<HTMLSpanElement>(null);
  React.useEffect(() => {
    const node = ref.current;
    if (!node) return;
    node.textContent = format(value.get());
    return value.on("change", (latest) => {
      node.textContent = format(latest);
    });
  }, [value, format]);
  return (
    <span ref={ref} className={className}>
      {format(resolved)}
    </span>
  );
}
