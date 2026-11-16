"use client";

import * as React from "react";
import Link from "next/link";
import { motion, useInView } from "motion/react";
import { ArrowRight, Mic, RotateCcw, ScanSearch } from "lucide-react";
import { useReducedMotion } from "@/components/motion/use-reduced-motion";
import { useIsClient } from "@/components/motion/use-is-client";
import { CompanyMark } from "@/components/ui/company-logo";
import type { BoardCard, BoardColumn, DemoStatus, LandingDemo } from "@/lib/demo/landing";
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

const COLUMNS: { key: BoardColumn; label: string }[] = [
  { key: "preparing", label: "Preparing" },
  { key: "applied", label: "Applied" },
  { key: "interview", label: "Interview" },
];

/**
 * The board and the coach as one scene. The X-Ray's job lifts out of
 * Applied, travels to Interview and sets down; the coach beside the board
 * then wakes (the orb takes its colour) and that job's first interview
 * question types in. Tracking and practice, shown as the one flow they are.
 */
export function AfterXRay({ demo }: { demo: LandingDemo }) {
  const mover = demo.board.find((card) => card.score !== null) ?? null;
  // 0 waiting · 1 the card lifts · 2 it travels · 3 set down, the coach wakes and types · 4 done
  const { ref, step } = usePlayback(4, (s) => (s === 1 ? 420 : s === 2 ? 720 : typingMs(demo.question) + 400), 700);
  const lifted = step === 1 || step === 2;
  const awake = step >= 3;
  const typed = useTypewriter(demo.question, phaseOf(step, 3));
  const columnOf = (card: BoardCard): BoardColumn =>
    card === mover ? (step >= 2 ? "interview" : "applied") : card.column;

  return (
    <section className="relative py-14 sm:py-24">
      <div className="container">
        <SectionHead
          eyebrow="After the X-Ray"
          title={
            <>
              Track every job. <span className="text-ink-subtle">Practise for the interview.</span>
            </>
          }
          sub="One board for your whole search. When a job reaches interview, practise the questions it is likely to ask."
        />

        <div
          ref={ref}
          className="glass glass-deep mx-auto mt-8 grid max-w-5xl grid-cols-[minmax(0,1fr)] gap-4 rounded-[1.75rem] p-3 sm:mt-12 sm:p-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]"
        >
          {/* The board. */}
          <div className="rounded-2xl p-1 sm:p-2">
            <p className="px-1 pb-3 text-caption font-semibold text-ink-strong">Your applications</p>
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {COLUMNS.map((column) => {
                const cards = demo.board
                  .filter((card) => columnOf(card) === column.key)
                  // The card that has just arrived goes to the top.
                  .sort((x, y) => Number(y === mover) - Number(x === mover));
                const landing = column.key === "interview" && step === 2;
                return (
                  <div
                    key={column.key}
                    className={cn(
                      "min-w-0 rounded-2xl p-1.5 transition-[background-color,box-shadow] duration-300 sm:p-2",
                      landing ? "bg-accent-soft shadow-[inset_0_0_0_1.5px_hsl(var(--accent)/0.35)]" : "bg-ink/[0.035]",
                    )}
                  >
                    <p className="flex items-center justify-between px-1 pb-2 text-[0.6875rem] font-semibold text-ink-muted">
                      {column.label}
                      <span className="rounded-full bg-surface px-1.5 tabular-nums text-ink-subtle">{cards.length}</span>
                    </p>
                    <div className="flex min-h-[10.5rem] flex-col gap-1.5 sm:min-h-[12rem] sm:gap-2">
                      {cards.map((card) => (
                        <motion.div
                          key={card.company}
                          layoutId={`board-${card.company}`}
                          transition={{ layout: step === 0 ? { duration: 0 } : { type: "spring", duration: 0.7, bounce: 0.12 } }}
                          className={cn("relative", card === mover && "z-10")}
                        >
                          <motion.div
                            initial={false}
                            animate={{
                              transform: card === mover && lifted ? "scale(1.05) rotate(-2.5deg)" : "scale(1) rotate(0deg)",
                            }}
                            transition={{ type: "spring", duration: 0.35, bounce: 0.2 }}
                          >
                            <BoardCardView card={card} lifted={card === mover && lifted} />
                          </motion.div>
                        </motion.div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* The coach, asleep until a job reaches interview. */}
          <div className="flex flex-col items-center rounded-2xl bg-surface/80 px-5 py-6 text-center ring-1 ring-ink/[0.05] sm:px-6">
            <div
              aria-hidden
              className={cn(
                "relative grid size-28 place-items-center transition-[filter,opacity] duration-700",
                awake ? "opacity-100 grayscale-0" : "opacity-60 grayscale",
              )}
            >
              <span className="coach-ring absolute inset-0" />
              <span className="coach-ring absolute inset-[9%]" />
              <span className="coach-orb size-[64%] rounded-full" />
            </div>
            <p className="mt-4 flex items-center justify-center gap-1.5 text-caption font-semibold text-ink-strong">
              {awake && mover ? (
                <>
                  <CompanyMark name={mover.company} logo={mover.logo} size={18} />
                  {mover.company} interview
                </>
              ) : (
                "Interview coach"
              )}
            </p>
            <p className="mt-3 min-h-[5.25em] w-full rounded-2xl bg-canvas/70 px-4 py-3 text-left text-caption leading-relaxed ring-1 ring-ink/[0.05]">
              {awake ? (
                <>
                  <span className="sr-only">{demo.question}</span>
                  <span aria-hidden className="text-ink-strong">
                    {demo.question.slice(0, typed)}
                    {typed < demo.question.length ? <span className="xray-caret">|</span> : null}
                  </span>
                </>
              ) : (
                <span className="text-ink-subtle">Move a job to Interview and the questions it is likely to ask appear here.</span>
              )}
            </p>
            <Link
              href="/signup"
              className={cn(
                "focus-ring mt-4 inline-flex h-10 items-center gap-2 rounded-pill px-4 text-caption font-semibold transition-colors duration-300",
                awake ? "bg-accent-fill text-on-accent hover:bg-accent-hover" : "bg-ink/[0.06] text-ink-muted",
              )}
            >
              <Mic className="size-4" aria-hidden />
              Practise out loud
              <span className={cn("rounded px-1 text-[0.625rem] font-bold", awake ? "bg-white/20" : "bg-ink/[0.06]")}>PRO</span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function BoardCardView({ card, lifted }: { card: BoardCard; lifted: boolean }) {
  return (
    <div
      className={cn(
        "rounded-xl bg-surface p-2 ring-1 transition-shadow duration-300 sm:p-2.5",
        lifted
          ? "shadow-[0_14px_28px_-12px_hsl(222_45%_20%/0.35)] ring-accent/35"
          : "shadow-[0_1px_2px_hsl(222_30%_20%/0.06)] ring-ink/[0.06]",
      )}
    >
      {/* Narrow columns stack the mark over the name, so the name is never cut. */}
      <div className="flex min-w-0 flex-col items-start gap-1 sm:flex-row sm:items-center sm:gap-2">
        <CompanyMark name={card.company} logo={card.logo} size={22} />
        <p className="min-w-0 max-w-full truncate text-[0.75rem] font-semibold text-ink-strong">{card.company}</p>
      </div>
      <p className="mt-1.5 line-clamp-2 text-[0.6875rem] leading-snug text-ink-muted">{card.role}</p>
      {card.score !== null ? (
        <p className="mt-2 inline-flex items-center gap-1 rounded-md bg-[hsl(152_60%_93%)] px-1.5 py-0.5 text-[0.6875rem] font-semibold text-[hsl(156_70%_24%)]">
          <ScanSearch className="size-3" aria-hidden />
          {card.score}%
        </p>
      ) : null}
    </div>
  );
}
