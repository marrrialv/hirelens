"use client";

import * as React from "react";
import { useInViewOnce } from "@/components/motion/use-in-view";
import { cn } from "@/lib/utils";

/**
 * The scroll reveal. One implementation, in one place.
 *
 * There were two `Reveal` components exporting the same name — this one, and a
 * second in `analysis/`. Alongside them sat `RevealGroup`, `RevealItem`,
 * `HoverLift` and `RevealList`, none of which had a single call site. Four dead
 * exports and a duplicated primitive is how a motion vocabulary stops being a
 * vocabulary.
 *
 * ## The hidden state is no longer rendered by the server
 *
 * This component used to declare `style={{ opacity: shown ? 1 : 0 }}`, and
 * `shown` is false during server rendering. So the HTML shipped invisible, and
 * the only thing that could ever make it visible again was a completed
 * hydration *plus* an IntersectionObserver that actually fired.
 *
 * Its own doc comment claimed the opposite — that "the resting state is the
 * visible one" and "anything that goes wrong leaves the reader looking at
 * content rather than at nothing". That was the intent and not the behaviour:
 * curl the analysis page and every one of its seven reveals arrives carrying
 * `opacity:0`, which is the entire report below the score. A `<noscript>` block
 * in the root layout covered only the case where JavaScript is switched off,
 * and not the more common one — JavaScript that runs and does not finish.
 *
 * Now the hidden state lives in CSS behind `html[data-reveal-armed]`, an
 * attribute set by a pre-paint script that removes itself if hydration never
 * confirms (see `RevealScript`). This component renders content in its final
 * state and adds `data-shown` when the element has been seen. The consequences:
 *
 *   - the server's HTML is readable on its own
 *   - no flash, because the arming script runs before first paint
 *   - every failure path ends with visible content, not an empty column
 *   - the animation is what degrades, which is the correct thing to lose
 */

type Direction = "up" | "none" | "scale" | "wipe";

export function Reveal({
  children,
  className,
  direction = "up",
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  direction?: Direction;
  /** Seconds, matching every existing call site. */
  delay?: number;
}) {
  const [ref, inView] = useInViewOnce<HTMLDivElement>({ amount: 0.12 });

  /*
   * Proof of life for the arming script.
   *
   * If this effect ever runs, React hydrated and the disarm timer should stand
   * down. If it never runs, the timer fires and the page shows itself.
   */
  React.useEffect(() => {
    (window as unknown as { __hlRevealReady?: boolean }).__hlRevealReady = true;
  }, []);

  /*
   * Always a `div`. The `as` prop was polymorphic over four element types and
   * had zero call sites — its only lasting effect was making the ref type a
   * four-way intersection that nothing could satisfy.
   */
  return (
    <div
      ref={ref}
      data-reveal={direction}
      data-shown={inView ? "" : undefined}
      className={cn(className)}
      style={delay ? ({ "--reveal-delay": `${delay}s` } as React.CSSProperties) : undefined}
    >
      {children}
    </div>
  );
}

/**
 * Arms the reveals before first paint, and disarms them if nothing answers.
 *
 * Rendered in `<head>`, so it runs before the browser paints — which is what
 * keeps content from flashing visible and then hiding.
 *
 * ## Two independent safety catches, because they fail for different reasons
 *
 * **Hydration** (2.5s). If React never takes over, `__hlRevealReady` is never
 * set, the attribute comes off, and every reveal resolves to its visible
 * resting state. Two and a half seconds is far longer than hydration takes on
 * any real connection.
 *
 * **Frames** (400ms). This one is new and it is what makes a *masked* reveal
 * safe to ship at all. Every reveal in this system is a CSS transition, and a
 * transition only advances while the compositor is producing frames. In a
 * background tab, an offscreen frame, or a rendering pipeline that never paints,
 * `requestAnimationFrame` does not fire and the transition is pinned to its
 * start value forever.
 *
 * For a 14px offset that failure is invisible — the reader sees the content,
 * slightly low. For the line masks below it is fatal: the start value is
 * *entirely off-screen behind a clip*, so a stalled clock would leave every
 * heading on the page blank with nothing logged. Probing rAF once and disarming
 * when it does not answer converts that from "the page is empty" to "the page
 * did not animate", which is the only acceptable version of this failure.
 *
 * `dangerouslySetInnerHTML` is the only way to emit an inline script from a
 * server component, and the content is a fixed literal with no interpolation.
 */
export function RevealScript() {
  return (
    <script
      dangerouslySetInnerHTML={{
        __html:
          'var d=document.documentElement,f=0;' +
          'd.setAttribute("data-reveal-armed","");' +
          'requestAnimationFrame(function(){f=1;});' +
          'setTimeout(function(){if(!f)d.removeAttribute("data-reveal-armed");},400);' +
          'setTimeout(function(){if(!window.__hlRevealReady)' +
          'd.removeAttribute("data-reveal-armed");},2500);',
      }}
    />
  );
}

/**
 * A heading that arrives one line at a time, each rising out from behind its own
 * edge.
 *
 * ## What this is, and where it comes from
 *
 * Every line is wrapped in a box that clips, and the line inside it starts
 * translated fully below that box's bottom edge. On reveal the lines travel up
 * into place on a short stagger, so the heading assembles rather than appears.
 *
 * It is the oldest trick in editorial motion and the reason well-made marketing
 * pages read as *authored*: a fade says "this content loaded", a line rising out
 * from behind a mask says "this sentence is being set". Nothing else on a page
 * makes typography feel deliberate as cheaply.
 *
 * ## Why the lines are explicit rather than measured
 *
 * The caller passes the lines it wants. The alternative — splitting a rendered
 * heading on its wrap points — needs measurement after layout, re-measurement on
 * resize, and it breaks the moment a font loads late or the text is translated.
 * Authored lines also break where a writer wants them to break, which is the
 * whole reason a heading is set in lines in the first place.
 *
 * ## The curve
 *
 * `--ease-editorial`, not the house `--ease-out`. The house curve is
 * front-loaded, which is right for something answering a click and wrong for a
 * sentence: text that snaps into place reads as mechanical. This one
 * accelerates and decelerates evenly over a longer beat, which is what makes
 * the line look like it is being *placed*.
 */
export function RevealLines({
  lines,
  className,
  lineClassName,
  delay = 0,
  /** Seconds between one line leaving and the next. */
  stagger = 0.075,
}: {
  lines: React.ReactNode[];
  className?: string;
  lineClassName?: string;
  delay?: number;
  stagger?: number;
}) {
  const [ref, inView] = useInViewOnce<HTMLSpanElement>({ amount: 0.2 });

  React.useEffect(() => {
    (window as unknown as { __hlRevealReady?: boolean }).__hlRevealReady = true;
  }, []);

  return (
    <span
      ref={ref}
      data-reveal="lines"
      data-shown={inView ? "" : undefined}
      className={cn("block", className)}
    >
      {lines.map((line, index) => (
        /*
          `pb-[0.12em]` on the clipping box, and it is not optional.

          A mask set to the exact line box clips descenders — the tail of a "y"
          or a "g" on the final line gets shaved off, and it looks like a
          rendering fault rather than a design choice. The extra sliver of
          padding gives the glyphs somewhere to live while keeping the mask
          tight enough that the line still reads as emerging from an edge.
        */
        <span
          key={index}
          className={cn("block overflow-hidden pb-[0.12em]", lineClassName)}
        >
          <span
            className="reveal-line block"
            style={
              { "--line-delay": `${delay + index * stagger}s` } as React.CSSProperties
            }
          >
            {line}
          </span>
        </span>
      ))}
    </span>
  );
}
