"use client";

import * as React from "react";
import Link from "next/link";
import { motion, useInView } from "motion/react";
import { ArrowRight, Check, ChevronDown, Mic, RotateCcw, ScanSearch } from "lucide-react";
import { useReducedMotion } from "@/components/motion/use-reduced-motion";
import { useIsClient } from "@/components/motion/use-is-client";
import type { DemoStatus, LandingDemo } from "@/lib/demo/landing";
import { cn } from "@/lib/utils";
import { DIMENSIONS, MATCH_CREDIT } from "@/lib/scoring/weights";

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

export const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Step through a sequence while the section is on screen. Renders finished on
 * the server and for reduced motion; once hydrated in a browser that will
 * animate, it starts from the beginning, advances one step at a time while in
 * view, and pauses when scrolled away. `stepMs` may vary by step, so a step
 * that types a line lasts as long as the typing.
 */
export function usePlayback(total: number, stepMs: number | ((step: number) => number), startMs = 350) {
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
const typingMs = (text: string, cps = TYPE_CPS) => Math.round((text.length / cps) * 1000);

/** Characters of `text` shown: none before its step, all after, counting during. */
function useTypewriter(text: string, phase: "before" | "typing" | "after", cps = TYPE_CPS) {
  const [n, setN] = React.useState(0);
  React.useEffect(() => {
    if (phase !== "typing") return;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const next = Math.min(text.length, Math.floor(((now - start) / 1000) * cps));
      setN(next);
      if (next < text.length) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      setN(0);
    };
  }, [phase, text, cps]);
  return phase === "after" ? text.length : phase === "before" ? 0 : n;
}

const phaseOf = (step: number, at: number) => (step < at ? "before" : step === at ? "typing" : "after");

