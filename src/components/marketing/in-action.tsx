"use client";

import * as React from "react";
import Image, { type StaticImageData } from "next/image";
import { AnimatePresence, motion, useInView, type Variants } from "motion/react";
import { Reveal } from "@/components/motion/reveal";
import { useReducedMotion } from "@/components/motion/use-reduced-motion";
import { useIsClient } from "@/components/motion/use-is-client";
import { cn } from "@/lib/utils";
import analysis from "../../../public/screens/phone-analysis.png";
import dashboard from "../../../public/screens/phone-dashboard.png";
import interview from "../../../public/screens/phone-interview.png";

/**
 * "See it in action": a short tour of the app on one phone.
 *
 * Three steps beside one phone: Home, the X-Ray, the coach. The tour moves
 * through them while it is on screen, a line under the current step filling
 * as it goes; choosing a step, the arrow keys, or a swipe on the screen
 * takes over and stops it.
 *
 * The screens change the way a phone changes them: the next one is pushed
 * in whole from the edge on the iOS navigation curve while the one beneath
 * eases back and dims, so two screens are never seen through each other.
 * The highlight behind the current step travels to the next one rather
 * than blinking across. Nothing is drawn on top of the screenshots.
 *
 * The screens are real captures of the shipping product on a demo account
 * (scripts/shoot-screens.mjs). Reduced motion gets no autoplay and no
 * movement, just the screen for the chosen step.
 */

/** How long each step stays up while the tour plays itself, in ms. */
const DWELL = 5200;
/** iOS's navigation curve: a fast start that settles without a bounce. */
const PUSH_EASE = [0.32, 0.72, 0, 1] as const;

const PUSH: Variants = {
  enter: (dir: number) => ({
    transform: `translateX(${dir > 0 ? 100 : -28}%)`,
    filter: dir > 0 ? "brightness(1)" : "brightness(0.86)",
    zIndex: dir > 0 ? 2 : 1,
  }),
  center: { transform: "translateX(0%)", filter: "brightness(1)" },
  exit: (dir: number) => ({
    transform: `translateX(${dir > 0 ? -28 : 100}%)`,
    filter: dir > 0 ? "brightness(0.86)" : "brightness(1)",
    zIndex: dir > 0 ? 1 : 2,
  }),
};

interface Step {
  key: string;
  tab: string;
  title: string;
  body: string;
  src: StaticImageData;
  alt: string;
}

const STEPS: Step[] = [
  {
    key: "home",
    tab: "Home",
    title: "See where you stand",
    body: "Every job you have checked on one dial, best match first, and what to do next.",
    src: dashboard,
    alt: "Home on a phone: a welcome back, buttons to upload a CV or add a job, and every job you have checked on one dial, at its match.",
  },
  {
    key: "xray",
    tab: "X-Ray",
    title: "Know what your CV proves",
    body: "Evidence coverage for each job, and the points that rewording your CV would gain.",
    src: analysis,
    alt: "The Application X-Ray on a phone: 72% evidence coverage, how many points rewording the CV would gain, and what the job asks for.",
  },
  {
    key: "coach",
    tab: "Coach",
    title: "Practise out loud",
    body: "The questions this employer is most likely to ask, with feedback on every answer.",
    src: interview,
    alt: "The interview coach on a phone: ready to practise, out loud, the questions this employer is most likely to ask.",
  },
];

const SIZES = "(min-width: 1024px) 252px, 218px";

