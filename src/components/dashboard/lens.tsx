"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { CompanyMark } from "@/components/ui/company-logo";
import type { CompanyLogo } from "@/lib/company-logo";
import { cn } from "@/lib/utils";

/**
 * The lens: every job you have checked, on one dial, at its match.
 *
 * It replaces a drawing of a CV on a blob of colour with a picture of the
 * account. The arc runs to the best match and the ticks light up behind it
 * as it draws; each check sits on the track as its company's mark, at its
 * own score, and opens that analysis. Nothing on it is invented: with no
 * checks the dial is empty and says so.
 *
 * The drawing is CSS — the arc, the ticks and the marks arrive on their own
 * delays without waiting for script, and with reduced motion they are simply
 * there. Script adds one thing: on a mouse, the lens tilts a few degrees
 * toward the pointer, and the marks, raised off the dial, move against it.
 */

export interface LensJob {
  id: string;
  company: string;
  logo: CompanyLogo | null;
  title: string;
  score: number;
}

/* The dial, in its own 440-unit square. */
const BOX = 440;
const C = BOX / 2;
const R = 168;
const START = 135;
const SWEEP = 270;
/* The arc draws in this long; ticks and marks are timed against it. */
const DRAW_MS = 1500;
const DRAW_DELAY_MS = 250;

const angleFor = (score: number) => START + (SWEEP * Math.max(0, Math.min(100, score))) / 100;
/* Rounded to hundredths: Node and the browser disagree on the last digits
   of a cosine, and an attribute that differs by 2e-14 is a hydration error. */
const round = (v: number) => Math.round(v * 100) / 100;
const point = (deg: number, r: number) => {
  const rad = (deg * Math.PI) / 180;
  return [round(C + r * Math.cos(rad)), round(C + r * Math.sin(rad))] as const;
};
const pct = (v: number) => `${((v / BOX) * 100).toFixed(3)}%`;

const [sx, sy] = point(START, R);
const [ex, ey] = point(START + SWEEP, R);
const ARC = `M${sx.toFixed(2)},${sy.toFixed(2)} A${R},${R} 0 1 1 ${ex.toFixed(2)},${ey.toFixed(2)}`;

/* 41 ticks, one every 2.5 points; the long ones at 0, 25, 50, 75, 100. */
const TICKS = Array.from({ length: 41 }, (_, i) => {
  const value = i * 2.5;
  const major = i % 10 === 0;
  const deg = angleFor(value);
  const [x1, y1] = point(deg, major ? 182 : 186);
  const [x2, y2] = point(deg, major ? 200 : 195);
  return { value, major, x1, y1, x2, y2 };
});

/** When the drawing arc reaches `score`, in ms from the start of the page. */
function reachMs(score: number, best: number) {
  if (best <= 0) return DRAW_DELAY_MS;
  /* The arc eases out, so it covers most of its length early; timing the
     lights against a matching curve keeps them in step with its head. */
  const t = Math.min(1, score / best);
  const eased = 1 - Math.cbrt(1 - t);
  return DRAW_DELAY_MS + Math.round(eased * DRAW_MS * 0.82);
}

/**
 * Where each check sits. Two checks close together would cover each other,
 * so the later of a close pair steps inside the track.
 */
function place(jobs: LensJob[], best: LensJob | null, bestScore: number) {
  const sorted = [...jobs].sort((a, b) => a.score - b.score);
  const out: { job: LensJob; x: number; y: number; isBest: boolean; at: number }[] = [];
  let lastDeg = -Infinity;
  let inner = false;
  for (const job of sorted) {
    const deg = angleFor(job.score);
    inner = deg - lastDeg < 15 ? !inner : false;
    lastDeg = deg;
    const [x, y] = point(deg, inner ? R - 44 : R);
    out.push({ job, x, y, isBest: job.id === best?.id, at: reachMs(job.score, bestScore) });
  }
  return out;
}

