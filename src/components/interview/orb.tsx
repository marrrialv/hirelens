"use client";

import * as React from "react";
import { useReducedMotion } from "@/components/motion/use-reduced-motion";
import { cn } from "@/lib/utils";

/**
 * The interviewer, as an eclipse.
 *
 * A black sphere with a corona burning at its rim — the light comes from
 * *behind* the body, so the object reads as something with mass occluding a
 * source rather than as a lamp. That is the whole difference between this and
 * the glowing violet ball it replaces: a lit ball is a decoration, an eclipse is
 * a presence, and this is what a candidate looks at for an entire session.
 *
 * **It is driven by real audio.** `levelRef` is an envelope measured off the
 * live microphone stream (see `use-audio-level.ts`), sampled here every frame.
 * The corona is what answers the voice: it widens and brightens as you speak and
 * settles when you stop. A CSS keyframe loop toggled by a boolean would look
 * identical in a screenshot and be a lie in use — it would pulse the same
 * whether someone was shouting or silent.
 *
 * Structure, back to front:
 *
 *   bloom     a wide, soft field — the outermost falloff
 *   corona    the bright ring at the sphere's edge, the audio-reactive layer
 *   body      the sphere: black, matte, almost featureless
 *
 * Only `transform` and `opacity` are animated, so the whole thing stays on the
 * compositor. The frame loop writes to `style` directly rather than through
 * React state — sixty renders a second of an interview screen is not a trade
 * worth making for a value nothing else reads.
 */

export type OrbState = "idle" | "listening" | "thinking" | "speaking";

const STATE_LABEL: Record<OrbState, string> = {
  idle: "Ready",
  listening: "Listening",
  thinking: "Thinking",
  speaking: "Interviewer speaking",
};

/**
 * Per-state character.
 *
 * `gain` is how much the measured level moves the corona; `base` is the resting
 * brightness; `breath` is the period of the idle swell that keeps the object
 * alive when nothing is happening.
 */
const TUNING: Record<
  OrbState,
  { base: number; gain: number; breath: number; hue: string }
> = {
  // At rest: a slow, barely-there swell in cool white.
  idle: { base: 0.34, gain: 0.06, breath: 6200, hue: "231 70% 88%" },
  // The candidate's voice drives this one hardest.
  listening: { base: 0.42, gain: 1.0, breath: 4200, hue: "231 90% 84%" },
  // No audio to follow, so it holds a tight, steady bright.
  thinking: { base: 0.55, gain: 0, breath: 1800, hue: "250 80% 85%" },
  // The interviewer's own output.
  speaking: { base: 0.5, gain: 0.7, breath: 3200, hue: "240 85% 86%" },
};

