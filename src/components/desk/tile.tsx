"use client";

import * as React from "react";
import Link from "next/link";
import { ScoreRing } from "@/components/ui/score-ring";
import type { MatchStrength } from "@/lib/types";
import { BAR, TINT, tintFor } from "@/components/desk/tints";
import { cn } from "@/lib/utils";

/**
 * The pieces every signed-in screen is built from.
 *
 * The hub introduced them; the jobs tracker, the practice room, the compare
 * screen and the breakdown use the same ones, so tapping a tile on the hub
 * opens a screen made of the same material rather than a different app.
 *
 * ## One type scale
 *
 * Five text steps, each with one job: `text-h1` for the one large line a
 * screen opens with, `text-h3` for a row's title, `text-lead` for a tile's
 * title, `text-body` for a sentence, `text-caption` for anything smaller. A
 * score only ever appears as a `ScoreRing`. Nothing here sets a size outside
 * those, which is what "no text at random sizes" means in practice.
 */

/* -------------------------------------------------------------- Tile --- */

/**
 * A tile that answers the hand — a mouse or a finger.
 *
 * With a mouse it leans toward the pointer, carries a light that follows
 * it, and lifts. With a finger it does what a finger can feel: the light
 * blooms from the exact point you touched, and the tile sinks under the
 * press. Either way the marks inside it redraw when it is pointed at or
 * first scrolls into view.
 *
 * The bars are drawn with the Web Animations API so that their resting
 * state is the finished one. A CSS entrance holds its first frame in a
 * hidden tab, and a job card frozen with no marks is showing something
 * false.
 */
export function useDrawBars() {
  const ref = React.useRef<HTMLElement | null>(null);

  const draw = React.useCallback(() => {
    const el = ref.current;
    if (!el || document.visibilityState !== "visible") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.querySelectorAll<HTMLElement>("[data-bar]").forEach((bar, i) => {
      bar.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], {
        duration: 460,
        delay: i * 38,
        easing: "cubic-bezier(0.23, 1, 0.32, 1)",
        fill: "backwards",
      });
    });
  }, []);

  React.useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          draw();
          io.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [draw]);

  return { ref, draw };
}

function pointerHandlers(draw: () => void) {
  const place = (el: HTMLElement, event: React.PointerEvent) => {
    const box = el.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const y = (event.clientY - box.top) / box.height;
    el.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
    el.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
    return { x, y };
  };

  return {
    onPointerMove: (event: React.PointerEvent<HTMLElement>) => {
      if (event.pointerType !== "mouse") return;
      const el = event.currentTarget;
      const { x, y } = place(el, event);
      el.style.setProperty("--ry", `${((x - 0.5) * 7).toFixed(2)}deg`);
      el.style.setProperty("--rx", `${((0.5 - y) * 7).toFixed(2)}deg`);
      el.setAttribute("data-tracking", "");
    },
    onPointerLeave: (event: React.PointerEvent<HTMLElement>) => {
      const el = event.currentTarget;
      el.removeAttribute("data-tracking");
      el.removeAttribute("data-pressed");
      el.style.setProperty("--rx", "0deg");
      el.style.setProperty("--ry", "0deg");
    },
    onPointerEnter: (event: React.PointerEvent<HTMLElement>) => {
      if (event.pointerType === "mouse") draw();
    },
    /* A finger: the light blooms from where it landed. */
    onPointerDown: (event: React.PointerEvent<HTMLElement>) => {
      place(event.currentTarget, event);
      event.currentTarget.setAttribute("data-pressed", "");
    },
    onPointerUp: (event: React.PointerEvent<HTMLElement>) => {
      event.currentTarget.removeAttribute("data-pressed");
    },
    onPointerCancel: (event: React.PointerEvent<HTMLElement>) => {
      event.currentTarget.removeAttribute("data-pressed");
    },
  };
}