export function Lens({ jobs }: { jobs: LensJob[] }) {
  const wrap = React.useRef<HTMLDivElement>(null);
  const tilt = React.useRef<HTMLDivElement>(null);

  /* Tilt toward the pointer, eased each frame so it trails the hand. */
  React.useEffect(() => {
    const el = tilt.current;
    const area = wrap.current?.closest("section");
    if (!el || !area) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let tx = 0;
    let ty = 0;
    let x = 0;
    let y = 0;
    let frame = 0;
    const step = () => {
      x += (tx - x) * 0.08;
      y += (ty - y) * 0.08;
      el.style.transform = `rotateX(${(-y * 9).toFixed(3)}deg) rotateY(${(x * 12).toFixed(3)}deg)`;
      frame = Math.abs(tx - x) + Math.abs(ty - y) > 0.0005 ? requestAnimationFrame(step) : 0;
    };
    const kick = () => {
      if (!frame) frame = requestAnimationFrame(step);
    };
    const onMove = (event: PointerEvent) => {
      const box = area.getBoundingClientRect();
      tx = (event.clientX - box.left) / box.width - 0.5;
      ty = (event.clientY - box.top) / box.height - 0.5;
      kick();
    };
    const onLeave = () => {
      tx = 0;
      ty = 0;
      kick();
    };
    area.addEventListener("pointermove", onMove);
    area.addEventListener("pointerleave", onLeave);
    return () => {
      area.removeEventListener("pointermove", onMove);
      area.removeEventListener("pointerleave", onLeave);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  const best = jobs.reduce<LensJob | null>((top, job) => (!top || job.score > top.score ? job : top), null);
  const bestScore = best?.score ?? 0;

  const placed = place(jobs, best, bestScore);

  /* The two ends, labelled just past the long ticks. */
  const [zx, zy] = point(START, R + 52);
  const [hx, hy] = point(START + SWEEP, R + 52);

  return (
    <div
      ref={wrap}
      className="lens relative mx-auto aspect-square w-full max-w-[440px]"
      style={{ containerType: "inline-size" }}
    >
      <span aria-hidden className="lens-glow" />
      <div ref={tilt} className="lens-tilt absolute inset-0">
        <svg
          viewBox={`0 0 ${BOX} ${BOX}`}
          className="absolute inset-0 size-full overflow-visible"
          aria-hidden
        >
          <defs>
            <linearGradient id="lens-arc" gradientUnits="userSpaceOnUse" x1="40" y1="300" x2="400" y2="300">
              <stop offset="0" stopColor="hsl(228 92% 60%)" />
              <stop offset="0.55" stopColor="hsl(246 82% 60%)" />
              <stop offset="1" stopColor="hsl(266 84% 64%)" />
            </linearGradient>
            <filter id="lens-bloom" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="7" />
            </filter>
          </defs>

          <path d={ARC} className="lens-track" />
          {TICKS.map((t) => (
            <line
              key={t.value}
              x1={t.x1}
              y1={t.y1}
              x2={t.x2}
              y2={t.y2}
              className={cn("lens-tick", t.major && "is-major", t.value <= bestScore && bestScore > 0 && "is-lit")}
              style={{ "--d": `${reachMs(t.value, bestScore)}ms` } as React.CSSProperties}
            />
          ))}
          {bestScore > 0 ? (
            <>
              <path
                d={ARC}
                pathLength={100}
                className="lens-arc lens-arc-bloom"
                filter="url(#lens-bloom)"
                style={{ "--to": 100 - bestScore } as React.CSSProperties}
              />
              <path
                d={ARC}
                pathLength={100}
                className="lens-arc"
                style={{ "--to": 100 - bestScore } as React.CSSProperties}
              />
            </>
          ) : null}
        </svg>

        {/* A glint that runs round the track. */}
        <span aria-hidden className="lens-glint-mask">
          <span className="lens-glint" />
        </span>

        {/* The glass at the centre. */}
        <div className="lens-disc">
          <div className="px-[6cqw] text-center">
            <p className="text-[2.6cqw] font-semibold uppercase tracking-[0.16em] text-ink-subtle">
              Best match
            </p>
            {best ? (
              <>
                <p className="mt-[1cqw] text-[14cqw] font-semibold leading-none tracking-[-0.05em] text-ink-strong">
                  <AnimatedNumber value={best.score} delay={DRAW_DELAY_MS / 1000} duration={DRAW_MS / 1000} />
                  <span className="text-[7cqw] tracking-[-0.02em] text-ink-muted">%</span>
                </p>
                <p className="mt-[2cqw] truncate text-[3cqw] font-medium text-ink-muted">{best.company}</p>
              </>
            ) : (
              <>
                <p className="mt-[1cqw] text-[14cqw] font-semibold leading-none tracking-[-0.05em] text-ink-subtle">
                  —
                </p>
                <p className="mt-[2cqw] text-[3cqw] font-medium text-ink-muted">No jobs checked yet</p>
              </>
            )}
          </div>
        </div>

        {/* Each check, on the track at its own score. */}
        {placed.map(({ job, x, y, isBest, at }) => (
          <Link
            key={job.id}
            href={`/analysis/${job.id}`}
            aria-label={`${job.company}, ${job.title}: ${job.score}% match`}
            className={cn("lens-mark focus-ring group", isBest && "is-best")}
            style={{ left: pct(x), top: pct(y), "--d": `${at}ms` } as React.CSSProperties}
          >
            <CompanyMark name={job.company} logo={job.logo} size={isBest ? 44 : 36} className="ring-0" />
            <span className="lens-mark-score">{job.score}%</span>
          </Link>
        ))}

        <span aria-hidden className="lens-end" style={{ left: pct(zx), top: pct(zy) }}>
          0
        </span>
        <span aria-hidden className="lens-end" style={{ left: pct(hx), top: pct(hy) }}>
          100
        </span>
      </div>
    </div>
  );
}
