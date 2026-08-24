"use client";

import * as React from "react";

/**
 * "Has this element been on screen yet?"
 *
 * A plain IntersectionObserver rather than `useInView` from motion. The
 * library hook did not fire reliably here — sections stayed at their hidden
 * variant permanently, which is the worst possible failure for a scroll
 * reveal, since the content is simply gone rather than merely un-animated.
 *
 * Three properties this guarantees that matter:
 *
 *  - **It latches.** Once true, it never goes back, so scrolling past quickly
 *    and returning cannot un-reveal anything.
 *  - **It degrades to visible.** No IntersectionObserver, an observer that never
 *    fires, or a document that is not being rendered at all, all resolve to
 *    `true` rather than leaving content hidden.
 *  - **A low threshold plus a bottom margin**, so a panel taller than the
 *    viewport still triggers — a percentage threshold alone can never be met
 *    by an element that does not fit on screen.
 */
export function useInViewOnce<T extends Element = HTMLDivElement>(options?: {
  amount?: number;
  margin?: string;
}) {
  const ref = React.useRef<T>(null);
  const [inView, setInView] = React.useState(false);

  React.useEffect(() => {
    const node = ref.current;
    if (!node) return;

    if (typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }

    /*
     * A page that is not being rendered reveals everything immediately.
     *
     * The guarantee above was only half-implemented: it covered an absent
     * IntersectionObserver but not a present one that stays silent — and that is
     * the case that actually happens. A document loaded in a background tab is
     * never laid out, so no intersection is ever computed, `getBoundingClientRect`
     * returns zeroes so the geometry backstop below cannot save it either, and
     * every `Reveal` on the page sits at `opacity: 0`. On the dashboard that is
     * every section heading; on the landing page it is most of the page.
     *
     * Nobody is watching an entrance animation on a tab they are not looking at,
     * so there is nothing to lose by skipping it and everything to lose by
     * getting it wrong. Correct content beats choreography.
     */
    if (typeof document !== "undefined" && document.visibilityState === "hidden") {
      setInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setInView(true);
            observer.disconnect();
          }
        }
      },
      {
        threshold: options?.amount ?? 0.15,
        rootMargin: options?.margin ?? "0px 0px -10% 0px",
      },
    );

    observer.observe(node);

    // An element already past the fold on load fires immediately, but one that
    // is taller than the viewport with both edges outside it never intersects
    // at the requested ratio. Check the geometry directly as a backstop.
    const rect = node.getBoundingClientRect();
    if (rect.top < window.innerHeight && rect.bottom > 0) setInView(true);

    return () => observer.disconnect();
  }, [options?.amount, options?.margin]);

  return [ref, inView] as const;
}