export function Tile({
  href,
  className,
  children,
  label,
}: {
  href: string;
  className?: string;
  children: React.ReactNode;
  label?: string;
}) {
  const { ref, draw } = useDrawBars();
  return (
    <Link
      ref={ref as React.Ref<HTMLAnchorElement>}
      href={href}
      aria-label={label}
      {...pointerHandlers(draw)}
      className={cn("hub-tile focus-ring block min-w-0 rounded-3xl", className)}
    >
      {children}
    </Link>
  );
}

/** The same tile, as a button — for choices on a screen rather than places to go. */
export function TileButton({
  className,
  children,
  pressed,
  onClick,
}: {
  className?: string;
  children: React.ReactNode;
  pressed?: boolean;
  onClick: () => void;
}) {
  const { ref, draw } = useDrawBars();
  return (
    <button
      ref={ref as React.Ref<HTMLButtonElement>}
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      {...pointerHandlers(draw)}
      className={cn("hub-tile focus-ring block min-w-0 rounded-3xl text-left", className)}
    >
      {children}
    </button>
  );
}

/* ------------------------------------------------------------ Marks --- */

/**
 * A job, drawn as the marks it leaves on your CV: one bar per thing it asks
 * for, in the colour of its verdict. The marked-up CV at thumbnail size.
 */
export function Marks({ states, seed }: { states: MatchStrength[]; seed: string }) {
  const base = [...seed].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return (
    <div aria-hidden className="flex h-full flex-col justify-center gap-[7px]">
      {states.slice(0, 9).map((state, i) => (
        <span
          key={i}
          data-bar
          className={cn("block h-[9px] origin-left rounded-full", BAR[state])}
          style={{ width: `${52 + ((base + i * 37) % 44)}%` }}
        />
      ))}
    </div>
  );
}

/** A page with nothing marked on it yet. */
export function BlankMarks() {
  return (
    <div aria-hidden className="flex h-full flex-col justify-center gap-[7px]">
      {[72, 88, 60, 80, 54, 76, 64].map((w, i) => (
        <span
          key={i}
          data-bar
          className="block h-[9px] origin-left rounded-full bg-sunken"
          style={{ width: `${w}%` }}
        />
      ))}
    </div>
  );
}

/* --------------------------------------------------------------- Job --- */

export interface JobCardData {
  id: string;
  href: string;
  name: string;
  role: string;
  stage: string;
  score: number | null;
  /** One entry per thing the job asks for. Empty when it is not checked. */
  states: MatchStrength[];
}

export function JobTile({ job, className }: { job: JobCardData; className?: string }) {
  const tint = TINT[tintFor(job.name)];
  return (
    <Tile href={job.href} className={cn("p-4 shadow-card", tint.tile, className)}>
      <div className={cn("relative z-[2] flex h-full flex-col", tint.ink)}>
        <div className="flex items-center justify-between gap-2">
          <span className="hub-icon grid size-9 place-items-center rounded-full bg-surface text-body font-semibold">
            {job.name.charAt(0).toUpperCase()}
          </span>
          <span className="rounded-pill bg-surface/75 px-2.5 py-1 text-caption font-medium">
            {job.stage}
          </span>
        </div>

        <div className="mt-4 h-[132px] rounded-2xl bg-surface px-4 py-3">
          {job.states.length ? (
            <Marks states={job.states} seed={job.id} />
          ) : job.score !== null ? (
            <BlankMarks />
          ) : (
            <div className="grid h-full place-items-center rounded-xl border border-dashed border-line-strong">
              <p className="text-caption font-medium text-ink-muted">Not checked yet</p>
            </div>
          )}
        </div>

        <div className="mt-4 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-lead font-semibold">{job.name}</h3>
            <p className="truncate text-caption">{job.role}</p>
          </div>
          {job.score !== null ? (
            <span className="shrink-0 rounded-full bg-surface p-1">
              <ScoreRing score={job.score} size={44} />
            </span>
          ) : null}
        </div>
      </div>
    </Tile>
  );
}
