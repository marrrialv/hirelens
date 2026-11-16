"use client";

import * as React from "react";
import Image from "next/image";
import { motion, useInView, type Transition } from "motion/react";
import { Reveal } from "@/components/motion/reveal";
import { useReducedMotion } from "@/components/motion/use-reduced-motion";
import { useIsClient } from "@/components/motion/use-is-client";
import desktop from "../../../public/screens/dashboard.png";
import mobile from "../../../public/screens/phone-analysis.png";

/**
 * "See it in action": the app on a laptop and a phone, side by side.
 *
 * One still scene, played once: as it comes into view the laptop's lid
 * swings open on its hinge (we look at it from a little above, so it starts
 * as a closed lid of aluminium), the screen wakes on the dashboard, and the
 * phone rises in front of it on the X-Ray. Then nothing moves. There is
 * nothing to step through and no screens swapping; what stays is the
 * picture of the product on both devices.
 *
 * The server, a browser without script, and reduced motion all get the
 * finished scene. The screens are real captures of the shipping product on
 * a demo account (scripts/shoot-screens.mjs).
 */

/** A hinge: quick to leave the closed position, a long damped settle. */
const HINGE = [0.22, 1, 0.36, 1] as const;

export function InAction() {
  const reduced = useReducedMotion();
  const client = useIsClient();
  const stage = React.useRef<HTMLDivElement>(null);
  const seen = useInView(stage, { once: true, amount: 0.35 });
  const animate = client && !reduced;
  const open = !animate || seen;
  // Closing (only ever on arrival, below the fold) is instant; opening plays.
  const play = (t: Transition): Transition => (animate && open ? t : { duration: 0 });

  return (
    <section id="today" className="relative scroll-mt-20 overflow-hidden py-14 sm:py-16">
      <div className="container">
        <Reveal>
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow mb-3">See it in action</p>
            <h2 className="display-lg text-balance text-[2rem] leading-[1.08] tracking-[-0.025em] text-ink-strong sm:text-section">
              At your desk, <span className="text-ink-subtle">or on the way.</span>
            </h2>
            <p className="mx-auto mt-4 max-w-md text-balance text-body leading-relaxed text-ink-muted">
              The whole app, on your laptop and on your phone.
            </p>
          </div>
        </Reveal>

        <div ref={stage} className="relative mx-auto mt-8 w-full max-w-[42rem] sm:mt-10">
          <div className="relative aspect-[100/66]">
            {/* Where the laptop meets the desk. */}
            <span
              aria-hidden
              className="absolute bottom-[2.5%] left-[4%] right-[4%] h-[6%] rounded-[50%] bg-[radial-gradient(closest-side,hsl(222_40%_18%/0.22),transparent)]"
            />

            {/* The laptop. Looked at from a little above, so the closed lid shows its back. */}
            <div className="absolute inset-x-0 bottom-[4.5%] [perspective-origin:50%_-40%] [perspective:2600px]">
              <motion.div
                className="relative z-[1] mx-[7%] [transform-origin:50%_100%] [transform-style:preserve-3d]"
                initial={false}
                animate={{ transform: open ? "rotateX(0deg)" : "rotateX(-87deg)" }}
                transition={play({ duration: 1.35, ease: HINGE })}
              >
                {/* The screen side. */}
                <div className="laptop-bezel relative [backface-visibility:hidden]">
                  <span aria-hidden className="absolute left-1/2 top-[1.3%] size-[0.55%] min-h-[3px] min-w-[3px] -translate-x-1/2 rounded-full bg-[#26262b]" />
                  <div className="relative aspect-[16/10] overflow-hidden rounded-[0.35%] bg-black">
                    <Image
                      src={desktop}
                      alt="The HireLens dashboard on a laptop: every job checked on one dial with the best match at 72%, and counts of jobs, matches and applications."
                      fill
                      sizes="(min-width: 768px) 580px, 86vw"
                      placeholder="blur"
                      className="object-cover object-top"
                    />
                    {/* The screen is dark until the lid is most of the way up. */}
                    <motion.span
                      aria-hidden
                      className="absolute inset-0 bg-[#050507]"
                      initial={false}
                      animate={{ opacity: open ? 0 : 1 }}
                      transition={play({ delay: 0.55, duration: 0.7, ease: "easeOut" })}
                    />
                    <span aria-hidden className="laptop-glass absolute inset-0" />
                  </div>
                </div>
                {/* The back of the lid. */}
                <div aria-hidden className="laptop-lid absolute inset-0 [backface-visibility:hidden] [transform:rotateX(180deg)]" />
              </motion.div>
              <div aria-hidden className="laptop-base relative">
                <span className="laptop-notch absolute left-1/2 top-0 h-[42%] w-[13%] -translate-x-1/2" />
              </div>
            </div>

            {/* The phone, in front, over the laptop's sidebar. */}
            <motion.div
              className="absolute bottom-0 left-0 z-[2] w-[21%] sm:left-[1%]"
              initial={false}
              animate={{ opacity: open ? 1 : 0, transform: open ? "translateY(0%)" : "translateY(12%)" }}
              transition={play({ delay: 0.85, duration: 0.8, ease: HINGE })}
            >
              <div className="device relative rounded-[18%/8.4%] p-[3.6%]">
                <span aria-hidden className="device-button -left-[1.2%] top-[19%] h-[5%]" />
                <span aria-hidden className="device-button -left-[1.2%] top-[27%] h-[9%]" />
                <span aria-hidden className="device-button -right-[1.2%] top-[25%] h-[13%]" />
                <div className="relative aspect-[390/844] overflow-hidden rounded-[15%/7%] bg-canvas">
                  <Image
                    src={mobile}
                    alt="The Application X-Ray on a phone: 72% evidence coverage and how many points rewording the CV would gain."
                    fill
                    sizes="(min-width: 768px) 140px, 21vw"
                    placeholder="blur"
                    className="object-cover object-top"
                  />
                </div>
                <span aria-hidden className="absolute left-1/2 top-[2.6%] h-[2%] w-[27%] -translate-x-1/2 rounded-full bg-black" />
              </div>
            </motion.div>
          </div>
        </div>

        <motion.p
          className="mt-5 text-balance text-center text-[0.75rem] text-ink-subtle"
          initial={false}
          animate={{ opacity: open ? 1 : 0 }}
          transition={play({ delay: 1.1, duration: 0.4 })}
        >
          Real screens of the app on a demo account. The person is invented; the screens are not.
        </motion.p>
      </div>
    </section>
  );
}
