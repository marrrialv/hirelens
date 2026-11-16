"use client";

import * as React from "react";
import Image, { type StaticImageData } from "next/image";
import { motion, useInView } from "motion/react";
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
 * through them on its own while it is on screen, a line under the current
 * step filling as it goes; choosing a step (or swiping the screen on a
 * phone) takes over and stops it. Each screen rings the thing that step is
 * about and, on a wide screen, labels it. The phone is sized so the whole
 * device fits on a laptop screen, which three phones in a row never did.
 *
 * The screens are real captures of the shipping product on a demo account
 * (scripts/shoot-screens.mjs). Reduced motion gets no autoplay and no
 * slides, just the screen for the chosen step.
 */

const EASE = [0.22, 1, 0.36, 1] as const;
/** How long each step stays up while the tour plays itself, in ms. */
const DWELL = 5200;

interface Step {
  key: string;
  tab: string;
  title: string;
  body: string;
  src: StaticImageData;
  alt: string;
  /** What the ring goes round, in % of the screen; `round` for a circle. */
  spot: { x: number; y: number; w: number; h: number; round?: boolean };
  /** The label beside the phone, pointing at the ring. */
  note: string;
}

const STEPS: Step[] = [
  {
    key: "home",
    tab: "Home",
    title: "See where you stand",
    body: "Every job you have checked on one dial, best match first, and what to do next.",
    src: dashboard,
    alt: "Home on a phone: a welcome back, buttons to upload a CV or add a job, and every job you have checked on one dial, at its match.",
    spot: { x: 7, y: 61.5, w: 86, h: 30 },
    note: "Every job you have checked, on one dial",
  },
  {
    key: "xray",
    tab: "X-Ray",
    title: "Know what your CV proves",
    body: "Evidence coverage for each job, and the points that rewording your CV would gain.",
    src: analysis,
    alt: "The Application X-Ray on a phone: 72% evidence coverage, how many points rewording the CV would gain, and what the job asks for.",
    spot: { x: 7, y: 30.5, w: 86, h: 18 },
    note: "How much of the job your CV shows",
  },
  {
    key: "coach",
    tab: "Coach",
    title: "Practise out loud",
    body: "The questions this employer is most likely to ask, with feedback on every answer.",
    src: interview,
    alt: "The interview coach on a phone: ready to practise, out loud, the questions this employer is most likely to ask.",
    spot: { x: 23, y: 26.5, w: 54, h: 25, round: true },
    note: "Answer out loud, get feedback",
  },
];

