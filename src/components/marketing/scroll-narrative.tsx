"use client";

import * as React from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { Check } from "lucide-react";
import { DURATION, EASE_OUT } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * Scroll-driven narrative.
 *
 * The left column pins while the right column scrolls; the active step is
 * driven by scroll position rather than by a timer, so the reader is always in
 * control. The panel on the left is a real fragment of the product for each
 * step — the pinning exists to hold that artefact still long enough to read,
 * which is the only reason worth pinning anything.
 *
 * Below `lg` it degrades to a plain stacked list: pinning on a short viewport
 * traps the reader, and there is no room for two columns anyway.
 */

export interface NarrativeStep {
  id: string;
  eyebrow: string;
  title: string;
  body: string;
  panel: React.ReactNode;
}

export function ScrollNarrative({
  steps,
  className,
}: {
  steps: NarrativeStep[];
  className?: string;
}) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [active, setActive] = React.useState(0);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start center", "end center"],
  });

  React.useEffect(() => {
    if (reduced) return;
    return scrollYProgress.on("change", (value) => {
      const index = Math.min(
        steps.length - 1,
        Math.max(0, Math.floor(value * steps.length)),
      );
      setActive(index);
    });
  }, [scrollYProgress, steps.length, reduced]);

  const progressHeight = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);

  return (
    <div
      ref={containerRef}
      className={cn("grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16", className)}
    >
      {/* Pinned artefact */}
      <div className="hidden lg:block">
        <div className="sticky top-28">
          <div className="relative aspect-[4/3.2] w-full">
            {steps.map((step, index) => (
              <motion.div
                key={step.id}
                className="absolute inset-0"
                initial={false}
                animate={{
                  opacity: active === index ? 1 : 0,
                  scale: active === index ? 1 : 0.985,
                  y: active === index ? 0 : 8,
                }}
                transition={{ duration: DURATION.slow, ease: EASE_OUT }}
                style={{ pointerEvents: active === index ? "auto" : "none" }}
                aria-hidden={active !== index}
              >
                {step.panel}
              </motion.div>
            ))}
          </div>
        </div>
      </div>

      {/* Steps */}
      <ol className="relative space-y-14 lg:space-y-32">
        {/* Progress rail, drawn only on the desktop layout. */}
        <div className="absolute inset-y-0 left-0 hidden w-px bg-line lg:block">
          <motion.div
            className="w-px bg-ink-strong"
            style={{ height: reduced ? "100%" : progressHeight }}
          />
        </div>

        {steps.map((step, index) => (
          <li key={step.id} className="lg:pl-8">
            <motion.div
              initial={reduced ? false : { opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: DURATION.slow, ease: EASE_OUT }}
            >
              <div className="flex items-center gap-2.5">
                <span
                  className={cn(
                    "grid size-5 shrink-0 place-items-center rounded-full text-meta transition-colors duration-500",
                    active >= index
                      ? "bg-ink-strong text-ink-inverted"
                      : "bg-sunken text-ink-subtle",
                  )}
                >
                  {active > index ? (
                    <Check className="size-3" strokeWidth={3} />
                  ) : (
                    index + 1
                  )}
                </span>
                <span className="eyebrow">{step.eyebrow}</span>
              </div>

              <h3 className="display mt-4 text-h2 text-ink-strong">
                {step.title}
              </h3>
              <p className="mt-3 max-w-lg text-lead leading-relaxed text-ink-muted">
                {step.body}
              </p>

              {/* Inline artefact for the stacked layout. */}
              <div className="mt-6 lg:hidden">{step.panel}</div>
            </motion.div>
          </li>
        ))}
      </ol>
    </div>
  );
}
