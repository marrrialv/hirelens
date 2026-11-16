"use client";

import * as React from "react";
import Link from "next/link";
import { motion, useInView } from "motion/react";
import { ArrowRight, Check, Mic, RotateCcw, ScanSearch, X } from "lucide-react";
import { useReducedMotion } from "@/components/motion/use-reduced-motion";
import { CompanyMark } from "@/components/ui/company-logo";
import type { DemoStatus, LandingDemo } from "@/lib/demo/landing";
import { cn } from "@/lib/utils";

/**
 * The landing page below the hero: what HireLens does, shown doing it.
 *
 * Three short sections instead of a dozen long ones. Each plays once, in a
 * few seconds, when it comes into view — the live X-Ray reading a listing
 * against a CV, a weak line being rewritten, and what comes after — and each
 * replays the product's own output for the sample CV (src/lib/demo/landing.ts),
 * not numbers written for a slide.
 *
 * Without script, and for anyone who asked for less motion, every section
 * renders finished: the server sends the end state, and only a browser that
 * will animate resets it to the start, while it is still below the fold.
 */

const EASE = [0.22, 1, 0.36, 1] as const;

const subscribeNothing = () => () => {};
/** False on the server and during hydration, true after: no mismatch. */
function useIsClient() {
  return React.useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
}

/**
 * Step through a sequence while the section is on screen. Renders finished on
 * the server and for reduced motion; once hydrated in a browser that will
 * animate, it starts from the beginning, advances one step at a time while in
 * view, and pauses when scrolled away. `stepMs` may vary by step, so a step
 * that types a line lasts as long as the typing.
 */
function usePlayback(total: number, stepMs: number | ((step: number) => number), startMs = 350) {
  const ref = React.useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const client = useIsClient();
  const inView = useInView(ref, { amount: 0.4 });
  const [count, setCount] = React.useState(0);
  const animating = client && !reduced;
  const step = animating ? count : total;
  // Read through a ref: a caller's inline function is new on every render,
  // and a typing step re-renders every frame, which would reset the timer.
  const timing = React.useRef(stepMs);
  React.useEffect(() => {
    timing.current = stepMs;
  });

  React.useEffect(() => {
    if (!animating || !inView || count >= total) return;
    const ms = timing.current;
    const wait = count === 0 ? startMs : typeof ms === "function" ? ms(count) : ms;
    const timer = window.setTimeout(() => setCount((s) => s + 1), wait);
    return () => window.clearTimeout(timer);
  }, [animating, inView, count, total, startMs]);

  const replay = React.useCallback(() => setCount(0), []);
  return { ref, step, done: step >= total, replay, animating };
}

const TYPE_CPS = 70;
/** How long a line takes to type, so the step that types it can wait for it. */
const typingMs = (text: string) => Math.round((text.length / TYPE_CPS) * 1000);

/** Characters of `text` shown: none before its step, all after, counting during. */
function useTypewriter(text: string, phase: "before" | "typing" | "after") {
  const [n, setN] = React.useState(0);
  React.useEffect(() => {
    if (phase !== "typing") return;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const next = Math.min(text.length, Math.floor(((now - start) / 1000) * TYPE_CPS));
      setN(next);
      if (next < text.length) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      setN(0);
    };
  }, [phase, text]);
  return phase === "after" ? text.length : phase === "before" ? 0 : n;
}

const phaseOf = (step: number, at: number) => (step < at ? "before" : step === at ? "typing" : "after");

function SectionHead({ eyebrow, title, sub }: { eyebrow: string; title: React.ReactNode; sub: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="eyebrow mb-3">{eyebrow}</p>
      <h2 className="display-lg text-balance text-[2rem] leading-[1.08] tracking-[-0.025em] text-ink-strong sm:text-section">
        {title}
      </h2>
      <p className="mx-auto mt-4 max-w-xl text-balance text-body leading-relaxed text-ink-muted sm:text-lead">{sub}</p>
    </div>
  );
}

/* =========================================================== X-Ray live === */

const STATUS: Record<DemoStatus, { label: string; chip: string; mark: string }> = {
  strong: {
    label: "Strong evidence",
    chip: "bg-[hsl(152_60%_93%)] text-[hsl(156_70%_24%)]",
    mark: "bg-[hsl(152_62%_42%)]",
  },
  partial: {
    label: "Partial evidence",
    chip: "bg-[hsl(38_100%_92%)] text-[hsl(30_80%_28%)]",
    mark: "bg-[hsl(38_95%_54%)]",
  },
  listed: {
    label: "Partial evidence",
    chip: "bg-[hsl(38_100%_92%)] text-[hsl(30_80%_28%)]",
    mark: "bg-[hsl(38_95%_54%)]",
  },
  missing: {
    label: "Missing",
    chip: "bg-[hsl(4_90%_95%)] text-[hsl(4_70%_38%)]",
    mark: "bg-[hsl(4_80%_60%)]",
  },
};