export function InAction() {
  const reduced = useReducedMotion();
  const client = useIsClient();
  const ref = React.useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.45 });
  const [active, setActive] = React.useState(0);
  const [auto, setAuto] = React.useState(true);
  const tabs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const playing = client && auto && !reduced;
  const animate = client && !reduced;
  const step = STEPS[active];

  const choose = (i: number, focus = false) => {
    const next = (i + STEPS.length) % STEPS.length;
    setAuto(false);
    setActive(next);
    if (focus) tabs.current[next]?.focus();
  };
  const advance = () => setActive((a) => (a + 1) % STEPS.length);

  return (
    <section id="today" className="relative scroll-mt-20 py-14 sm:py-20">
      <div ref={ref} className="container">
        <div className="mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)] items-center gap-8 lg:grid-cols-[minmax(0,1fr)_32rem] lg:gap-12">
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
              className="mx-auto mt-7 flex max-w-sm gap-1 rounded-pill bg-surface/70 p-1 ring-1 ring-line lg:mx-0 lg:mt-9 lg:max-w-none lg:flex-col lg:gap-2 lg:rounded-none lg:bg-transparent lg:p-0 lg:ring-0"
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
                      "focus-ring relative flex-1 overflow-hidden rounded-pill px-3 py-2 text-caption font-semibold transition-[background-color,color,box-shadow] duration-200",
                      "lg:rounded-2xl lg:px-5 lg:py-4 lg:text-left",
                      on
                        ? "bg-surface text-ink-strong shadow-card ring-1 ring-line"
                        : "text-ink-muted hover:text-ink-strong lg:hover:bg-surface/50",
                    )}
                  >
                    <span className="lg:hidden">{s.tab}</span>
                    <span className="hidden lg:block">
                      <span className="flex items-center gap-2.5 text-body font-semibold">
                        <span
                          className={cn(
                            "grid size-6 shrink-0 place-items-center rounded-full text-[0.75rem] transition-colors duration-200",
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
                    {/* The tour's clock: when this line fills, the next step comes up. */}
                    {on && playing ? (
                      <span aria-hidden className="absolute inset-x-4 bottom-1 h-[2px] overflow-hidden rounded-full bg-ink/[0.06] lg:inset-x-5 lg:bottom-2">
                        <span
                          className="tour-progress block h-full rounded-full bg-accent-fill"
                          style={{ animationDuration: `${DWELL}ms`, animationPlayState: inView ? "running" : "paused" }}
                          onAnimationEnd={advance}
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

          {/* The phone, with room on its right for the label. */}
          <div className="flex flex-col items-center lg:items-start">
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
                      choose(active + (info.offset.x < 0 ? 1 : -1));
                    }
                  }}
                  style={{ touchAction: "pan-y" }}
                  className="relative aspect-[390/844] select-none overflow-hidden rounded-[2.15rem] bg-canvas lg:rounded-[2.45rem]"
                >
                  {STEPS.map((s, i) => {
                    const on = i === active;
                    const shift = on ? 0 : i < active ? -12 : 12;
                    return (
                      <motion.div
                        key={s.key}
                        aria-hidden={!on}
                        className="absolute inset-0"
                        initial={false}
                        animate={{
                          opacity: on ? 1 : 0,
                          transform: `translateX(${animate ? shift : 0}%) scale(${on || !animate ? 1 : 0.97})`,
                        }}
                        transition={{ duration: animate ? 0.55 : 0, ease: EASE }}
                      >
                        <Image
                          src={s.src}
                          alt={on ? s.alt : ""}
                          fill
                          sizes="(min-width: 1024px) 252px, 218px"
                          placeholder="blur"
                          draggable={false}
                          className="object-cover object-top"
                        />
                      </motion.div>
                    );
                  })}

                  <motion.span
                    key={`ring-${step.key}`}
                    aria-hidden
                    className={cn(
                      "pointer-events-none absolute border-2 border-accent shadow-[0_0_0_5px_hsl(var(--accent)/0.12)]",
                      step.spot.round ? "rounded-full" : "rounded-2xl",
                    )}
                    style={{ left: `${step.spot.x}%`, top: `${step.spot.y}%`, width: `${step.spot.w}%`, height: `${step.spot.h}%` }}
                    initial={animate ? { opacity: 0, transform: "scale(1.08)" } : false}
                    animate={{ opacity: 1, transform: "scale(1)" }}
                    transition={{ delay: 0.4, duration: 0.45, ease: EASE }}
                  />
                </motion.div>

                <span aria-hidden className="absolute left-1/2 top-[15px] z-10 h-[17px] w-[64px] -translate-x-1/2 rounded-full bg-black lg:top-[17px] lg:h-[19px] lg:w-[74px]" />

                {/* The label, outside the phone, with a rule back to the ring. */}
                <div aria-hidden className="pointer-events-none absolute inset-[10px] hidden lg:block">
                  <motion.span
                    key={`rule-${step.key}`}
                    className="absolute h-px origin-left bg-accent/70"
                    style={{
                      top: `${step.spot.y + step.spot.h / 2}%`,
                      left: `${step.spot.x + step.spot.w}%`,
                      width: `calc(${100 - step.spot.x - step.spot.w}% + 2.25rem)`,
                    }}
                    initial={animate ? { opacity: 0, transform: "scaleX(0)" } : false}
                    animate={{ opacity: 1, transform: "scaleX(1)" }}
                    transition={{ delay: 0.6, duration: 0.35, ease: EASE }}
                  />
                  <span
                    className="absolute left-[calc(100%+2.25rem)] -translate-y-1/2"
                    style={{ top: `${step.spot.y + step.spot.h / 2}%` }}
                  >
                    <motion.span
                      key={`note-${step.key}`}
                      className="glass flex w-max max-w-[12.5rem] text-balance items-center gap-2 rounded-xl px-3 py-2 text-caption font-semibold leading-snug text-ink-strong"
                      initial={animate ? { opacity: 0, transform: "translateX(-8px)" } : false}
                      animate={{ opacity: 1, transform: "translateX(0px)" }}
                      transition={{ delay: 0.75, type: "spring", duration: 0.5, bounce: 0.25 }}
                    >
                      <span className="size-1.5 shrink-0 rounded-full bg-accent-fill" />
                      {step.note}
                    </motion.span>
                  </span>
                </div>
              </div>
            </div>

            {/* On a phone the step's sentence sits under the screen. */}
            <p className="mt-7 min-h-[3em] max-w-xs text-balance text-center text-caption leading-relaxed text-ink-muted lg:hidden">
              <span className="font-semibold text-ink-strong">{step.title}.</span> {step.body}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
