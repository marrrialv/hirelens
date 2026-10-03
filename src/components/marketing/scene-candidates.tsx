"use client";

import * as React from "react";
import { type MotionValue, useTransform } from "motion/react";
import { LiveNumber, useSceneProgress, useSceneStep } from "@/components/motion/scene";
import { ROWS, SHARED_SKILLS, STATE, type Side } from "@/components/marketing/two-candidates";
import { cn } from "@/lib/utils";

/**
 * Two candidates diverging, driven by scroll.
 *
 * Same data as `TwoCandidates` — the identical skill lists, the three
 * requirements, the 83 against the 51 — told as a sequence instead of a
 * table. The reader first sees only the premise (the skills are the same),
 * then each requirement resolves on both sides at once and the two scores
 * pull apart by what that requirement was worth. The gap is *made* in front
 * of them, which is the argument; a finished table just asserts it.
 *
 * The per-row contributions are illustrative and sum to the two totals the
 * rest of the page uses. Neither candidate is a real person, and the stage
 * says so.
 */

const A_FINAL = 83;
const B_FINAL = 51;

/* What each requirement moves each score by. Sums to the finals. */
const STEPS = [
  { a: 31, b: 22 },
  { a: 28, b: 17 },
  { a: 24, b: 12 },
];

const RANGE: [number, number] = [0.14, 0.8];

export function SceneCandidates() {
  const progress = useSceneProgress();
  const step = useSceneStep(ROWS.length, RANGE);

  const { inputs, a, b } = React.useMemo(() => {
    const n = ROWS.length;
    const inputs = [RANGE[0], ...STEPS.map((_, i) => RANGE[0] + ((i + 1) / n) * (RANGE[1] - RANGE[0]))];
    const a = [0];
    const b = [0];
    for (const s of STEPS) {
      a.push(a[a.length - 1] + s.a);
      b.push(b[b.length - 1] + s.b);
    }
    return { inputs, a, b };
  }, []);
  const scoreA = useTransform(progress, inputs, a, { clamp: true });
  const scoreB = useTransform(progress, inputs, b, { clamp: true });
  const gap = useTransform(progress, inputs, a.map((v, i) => v - b[i]), { clamp: true });

  const done = step >= ROWS.length;

  return (
    <div className="container flex flex-1 flex-col [justify-content:safe_center] pt-24 pb-10 sm:pt-28 sm:pb-12">
      <div className="mx-auto w-full max-w-5xl">
        <h2 className="display-lg text-balance text-h1 text-ink-strong [@media(min-height:860px)]:text-section">
          Same job, same skills.{" "}
          <span className="text-ink-subtle">
            <LiveNumber value={gap} resolved={A_FINAL - B_FINAL} className="tabular" /> points apart.
          </span>
        </h2>

        <div className="mt-5 sm:mt-6">
          {/* The premise, always visible. */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <p className="text-caption text-ink-subtle">Both CVs list exactly the same skills</p>
            <div className="flex flex-wrap gap-1.5">
              {SHARED_SKILLS.map((skill) => (
                <span key={skill} className="rounded-pill bg-surface px-2.5 py-1 text-caption text-ink">
                  {skill}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-3 overflow-hidden rounded-2xl bg-line/60">
            {/* The two scores. */}
            <div className="grid grid-cols-2 gap-px">
              <Score name="Candidate A" value={scoreA} resolved={A_FINAL} band="Strong" show={done} />
              <Score
                name="Candidate B"
                value={scoreB}
                resolved={B_FINAL}
                band="Below the line"
                show={done}
              />
            </div>

            {/* The requirements, resolving on both sides at once. */}
            <ol className="mt-px grid gap-px">
              {ROWS.map((row, i) => {
                const state = i < step ? "resolved" : i === step ? "reading" : "pending";
                return (
                  <li
                    key={row.requirement}
                    data-state={state}
                    className={cn(
                      "bg-surface transition-opacity duration-[var(--dur-base)] ease-[var(--ease-out)]",
                      state === "pending" && "opacity-40",
                    )}
                  >
                    <p className="flex items-center gap-2 px-5 pt-2.5 text-caption text-ink-subtle sm:px-7">
                      {state === "reading" ? (
                        <span aria-hidden className="size-1.5 rounded-full bg-accent-fill" />
                      ) : null}
                      {row.requirement}
                    </p>
                    {/* Two columns at every width: on a phone the cells carry
                        only the verdict, so the pair still reads as a pair. */}
                    <div className="grid grid-cols-2 gap-px">
                      <Cell side={row.a} resolved={state === "resolved"} />
                      <Cell side={row.b} resolved={state === "resolved"} />
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>

          <p className="mt-3 hidden text-meta text-ink-subtle sm:block">
            None of it is keyword matching — where a skill appears is what moves the score. Worked
            example; neither candidate is a real person.
          </p>
        </div>
      </div>
    </div>
  );
}

function Score({
  name,
  value,
  resolved,
  band,
  show,
}: {
  name: string;
  value: MotionValue<number>;
  resolved: number;
  band: string;
  show: boolean;
}) {
  return (
    <div className="bg-surface px-5 py-3 sm:px-7">
      <p className="text-caption text-ink-subtle">{name}</p>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-3">
        <span className="flex items-baseline">
          <LiveNumber
            value={value}
            resolved={resolved}
            className="tabular display text-h1 leading-none text-ink-strong"
          />
          <span className="tabular ml-1 text-body text-ink-subtle">/100</span>
        </span>
        <span
          className={cn(
            "text-caption text-ink-muted transition-opacity duration-[var(--dur-base)]",
            show ? "opacity-100" : "opacity-0",
          )}
          aria-hidden={!show}
        >
          {band}
        </span>
      </p>
    </div>
  );
}

/**
 * One side of a requirement. Before it resolves, the quote is there but
 * unread — quiet ink, no verdict. On resolution the verdict line appears and
 * the quote takes full ink, which is the one visible event per row.
 */
function Cell({ side, resolved }: { side: Side; resolved: boolean }) {
  const style = STATE[side.state];
  return (
    <div className="px-4 py-2 sm:px-7 sm:pb-3 sm:pt-2">
      {/* Caption size, clamped to two lines: three rows of two cells each
          have to share a pinned stage with the scores and the heading. */}
      {side.quote ? (
        <p
          className={cn(
            /* `line-clamp` sets `display` itself, so it has to be the sm variant
               or it re-shows what `hidden` hid. */
            "hidden text-caption leading-relaxed transition-colors duration-[var(--dur-base)] sm:line-clamp-2",
            resolved ? "text-ink-strong" : "text-ink-muted",
          )}
        >
          &ldquo;{side.quote}&rdquo;
        </p>
      ) : (
        <p className="hidden text-caption leading-relaxed text-ink-muted sm:block">{side.where}</p>
      )}
      <p
        className={cn(
          "flex min-w-0 items-center gap-2 transition-[opacity,transform] duration-[var(--dur-base)] ease-[var(--ease-out)] sm:mt-1.5",
          resolved ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0",
        )}
        aria-hidden={!resolved}
      >
        <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", style.dot)} />
        <span className={cn("text-caption sm:truncate", style.text)}>{style.label}</span>
        {side.quote ? (
          <span className="hidden truncate text-caption text-ink-subtle sm:inline">· {side.where}</span>
        ) : null}
      </p>
    </div>
  );
}
