"use client";

import * as React from "react";
import { motion, type MotionValue, useMotionTemplate, useTransform } from "motion/react";
import { useSceneProgress } from "@/components/motion/scene";

/**
 * Three sentences, one at a time, then the claim they add up to.
 *
 * This replaces a heading-and-diagram section ("There's no such thing as a
 * strong CV") with the argument for it, told in the reader's own situation.
 * The middle line was "Your CV says “led”. The listing asks for p99." — a
 * joke for backend engineers and a puzzle for everyone else; a nurse or a
 * teacher reading it had no idea what p99 was. It now says the same thing
 * in words every applicant has written and every listing has asked for.
 * Each line holds the stage alone for a stretch of scroll, so it is read
 * rather than skimmed, and the reader's own hand is the pacing — a line they
 * recognise can be held; one they don't can be scrolled past.
 *
 * The last line does not leave. It is the section's headline, and it is still
 * on stage when the pin releases, so the next scene arrives beneath a claim
 * instead of beneath an empty screen.
 */

const LINES = [
  "You applied. Nothing came back.",
  "Your CV says “responsible for”. The listing asks for proof.",
  "The experience is there. The page doesn’t show it.",
];

/* Where the sequence lives inside the scene. The ends are holds. */
const START = 0.06;
const END = 0.74;
const FINALE = 0.8;

export function SceneTruths() {
  const progress = useSceneProgress();
  const width = (END - START) / LINES.length;

  return (
    <div className="container flex flex-1 flex-col items-center justify-center py-20 text-center">
      <div className="relative mx-auto w-full max-w-4xl">
        {/*
          Every line is absolutely positioned on the same spot, so the stage
          never changes height as they trade places. The finale is in flow to
          give the block its size.
        */}
        {LINES.map((line, i) => (
          <Line
            key={line}
            progress={progress}
            from={START + i * width}
            to={START + (i + 1) * width}
          >
            {line}
          </Line>
        ))}

        <Finale progress={progress}>
          <span className="block text-ink-strong">There&rsquo;s no such thing as a strong CV.</span>
          <span className="block text-ink-subtle">Only a strong CV for this listing.</span>
        </Finale>
      </div>
    </div>
  );
}

/** A line that rises in at the start of its window and leaves at the end. */
function Line({
  progress,
  from,
  to,
  children,
}: {
  progress: MotionValue<number>;
  from: number;
  to: number;
  children: React.ReactNode;
}) {
  const ramp = Math.min(0.045, (to - from) / 4);
  const opacity = useTransform(progress, [from, from + ramp, to - ramp, to], [0, 1, 1, 0], { clamp: true });
  const y = useTransform(progress, [from, from + ramp, to - ramp, to], [18, 0, 0, -18], { clamp: true });
  /* The -50% is the vertical centring; an inline transform replaces any
     Tailwind translate class, so it has to live in the same string. */
  const transform = useMotionTemplate`translate3d(0, calc(-50% + ${y}px), 0)`;

  return (
    <motion.p
      aria-hidden
      className="display-lg absolute inset-x-0 top-1/2 text-balance text-section text-ink-strong"
      style={{ opacity, transform }}
    >
      {children}
    </motion.p>
  );
}

/** The claim. Arrives once and stays. */
function Finale({ progress, children }: { progress: MotionValue<number>; children: React.ReactNode }) {
  const opacity = useTransform(progress, [FINALE, FINALE + 0.06], [0, 1], { clamp: true });
  const y = useTransform(progress, [FINALE, FINALE + 0.06], [18, 0], { clamp: true });
  const transform = useMotionTemplate`translateY(${y}px)`;

  return (
    <motion.h2
      className="display-xl text-balance text-hero"
      style={{ opacity, transform }}
    >
      {children}
    </motion.h2>
  );
}