export function XRayLive({ demo }: { demo: LandingDemo }) {
  const total = demo.rows.length + 1; // every row, then the result
  const { ref, step, done, replay, animating } = usePlayback(total, 720);
  const n = demo.rows.length;
  // Step k (1…n) reads row k−1 while the rows before it show their result;
  // the last step shows the score.
  const active = done || step < 1 ? -1 : step - 1;
  const rowsDone = done ? n : Math.max(step - 1, 0);
  const { totals } = demo;
  const tally = [
    { key: "strong", n: totals.strong, label: "Strong evidence", mark: STATUS.strong.mark },
    { key: "partial", n: totals.partial, label: "Partial evidence", mark: STATUS.partial.mark },
    { key: "missing", n: totals.missing, label: "Missing", mark: STATUS.missing.mark },
    { key: "nice", n: totals.nice, label: totals.nice === 1 ? "Nice-to-have" : "Nice-to-haves", mark: "bg-[hsl(214_60%_80%)]" },
  ];

  return (
    <section id="how-it-works" className="relative scroll-mt-20 py-14 sm:py-24">
      <div className="container">
        <SectionHead
          eyebrow="Application X-Ray"
          title={
            <>
              Paste a job. <span className="text-ink-subtle">See what your CV proves.</span>
            </>
          }
          sub={`A real X-Ray of a sample CV against a ${demo.company} listing. Every line below is the product's own output.`}
        />

        <div ref={ref} className="mx-auto mt-8 grid max-w-5xl grid-cols-[minmax(0,1fr)] gap-4 sm:mt-12 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
          {/* The listing, read one requirement at a time. */}
          <div className="glass glass-deep rounded-2xl p-4 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-ink-subtle">The job</p>
                <p className="truncate text-caption font-semibold text-ink-strong">
                  {demo.role} · {demo.company}
                </p>
              </div>
              <p className="flex shrink-0 items-center gap-1.5 text-[0.75rem] text-ink-subtle">
                <span className={cn("size-1.5 rounded-full", done ? "bg-[hsl(152_62%_42%)]" : "xray-blink bg-accent-fill")} />
                {done ? "Read" : step < 1 ? `${n} to read` : `Reading ${step} of ${n}`}
              </p>
            </div>

            <ol className="mt-4 space-y-2">
              {demo.rows.map((row, i) => {
                const read = i < rowsDone;
                const reading = i === active;
                const s = STATUS[row.status];
                return (
                  <li
                    key={row.id}
                    className={cn(
                      "relative overflow-hidden rounded-xl border px-3.5 py-2.5 transition-[background-color,border-color,opacity] duration-300",
                      reading ? "border-accent/40 bg-accent-soft" : "border-line bg-surface/70",
                      !read && !reading && "opacity-50",
                    )}
                  >
                    {reading ? <span aria-hidden className="xray-scan absolute inset-y-0 left-0 w-1/3" /> : null}
                    <div className="relative flex items-start gap-2.5">
                      <span
                        aria-hidden
                        className={cn("mt-1.5 size-2 shrink-0 rounded-full transition-colors duration-300", read ? s.mark : "bg-line")}
                      />
                      <p className="min-w-0 flex-1 text-caption font-semibold leading-snug text-ink-strong">{row.requirement}</p>
                      {read ? (
                        <motion.span
                          initial={{ opacity: 0, transform: "scale(0.9)" }}
                          animate={{ opacity: 1, transform: "scale(1)" }}
                          transition={{ type: "spring", duration: 0.4, bounce: 0.3 }}
                          className={cn("shrink-0 rounded-md px-1.5 py-0.5 text-[0.6875rem] font-semibold", s.chip)}
                        >
                          {s.label}
                        </motion.span>
                      ) : reading ? (
                        <span className="shrink-0 text-[0.6875rem] font-semibold text-accent">Checking your CV…</span>
                      ) : null}
                    </div>
                    {read ? (
                      <motion.p
                        initial={{ opacity: 0, transform: "translateY(3px)" }}
                        animate={{ opacity: 1, transform: "translateY(0px)" }}
                        transition={{ duration: 0.3, ease: EASE, delay: 0.05 }}
                        className="relative mt-1 pl-[1.125rem] text-[0.75rem] leading-snug text-ink-muted"
                      >
                        {row.evidence ? (
                          <>
                            Your CV: <span className="text-ink">“{row.evidence}”</span>
                          </>
                        ) : row.status === "listed" ? (
                          "In your skills list, but no role on your CV shows it."
                        ) : (
                          "No line in your CV shows this."
                        )}
                      </motion.p>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          </div>

          {/* The result. */}
          <div className="glass glass-deep flex flex-col items-center rounded-2xl p-6 text-center sm:p-8">
            <p className="flex items-center gap-1.5 text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-accent">
              <ScanSearch className="size-3.5" aria-hidden />
              Your X-Ray
            </p>
            <ScoreDial score={demo.score} show={done} animate={animating} />
            <p className="mt-1 text-body font-semibold text-ink-strong">Evidence coverage</p>
            <p className="mt-1 max-w-[16rem] text-[0.75rem] leading-snug text-ink-subtle">
              How much of this job the CV shows. Not a chance of being hired.
            </p>
            <p className="mt-5 text-[0.75rem] text-ink-subtle">All {totals.requirements} requirements in the listing</p>
            <dl className="mt-2 grid w-full grid-cols-2 gap-2 text-left">
              {tally.map((t, i) => (
                <motion.div
                  key={t.key}
                  initial={false}
                  animate={{ opacity: done ? 1 : 0.4, transform: done ? "translateY(0px)" : "translateY(4px)" }}
                  transition={{ duration: 0.35, ease: EASE, delay: done ? 0.5 + i * 0.07 : 0 }}
                  className="rounded-xl bg-surface/80 px-3 py-2 ring-1 ring-line"
                >
                  <dt className="flex items-center gap-1.5 text-[0.6875rem] font-medium text-ink-muted">
                    <span aria-hidden className={cn("size-1.5 rounded-full", t.mark)} />
                    {t.label}
                  </dt>
                  <dd className="text-[1.25rem] font-semibold leading-tight tracking-[-0.02em] text-ink-strong">
                    {done ? t.n : "–"}
                  </dd>
                </motion.div>
              ))}
            </dl>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/example"
                className="focus-ring group inline-flex h-11 items-center gap-2 rounded-pill bg-dark px-5 text-caption font-semibold text-ink-inverted"
              >
                See the full X-Ray
                <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
              </Link>
              <button
                type="button"
                onClick={replay}
                className="focus-ring inline-flex h-11 items-center gap-1.5 rounded-pill px-3 text-caption font-semibold text-accent"
              >
                <RotateCcw className="size-3.5" aria-hidden />
                Run again
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** The score as a ring that draws, and a number that counts, once the read is done. */
function ScoreDial({ score, show, animate }: { score: number; show: boolean; animate: boolean }) {
  const [count, setCount] = React.useState(0);
  React.useEffect(() => {
    if (!show || !animate) return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 900);
      setCount(Math.round(score * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      setCount(0);
    };
  }, [show, animate, score]);
  const shown = animate ? count : score;

  const r = 52;
  const tone = score >= 70 ? "hsl(152 62% 40%)" : score >= 50 ? "hsl(38 95% 50%)" : "hsl(4 80% 56%)";
  return (
    <div className="relative mt-4 grid size-40 place-items-center" role="img" aria-label={`Evidence coverage ${score} out of 100`}>
      <svg viewBox="0 0 120 120" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="60" cy="60" r={r} fill="none" stroke="hsl(var(--sunken))" strokeWidth="10" />
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          stroke={tone}
          strokeWidth="10"
          opacity={show ? 1 : 0}
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={`${show ? score : 0} 100`}
          style={{ transition: "stroke-dasharray 900ms cubic-bezier(0.22, 1, 0.36, 1)" }}
        />
      </svg>
      <p className="text-[2.75rem] font-semibold leading-none tracking-[-0.04em] text-ink-strong" aria-hidden>
        {show ? shown : "–"}
        {show ? <span className="text-[0.5em] text-ink-muted">%</span> : null}
      </p>
    </div>
  );
}

/* ================================================================= Fix === */

/** Placeholders ("[what changed as a result]") as the dashed chips the editor shows. */
function withBlanks(text: string) {
  // A placeholder still being typed ("[what chan") is already a chip.
  return text.split(/(\[[^\]]*(?:\]|$))/).map((part, i) =>
    part.startsWith("[") ? (
      <span
        key={i}
        className="mx-0.5 rounded-md border border-dashed border-accent/60 bg-accent-soft px-1.5 py-0.5 text-accent"
      >
        {part.replace(/^\[|\]$/g, "")}
      </span>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    ),
  );
}

export function FixLine({ demo }: { demo: LandingDemo }) {
  const [which, setWhich] = React.useState(0);
  const fix = demo.fixes[which];
  const after = fix?.after ?? "";
  // 0 start · 1 struck through · 2 the rewrite types in · 3 the ask
  const { ref, step, replay } = usePlayback(3, (s) => (s === 2 ? typingMs(after) + 250 : 800));
  const typed = useTypewriter(after, phaseOf(step, 2));

  if (!fix) return null;
  const visible = fix.after.slice(0, typed);

  return (
    <section id="improve" className="relative scroll-mt-20 py-14 sm:py-24">
      <div className="container">
        <SectionHead
          eyebrow="Fix what is fixable"
          title={
            <>
              Weak lines, rewritten. <span className="text-ink-subtle">Your facts, never invented.</span>
            </>
          }
          sub="Your own lines, said more clearly for the job. Where only you know the number, HireLens leaves a space and asks."
        />

        <div ref={ref} className="glass glass-deep mx-auto mt-8 max-w-3xl rounded-2xl p-5 sm:mt-12 sm:p-8">
          <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-ink-subtle">Your CV, as written</p>
          <p className="relative mt-2 text-body leading-relaxed text-ink sm:text-lead">
            {/* The strike is a background on the inline text, so it sweeps
                line by line when the sentence wraps. */}
            <span className={cn("fix-strike", step >= 1 && "is-struck")}>{fix.before}</span>
            {step >= 1 ? <span className="sr-only"> (replaced)</span> : null}
          </p>

          <div className="my-5 flex items-center gap-3" aria-hidden>
            <span className="h-px flex-1 bg-line" />
            <span className="grid size-8 place-items-center rounded-full bg-accent-fill text-on-accent shadow-[0_6px_14px_-6px_hsl(219_97%_40%/0.6)]">
              <ArrowRight className="size-4 rotate-90" />
            </span>
            <span className="h-px flex-1 bg-line" />
          </div>

          <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-[hsl(156_70%_24%)]">Said more clearly</p>
          <p className="mt-2 min-h-[3.5em] text-body font-medium leading-relaxed text-ink-strong sm:text-lead">
            <span className="sr-only">{fix.after}</span>
            <span aria-hidden>
              {withBlanks(visible)}
              {typed < fix.after.length && step >= 2 ? <span className="xray-caret">|</span> : null}
            </span>
          </p>

          <motion.p
            initial={false}
            animate={{ opacity: step >= 3 ? 1 : 0, transform: step >= 3 ? "translateY(0px)" : "translateY(4px)" }}
            transition={{ duration: 0.35, ease: EASE }}
            className="mt-5 rounded-xl bg-accent-soft px-4 py-3 text-caption text-ink"
          >
            <span className="font-semibold text-accent">Only you can add:</span> {fix.needs}.
          </motion.p>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-1.5" role="tablist" aria-label="Examples">
              {demo.fixes.map((f, i) => (
                <button
                  key={f.before}
                  type="button"
                  role="tab"
                  aria-selected={i === which}
                  aria-label={`Example ${i + 1}`}
                  onClick={() => {
                    setWhich(i);
                    replay();
                  }}
                  className={cn(
                    "focus-ring h-2.5 rounded-full transition-[width,background-color] duration-300",
                    i === which ? "w-7 bg-accent-fill" : "w-2.5 bg-line",
                  )}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setWhich((w) => (w + 1) % demo.fixes.length);
                replay();
              }}
              className="focus-ring inline-flex h-10 items-center gap-1.5 rounded-pill px-3 text-caption font-semibold text-accent"
            >
              Next example
              <ArrowRight className="size-3.5" aria-hidden />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ======================================================== After the X-Ray === */

export function AfterXRay({ demo }: { demo: LandingDemo }) {
  return (
    <section className="relative py-14 sm:py-24">
      <div className="container">
        <SectionHead
          eyebrow="After the X-Ray"
          title={
            <>
              Then practise, <span className="text-ink-subtle">and keep every application moving.</span>
            </>
          }
          sub="Questions written from the same job and CV, and every application on one board with its next step."
        />
        <div className="mx-auto mt-8 grid max-w-5xl grid-cols-[minmax(0,1fr)] gap-4 sm:mt-12 md:grid-cols-2">
          <Practise question={demo.question} />
          <Track board={demo.board} />
        </div>
      </div>
    </section>
  );
}

function Practise({ question }: { question: string }) {
  // 0 waiting · 1 the question types in · 2 the answer is being recorded
  const { ref, step } = usePlayback(2, typingMs(question) + 300, 400);
  const typed = useTypewriter(question, phaseOf(step, 1));

  return (
    <div ref={ref} className="glass glass-deep flex flex-col rounded-2xl p-5 sm:p-7">
      <div className="flex items-center justify-between">
        <p className="text-body font-semibold text-ink-strong">Practise the questions</p>
        <span className="rounded-md bg-accent-soft px-1.5 py-0.5 text-[0.6875rem] font-semibold text-accent">Pro: out loud</span>
      </div>
      <div className="mt-5 flex items-start gap-4">
        <span aria-hidden className="coach-orb mt-1 size-14 shrink-0 rounded-full" />
        <p className="min-h-[5.5em] flex-1 rounded-2xl rounded-tl-md bg-surface px-4 py-3 text-caption leading-relaxed text-ink-strong ring-1 ring-line">
          <span className="sr-only">{question}</span>
          <span aria-hidden>{question.slice(0, typed)}</span>
        </p>
      </div>
      <div className="mt-5 flex items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-fill text-on-accent">
          <Mic className="size-4" aria-hidden />
        </span>
        <div aria-hidden className={cn("flex h-8 min-w-0 flex-1 items-center justify-between", step >= 2 && "xray-wave")}>
          {Array.from({ length: 28 }, (_, i) => (
            <span
              key={i}
              className="w-[3px] shrink-0 rounded-full bg-accent/60"
              style={{ height: `${30 + ((i * 37) % 60)}%`, "--i": i } as React.CSSProperties}
            />
          ))}
        </div>
      </div>
      <p className="mt-4 text-caption text-ink-muted">Answer out loud or in writing, and get feedback on every answer.</p>
    </div>
  );
}

const COLUMNS = ["Saved", "Applied", "Interview"] as const;

function Track({ board }: { board: LandingDemo["board"] }) {
  const { ref, step } = usePlayback(1, 900, 900);
  const moved = step >= 1;
  // Stripe starts in Applied and moves to Interview; the rest stay put.
  // No offers on a demo board: it shows the tracking, not an outcome.
  const [stripe, cloudflare, linear, vercel] = board;
  const placed: Record<(typeof COLUMNS)[number], LandingDemo["board"]> = {
    Saved: [vercel].filter(Boolean),
    Applied: [...(moved ? [] : [stripe]), linear].filter(Boolean),
    Interview: [...(moved ? [stripe] : []), cloudflare].filter(Boolean),
  };

  return (
    <div ref={ref} className="glass glass-deep flex flex-col rounded-2xl p-5 sm:p-7">
      <p className="text-body font-semibold text-ink-strong">Track every application</p>
      <div className="mt-5 grid grid-cols-3 gap-2">
        {COLUMNS.map((column) => (
          <div key={column} className="min-w-0 rounded-xl bg-ink/[0.035] p-2">
            <p className="px-1 pb-2 text-[0.6875rem] font-semibold text-ink-muted">
              {column} <span className="font-normal text-ink-subtle">({placed[column].length})</span>
            </p>
            <div className="flex min-h-[7.5rem] flex-col gap-1.5">
              {placed[column].map((card) => (
                <motion.div
                  key={card.company}
                  layoutId={`board-${card.company}`}
                  transition={{ type: "spring", duration: 0.6, bounce: 0 }}
                  className="flex min-w-0 items-center gap-1.5 rounded-lg bg-surface p-1.5 shadow-[0_1px_2px_hsl(220_30%_20%/0.06)] ring-1 ring-line"
                >
                  <CompanyMark name={card.company} logo={card.logo} size={22} />
                  <span className="truncate text-[0.6875rem] font-semibold text-ink-strong">{card.company}</span>
                </motion.div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-4 flex items-center gap-1.5 text-caption text-ink-muted">
        {moved ? (
          <Check className="size-3.5 text-[hsl(152_62%_40%)]" aria-hidden />
        ) : (
          <X className="size-3.5 opacity-0" aria-hidden />
        )}
        Drag a card when things move. Each one keeps its X-Ray.
      </p>
    </div>
  );
}
