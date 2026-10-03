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
 *
 * ## The margin is positive, and that is the whole point of it
 *
 * It shipped as `-10%`, which does the opposite of what the line above says:
 * a negative bottom margin *shrinks* the root, so an element had to be ten
 * percent of the viewport past the fold — and then fifteen percent visible —
 * before it counted as seen. On a 900px screen that is roughly 230px of
 * scrolling with the element already on screen and still hidden, followed by a
 * 780ms wipe. The reader's experience was a heading sitting over an empty
 * hole, which is what the marketing page looked like in every screenshot taken
 * mid-scroll: "Every claim, with its source" and then nothing for the height
 * of the panel.
 *
 * Extending the root fifteen percent *below* the fold means the animation is
 * already underway by the time the element's top edge appears, so what the
 * reader sees arriving is content, not a gap. Tall panels — the stated reason
 * for having a margin at all — are also served better, not worse.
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

    /*
     * A viewport with no area can never intersect anything.
     *
     * `visibilityState` is not the only way a document ends up unable to run a
     * scroll reveal. An embedded, offscreen or not-yet-sized frame reports
     * itself visible and hands back `innerHeight === 0`, and in that state an
     * IntersectionObserver is perfectly alive — it constructs, it accepts
     * `observe()`, it even delivers its initial callback — and no element can
     * ever meet a ratio against a zero-area root. So it reports nothing
     * intersecting, forever, and every reveal on the page stays hidden.
     *
     * This is the exact state the app was measured in, and it is the reason the
     * "did the observer speak?" test below is not sufficient on its own: the
     * observer spoke, and was still never going to say yes.
     */
    if (!window.innerHeight || !window.innerWidth) {
      setInView(true);
      return;
    }

    /*
     * Did the observer ever speak?
     *
     * An IntersectionObserver delivers an initial callback for every element it
     * is given, very soon after `observe()`, whether or not the element is on
     * screen. So a callback arriving is proof the observer is alive; silence is
     * proof it is not.
     *
     * That distinction is the whole point of the failsafe below, and it is what
     * lets this be a real guarantee rather than a timeout that fights the
     * animation. A working observer answers within a frame or two and the
     * failsafe is cancelled before it can do anything.
     */
    let heard = false;

    const observer = new IntersectionObserver(
      (entries) => {
        heard = true;
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setInView(true);
            observer.disconnect();
          }
        }
      },
      {
        threshold: options?.amount ?? 0.15,
        rootMargin: options?.margin ?? "0px 0px 15% 0px",
      },
    );

    observer.observe(node);

    // An element already past the fold on load fires immediately, but one that
    // is taller than the viewport with both edges outside it never intersects
    // at the requested ratio. Check the geometry directly as a backstop.
    const rect = node.getBoundingClientRect();
    if (rect.top < window.innerHeight && rect.bottom > 0) setInView(true);

    /*
     * If it never speaks, show everything.
     *
     * The comment at the top of this file promises the hook "degrades to
     * visible" — and it did not. It covered an absent observer and a hidden
     * document, and missed the case in between: an observer that is
     * constructed, accepts `observe()`, and then simply never reports. The
     * geometry backstop above cannot cover it either, because that only ever
     * runs once at mount and only helps elements already on screen.
     *
     * 900ms is far longer than a live observer needs and far shorter than a
     * reader takes to scroll, so in a working browser this costs nothing and
     * changes nothing. It is a backstop for a broken one.
     *
     * Note that it is deliberately *not* the primary defence. The hidden state
     * itself now lives in CSS behind an attribute that disarms if hydration
     * never happens, so content is safe even when this effect never runs at
     * all — which no timer inside the effect could ever cover.
     */
    const failsafe = window.setTimeout(() => {
      if (!heard) setInView(true);
    }, 900);

    return () => {
      observer.disconnect();
      window.clearTimeout(failsafe);
    };
  }, [options?.amount, options?.margin]);

  return [ref, inView] as const;
}