export function SectionHead({ eyebrow, title, sub }: { eyebrow: string; title: React.ReactNode; sub: string }) {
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
          sub={`A real X-Ray of a sample CV against a sample ${demo.company} job. Every line below is the product's own output.`}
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
            <HowScored score={demo.score} />
            <p className="mt-5 text-[0.75rem] text-ink-subtle">All {totals.requirements} requirements in the job</p>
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

/**
 * How the number is made, folded away until asked for.
 *
 * Read from the scoring configuration itself (src/lib/scoring/weights.ts),
 * so this can never describe a different model from the one that scored.
 */
function HowScored({ score }: { score: number }) {
  const partial = Math.round(MATCH_CREDIT.partial * 100);
  return (
    <details className="group mt-3 w-full text-left">
      <summary className="focus-ring mx-auto flex w-fit cursor-pointer list-none items-center gap-1 rounded-md px-1 py-1 text-[0.75rem] font-semibold text-accent [&::-webkit-details-marker]:hidden">
        How is {score} worked out?
        <ChevronDown className="size-3.5 transition-transform duration-200 group-open:rotate-180" aria-hidden />
      </summary>
      <div className="mt-2 rounded-xl bg-surface/80 px-3.5 py-3 ring-1 ring-line">
        <p className="text-[0.75rem] leading-snug text-ink">
          Seven parts, each scored from your CV against this job, then added up with fixed weights:
        </p>
        <ul className="mt-2.5 space-y-1.5">
          {DIMENSIONS.map((d) => (
            <li key={d.key} className="grid grid-cols-[minmax(0,1fr)_4rem_2.25rem] items-center gap-2 text-[0.6875rem]">
              <span className="truncate text-ink-muted">{d.label}</span>
              <span aria-hidden className="h-1 overflow-hidden rounded-full bg-ink/[0.07]">
                <span className="block h-full rounded-full bg-accent-fill" style={{ width: `${(d.weight / 0.3) * 100}%` }} />
              </span>
              <span className="text-right font-semibold tabular-nums text-ink-strong">{Math.round(d.weight * 100)}%</span>
            </li>
          ))}
        </ul>
        <p className="mt-2.5 text-[0.6875rem] leading-snug text-ink-muted">
          In skills, a requirement your CV shows strongly counts in full, a partial one counts {partial}%, a missing one counts nothing.
          The same CV and job always give the same number. Every X-Ray shows this sum part by part.
        </p>
      </div>
    </details>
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
/**
 * A sentence typed in, with the text in the page exactly once.
 *
 * The part not yet typed is already there, transparent: the line keeps its
 * final size from the start, and a screen reader, copy and paste, reader
 * mode and search engines all get the sentence once. (It used to be drawn
 * twice — a hidden full copy plus the visible typed copy — so anything that
 * read the page text saw every sentence doubled.)
 *
 * `[placeholder]` parts become dashed chips, as the product shows them.
 */
function Typed({ text, shown, caret }: { text: string; shown: number; caret: boolean }) {
  const pieces = text.split(/(\[[^\]]*\])/).filter(Boolean);
  const starts = pieces.map((_, i) => pieces.slice(0, i).join("").length);
  const shownIn = pieces.map((part, i) => Math.max(0, Math.min(part.length, shown - starts[i])));
  const caretAt = caret ? shownIn.findIndex((k, i) => k < pieces[i].length) : -1;
  return (
    <>
      {pieces.map((part, i) => {
        const k = shownIn[i];
        const here = i === caretAt;
        const mark = here ? <span aria-hidden className="xray-caret">|</span> : null;
        if (part.startsWith("[")) {
          const label = part.slice(1, -1);
          const seen = Math.max(0, Math.min(label.length, k - 1));
          return (
            <span
              key={i}
              className={cn(
                "mx-0.5 rounded-md border border-dashed px-1.5 py-0.5 transition-opacity duration-150",
                k > 0 ? "border-accent/60 bg-accent-soft text-accent" : "border-transparent opacity-0",
              )}
            >
              {label.slice(0, seen)}
              {mark}
              <span className="opacity-0">{label.slice(seen)}</span>
            </span>
          );
        }
        return (
          <React.Fragment key={i}>
            {part.slice(0, k)}
            {mark}
            <span className="opacity-0">{part.slice(k)}</span>
          </React.Fragment>
        );
      })}
    </>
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
          <p className="mt-2 text-body font-medium leading-relaxed text-ink-strong sm:text-lead">
            <Typed text={fix.after} shown={typed} caret={step >= 2 && typed < fix.after.length} />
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

/* ===================================================== Interview practice === */

const STATUS_LABEL = ["Ready", "Asking", "Listening", "Scoring", "Scored"] as const;
const ANSWER_CPS = 150;

/** Counts up to `value` once `on`, unless it should not move at all. */
function useCountUp(value: number, on: boolean, animate: boolean) {
  const [count, setCount] = React.useState(0);
  React.useEffect(() => {
    if (!on || !animate) return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 900);
      setCount(Math.round(value * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      setCount(0);
    };
  }, [on, animate, value]);
  return animate ? count : value;
}

/**
 * A mock interview, played once. The coach asks the sample job's first
 * question, word by word; a sample answer comes in as a live transcript; the
 * coach scores it on its five dimensions, says what worked and what to fix,
 * and asks its follow-up. Every number and sentence the coach says is the
 * simulator's own output for that answer (src/lib/demo/landing.ts).
 */
export function MockInterview({ demo }: { demo: LandingDemo }) {
  const p = demo.practice;
  const words = React.useMemo(() => p.question.split(" "), [p.question]);
  // 0 ready · 1 asking · 2 listening · 3 scoring · 4 scored
  const { ref, step, animating } = usePlayback(
    4,
    (s) => (s === 1 ? words.length * 55 + 600 : s === 2 ? typingMs(p.answer, ANSWER_CPS) + 400 : 650),
    500,
  );
  const typed = useTypewriter(p.answer, phaseOf(step, 2), ANSWER_CPS);
  const scored = step >= 4;
  const overall = useCountUp(p.overall, scored, animating);
  const talking = step === 1 || step === 2;
  const weakest = p.scores.reduce<(typeof p.scores)[number] | null>((low, s) => (!low || s.value < low.value ? s : low), null);

  if (!p.question) return null;

  return (
    <section className="relative py-14 sm:py-24">
      <div className="container">
        <SectionHead
          eyebrow="Interview practice"
          title={
            <>
              Rehearse it out loud. <span className="text-ink-subtle">See what is missing.</span>
            </>
          }
          sub="The coach asks what this job is likely to ask, listens, and scores your answer on five things you can change. Here it scores a sample answer built from the sample CV."
        />

        <div
          ref={ref}
          className="glass glass-deep mx-auto mt-8 grid max-w-5xl grid-cols-[minmax(0,1fr)] overflow-hidden rounded-[1.75rem] sm:mt-12 lg:grid-cols-2"
        >
          {/* The coach. */}
          <div className="flex flex-col items-center px-5 py-7 text-center sm:px-10 sm:py-10 lg:border-r lg:border-line">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-pill bg-surface px-2.5 py-1 text-[0.6875rem] font-semibold text-ink-muted ring-1 ring-ink/[0.06]">
                <span
                  aria-hidden
                  className={cn(
                    "size-1.5 rounded-full",
                    scored ? "bg-[hsl(152_62%_42%)]" : talking || step === 3 ? "xray-blink bg-accent-fill" : "bg-ink/20",
                  )}
                />
                {STATUS_LABEL[step]}
              </span>
              <span className="rounded-md bg-accent-soft px-1.5 py-0.5 text-[0.625rem] font-bold tracking-wide text-accent">PRO</span>
            </div>

            <div aria-hidden className={cn("relative mt-5 grid size-28 place-items-center sm:mt-6 sm:size-40", talking && "is-talking")}>
              <span className="voice-ring absolute inset-0 rounded-full border border-[hsl(219_70%_60%/0.28)]" />
              <span className="voice-ring absolute inset-0 rounded-full border border-[hsl(219_70%_60%/0.28)] [animation-delay:0.5s]" />
              <span className="coach-ring absolute inset-[6%]" />
              <span className="coach-orb size-[66%] rounded-full" />
            </div>

            <p className="mt-6 max-w-sm text-balance text-[1.1875rem] font-semibold leading-snug tracking-[-0.015em] text-ink-strong sm:text-[1.375rem]">
              {/* One copy of the question: each word fades in where it already sits. */}
              <span>
                {words.map((word, i) => (
                  <span
                    key={i}
                    className="inline-block transition-[opacity,transform] duration-300 ease-out"
                    style={{
                      opacity: step >= 1 ? 1 : 0,
                      transform: step >= 1 ? "translateY(0)" : "translateY(4px)",
                      transitionDelay: step === 1 ? `${i * 55}ms` : "0ms",
                    }}
                  >
                    {word}&nbsp;
                  </span>
                ))}
              </span>
            </p>

            {p.followUp ? (
              <div
                className="mt-6 w-full max-w-sm rounded-2xl bg-surface px-4 py-3 text-left ring-1 ring-ink/[0.06] transition-[opacity,transform] duration-500 ease-out"
                style={{
                  opacity: scored ? 1 : 0,
                  transform: scored ? "translateY(0)" : "translateY(6px)",
                  transitionDelay: scored && animating ? "1100ms" : "0ms",
                }}
              >
                <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-accent">Then it follows up</p>
                <p className="mt-1 text-caption leading-relaxed text-ink-strong">{p.followUp}</p>
              </div>
            ) : null}
          </div>

          {/* The answer, and how the coach scored it. */}
          <div className="flex flex-col border-t border-line bg-surface/45 px-5 py-7 sm:px-10 sm:py-10 lg:border-t-0">
            <p className="flex items-center gap-2 text-caption font-semibold text-ink-strong">
              <Mic className="size-4 text-accent" aria-hidden />
              Your answer
              <span className="rounded-md bg-ink/[0.05] px-1.5 py-0.5 text-[0.6875rem] font-medium text-ink-muted">Sample</span>
            </p>
            <p className="relative mt-3 text-caption leading-relaxed text-ink">
              <Typed text={p.answer} shown={step >= 2 ? typed : 0} caret={step >= 2 && typed < p.answer.length} />
              {step < 2 ? (
                <span aria-hidden className="absolute inset-x-0 top-0 text-ink-subtle">
                  Your answer appears here as you speak.
                </span>
              ) : null}
            </p>

            <div
              className="mt-6 border-t border-line pt-6 transition-opacity duration-300"
              style={{ opacity: scored ? 1 : step === 3 ? 0.55 : 0.25 }}
            >
              <div className="flex items-baseline gap-2">
                <span className="text-[2.75rem] font-semibold leading-none tracking-[-0.04em] text-ink-strong">
                  {scored ? overall : "–"}
                </span>
                <span className="text-caption text-ink-subtle">/ 100 for this answer</span>
              </div>

              <dl className="mt-5 grid gap-2.5">
                {p.scores.map((s, i) => {
                  const weak = s === weakest;
                  return (
                    <div key={s.key} className="grid grid-cols-[8.5rem_minmax(0,1fr)_2rem] items-center gap-3">
                      <dt className={cn("truncate text-[0.75rem]", weak && scored ? "font-semibold text-[hsl(30_80%_32%)]" : "text-ink-muted")}>
                        {s.label}
                      </dt>
                      <dd className="h-1.5 overflow-hidden rounded-full bg-ink/[0.06]">
                        <span
                          className={cn(
                            "block h-full origin-left rounded-full transition-transform duration-700 ease-out",
                            weak ? "bg-[hsl(38_95%_52%)]" : "bg-accent-fill",
                          )}
                          style={{
                            transform: `scaleX(${scored ? s.value / 100 : 0})`,
                            transitionDelay: scored && animating ? `${200 + i * 90}ms` : "0ms",
                          }}
                        />
                      </dd>
                      <dd className="text-right text-[0.75rem] font-semibold tabular-nums text-ink-strong">{scored ? s.value : ""}</dd>
                    </div>
                  );
                })}
              </dl>

              <ul className="mt-6 grid gap-3 text-caption leading-relaxed">
                {p.strength ? (
                  <li className="flex gap-2.5">
                    <span aria-hidden className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-[hsl(152_60%_92%)] text-[hsl(156_70%_26%)]">
                      <Check className="size-3" strokeWidth={3} />
                    </span>
                    <span className="text-ink">{p.strength}</span>
                  </li>
                ) : null}
                {p.improvement ? (
                  <li className="flex gap-2.5">
                    <span aria-hidden className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-[hsl(38_100%_92%)] text-[hsl(30_80%_30%)]">
                      <ArrowRight className="size-3" strokeWidth={3} />
                    </span>
                    <span className="text-ink">{p.improvement}</span>
                  </li>
                ) : null}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