export function Orb({
  state,
  levelRef,
  size = 260,
  className,
  children,
}: {
  state: OrbState;
  /** Live 0–1 envelope. Omitted, the orb runs on its idle breath alone. */
  levelRef?: React.RefObject<number>;
  size?: number;
  className?: string;
  /** Content set inside the sphere, as the reference places it. */
  children?: React.ReactNode;
}) {
  const reduced = useReducedMotion();
  const bloomRef = React.useRef<HTMLSpanElement>(null);
  const coronaRef = React.useRef<HTMLSpanElement>(null);
  const bodyRef = React.useRef<HTMLSpanElement>(null);
  const stateRef = React.useRef(state);
  /*
   * Kept current in an effect, not during render. Writing a ref while
   * rendering is impure under React 19's rules; the animation loop below
   * reads the previous state for at most one frame after a change, which on
   * an ambient orb is invisible.
   */
  React.useEffect(() => {
    stateRef.current = state;
  }, [state]);

  React.useEffect(() => {
    if (reduced) return;

    let frame = 0;
    const started = performance.now();
    /*
     * The envelope is smoothed again here.
     *
     * The meter's own attack is deliberately fast so a consonant does not lag;
     * on a 260px object that same speed reads as a flicker rather than a swell,
     * so this adds a second, slower release. Rising is quick, falling is slow —
     * which is how a voice actually decays.
     */
    let smoothed = 0;

    const tick = (now: number) => {
      const tuning = TUNING[stateRef.current];
      const elapsed = now - started;

      const breath = Math.sin((elapsed / tuning.breath) * Math.PI * 2) * 0.5 + 0.5;
      const measured = levelRef?.current ?? 0;
      const target = tuning.base + breath * 0.05 + measured * tuning.gain;
      smoothed += (target - smoothed) * (target > smoothed ? 0.28 : 0.08);

      if (coronaRef.current) {
        coronaRef.current.style.transform = `scale(${1 + smoothed * 0.22})`;
        coronaRef.current.style.opacity = String(Math.min(1, 0.35 + smoothed * 0.8));
      }
      if (bloomRef.current) {
        bloomRef.current.style.transform = `scale(${1 + smoothed * 0.4})`;
        bloomRef.current.style.opacity = String(Math.min(0.85, 0.18 + smoothed * 0.6));
      }
      if (bodyRef.current) {
        /*
         * The body barely moves — two per cent at full voice.
         *
         * A sphere that scaled with the audio reads as a bouncing ball. An
         * eclipse holds still and lets the light answer, which is the entire
         * reason this composition feels composed rather than reactive.
         */
        bodyRef.current.style.transform = `scale(${1 + smoothed * 0.02})`;
      }

      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [levelRef, reduced]);

  const { hue } = TUNING[state];

  return (
    <div
      className={cn("relative grid place-items-center", className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`Interview status: ${STATE_LABEL[state]}`}
    >
      {/* Bloom — the wide falloff, well outside the body. */}
      <span
        ref={bloomRef}
        aria-hidden="true"
        className="pointer-events-none absolute rounded-full blur-3xl will-change-transform"
        style={{
          inset: -size * 0.34,
          background: `radial-gradient(circle, hsl(${hue} / 0.5) 0%, hsl(${hue} / 0.16) 42%, transparent 68%)`,
          transition: "background 900ms var(--ease-out)",
        }}
      />

      {/*
        Corona — the ring, and the layer the voice moves.

        Transparent through the middle and brightest just outside the body's
        radius, so what shows is a rim of light with the sphere in front of it.
      */}
      <span
        ref={coronaRef}
        aria-hidden="true"
        className="pointer-events-none absolute rounded-full blur-xl will-change-transform"
        style={{
          inset: -size * 0.1,
          background: `radial-gradient(circle, transparent 0%, transparent 38%, hsl(${hue} / 0.95) 45%, hsl(${hue} / 0.4) 53%, transparent 70%)`,
          transition: "background 900ms var(--ease-out)",
        }}
      />

      {/* Body — a sphere in the logo's own colours, #3D5AFE into #7C4DFF
          bottom left to top right, as Maria asked (2026-11-13). It was blue
          into violet into pink, and before that matte black. */}
      <span
        ref={bodyRef}
        aria-hidden="true"
        className="absolute rounded-full will-change-transform"
        style={{
          width: size * 0.86,
          height: size * 0.86,
          background:
            "radial-gradient(circle at 32% 26%, hsl(231 100% 92% / 0.9) 0%, transparent 34%), radial-gradient(circle at 50% 50%, transparent 56%, hsl(236 80% 28% / 0.32) 100%), linear-gradient(to top right, #3D5AFE 0%, #4A57FE 50%, #7C4DFF 100%)",
          /*
           * One faint rim-light. Without it the body is a hole punched in the
           * glow rather than an object standing in front of it.
           */
          boxShadow: `inset 0 0 0 1px hsl(${hue} / 0.14), inset 0 -12px 40px hsl(236 85% 30% / 0.3), inset 0 10px 30px hsl(231 100% 92% / 0.4)`,
        }}
      />

      {/*
        The thinking ring. Present only while processing — a permanent progress
        element around a live orb reads as a stuck loader.
      */}
      {state === "thinking" && !reduced ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute rounded-full"
          style={{
            inset: size * 0.06,
            border: "1px solid transparent",
            borderTopColor: `hsl(${hue} / 0.85)`,
            borderRightColor: `hsl(${hue} / 0.3)`,
            animation: "orb-spin 1.4s linear infinite",
          }}
        />
      ) : null}

      {/* Content sits inside the sphere, as the reference places it. */}
      {children ? (
        <div className="relative z-10 px-8 text-center">{children}</div>
      ) : null}

      <span className="sr-only" aria-live="polite">
        {STATE_LABEL[state]}
      </span>
    </div>
  );
}

/** The state line under the orb. Words, because colour alone is not a state. */
export function OrbStatus({ state }: { state: OrbState }) {
  return (
    <p className="flex items-center justify-center gap-2 microlabel text-ink-muted">
      <span
        aria-hidden="true"
        className={cn(
          "size-1.5 rounded-full",
          state === "listening" && "bg-accent",
          state === "speaking" && "bg-positive-fill",
          state === "thinking" && "bg-caution-fill",
          state === "idle" && "bg-ink-subtle",
        )}
      />
      {STATE_LABEL[state]}
    </p>
  );
}