export function InAction() {
  const reduced = useReducedMotion();
  const client = useIsClient();
  const ref = React.useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.45 });
  const [[active, dir], setView] = React.useState<[number, number]>([0, 1]);
  const [auto, setAuto] = React.useState(true);
  const tabs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const playing = client && auto && !reduced;
  const moving = client && !reduced;
  const step = STEPS[active];
  const n = STEPS.length;

  const show = (i: number, direction: number) => setView([(i + n) % n, direction]);
  const choose = (i: number, focus = false) => {
    setAuto(false);
    const next = (i + n) % n;
    if (next !== active) show(next, i > active ? 1 : -1);
    if (focus) tabs.current[next]?.focus();
  };

  return (
    <section id="today" className="relative scroll-mt-20 py-14 sm:py-20">
      <div ref={ref} className="container">
        <div className="mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)] items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16">
          {/* The steps. */}
          <div>
            <Reveal>
              <div className="text-center lg:text-left">
                <p className="eyebrow mb-3">See it in action</p>
                <h2 className="display-lg text-balance text-[2rem] leading-[1.08] tracking-[-0.025em] text-ink-strong sm:text-section">
                  The whole thing works <span className="text-ink-subtle">on your phone.</span>
                </h2>
                <p className="mx-auto mt-4 max-w-md text-body leading-relaxed text-ink-muted lg:mx-0">
                  The full app, not a smaller version of it.
                </p>
              </div>
            </Reveal>

            <div
              role="tablist"
              aria-label="Screens"
              onKeyDown={(e) => {
                if (e.key === "ArrowRight" || e.key === "ArrowDown") {
                  e.preventDefault();
                  choose(active + 1, true);
                } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
                  e.preventDefault();
                  choose(active - 1, true);
                }
              }}
              className="mx-auto mt-7 flex max-w-sm gap-1 rounded-pill bg-ink/[0.04] p-1 lg:mx-0 lg:mt-9 lg:max-w-none lg:flex-col lg:gap-1.5 lg:rounded-none lg:bg-transparent lg:p-0"
            >
              {STEPS.map((s, i) => {
                const on = i === active;
                return (
                  <button
                    key={s.key}
                    ref={(el) => {
                      tabs.current[i] = el;
                    }}
                    type="button"
                    role="tab"
                    id={`tour-tab-${s.key}`}
                    aria-selected={on}
                    aria-controls="tour-screen"
                    tabIndex={on ? 0 : -1}
                    onClick={() => choose(i)}
                    className={cn(
                      "focus-ring relative isolate flex-1 rounded-pill px-3 py-2 text-caption font-semibold transition-colors duration-200",
                      "lg:rounded-2xl lg:px-5 lg:py-4 lg:text-left",
                      on ? "text-ink-strong" : "text-ink-muted hover:text-ink-strong",
                    )}
                  >
                    {/* The highlight travels from step to step. */}
                    {on ? (
                      <motion.span
                        layoutId={moving ? "tour-highlight" : undefined}
                        transition={{ type: "spring", duration: 0.5, bounce: 0 }}
                        className="absolute inset-0 -z-10 rounded-pill bg-surface shadow-card ring-1 ring-ink/[0.06] lg:rounded-2xl"
                      />
                    ) : null}
                    <span className="lg:hidden">{s.tab}</span>
                    <span className="hidden lg:block">
                      <span className="flex items-center gap-2.5 text-body font-semibold">
                        <span
                          className={cn(
                            "grid size-6 shrink-0 place-items-center rounded-full text-[0.75rem] transition-colors duration-300",
                            on ? "bg-accent-fill text-on-accent" : "bg-ink/[0.06] text-ink-muted",
                          )}
                        >
                          {i + 1}
                        </span>
                        {s.title}
                      </span>
                      <span className="mt-1 block pl-[2.125rem] text-caption font-normal leading-relaxed text-ink-muted">
                        {s.body}
                      </span>
                    </span>
                    {/* The tour's clock: when this line fills, the next screen comes in. */}
                    {on && playing ? (
                      <span aria-hidden className="absolute inset-x-4 bottom-1 h-[2px] overflow-hidden rounded-full bg-ink/[0.06] lg:inset-x-5 lg:bottom-2.5">
                        <span
                          className="tour-progress block h-full rounded-full bg-accent-fill"
                          style={{ animationDuration: `${DWELL}ms`, animationPlayState: inView ? "running" : "paused" }}
                          onAnimationEnd={() => show(active + 1, 1)}
                        />
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            <p className="mt-6 hidden text-balance text-[0.75rem] text-ink-subtle lg:block">
              Real screens of the app on a demo account. The person is invented; the screens are not.
            </p>
          </div>

          {/* The phone. */}
          <div className="flex flex-col items-center">
            <Reveal delay={0.1}>
              <div className="relative w-[236px] lg:w-[272px]">
                <span
                  aria-hidden
                  className="absolute -bottom-5 left-1/2 h-10 w-[85%] -translate-x-1/2 rounded-[50%] bg-[radial-gradient(closest-side,hsl(222_40%_20%/0.2),transparent)]"
                />
                <div className="device relative rounded-[2.7rem] p-[9px] lg:rounded-[3.05rem] lg:p-[10px]">
                  <span aria-hidden className="device-button -left-[3px] top-[19%] h-[5%]" />
                  <span aria-hidden className="device-button -left-[3px] top-[27%] h-[9%]" />
                  <span aria-hidden className="device-button -right-[3px] top-[25%] h-[13%]" />

                  <motion.div
                    id="tour-screen"
                    role="tabpanel"
                    aria-labelledby={`tour-tab-${step.key}`}
                    onPanEnd={(_, info) => {
                      if (Math.abs(info.offset.x) > 40 && Math.abs(info.offset.x) > Math.abs(info.offset.y)) {
                        setAuto(false);
                        show(active + (info.offset.x < 0 ? 1 : -1), info.offset.x < 0 ? 1 : -1);
                      }
                    }}
                    style={{ touchAction: "pan-y" }}
                    className="relative aspect-[390/844] select-none overflow-hidden rounded-[2.15rem] bg-canvas lg:rounded-[2.45rem]"
                  >
                    {/* Every screen, loaded up front, so a push never waits on the network. */}
                    <div aria-hidden className="pointer-events-none absolute inset-0 opacity-0">
                      {STEPS.map((s) => (
                        <Image key={s.key} src={s.src} alt="" fill sizes={SIZES} loading="eager" />
                      ))}
                    </div>

                    <AnimatePresence initial={false} custom={dir}>
                      <motion.div
                        key={step.key}
                        custom={dir}
                        variants={PUSH}
                        initial="enter"
                        animate="center"
                        exit="exit"
                        transition={moving ? { duration: 0.62, ease: PUSH_EASE } : { duration: 0 }}
                        className="absolute inset-0 bg-canvas shadow-[-16px_0_32px_-14px_hsl(222_40%_12%/0.35)]"
                      >
                        <Image
                          src={step.src}
                          alt={step.alt}
                          fill
                          sizes={SIZES}
                          placeholder="blur"
                          draggable={false}
                          className="object-cover object-top"
                        />
                      </motion.div>
                    </AnimatePresence>
                  </motion.div>

                  <span aria-hidden className="absolute left-1/2 top-[15px] z-10 h-[17px] w-[64px] -translate-x-1/2 rounded-full bg-black lg:top-[17px] lg:h-[19px] lg:w-[74px]" />
                </div>
              </div>
            </Reveal>

            {/* On a phone the step's sentence sits under the screen. */}
            <div className="mt-7 grid min-h-[3em] max-w-xs text-center lg:hidden">
              <AnimatePresence mode="wait" initial={false}>
                <motion.p
                  key={step.key}
                  initial={moving ? { opacity: 0, transform: "translateY(4px)" } : false}
                  animate={{ opacity: 1, transform: "translateY(0px)" }}
                  exit={moving ? { opacity: 0, transform: "translateY(-4px)" } : undefined}
                  transition={{ duration: 0.2, ease: "easeOut" }}
                  className="text-balance text-caption leading-relaxed text-ink-muted"
                >
                  <span className="font-semibold text-ink-strong">{step.title}.</span> {step.body}
                </motion.p>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
