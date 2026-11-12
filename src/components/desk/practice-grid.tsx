"use client";

import * as React from "react";
import { ArrowRight, Mic } from "lucide-react";
import { ScoreRing } from "@/components/ui/score-ring";
import { Tile } from "@/components/desk/tile";
import { TINT, tintFor } from "@/components/desk/tints";
import { cn } from "@/lib/utils";

/**
 * One tile per job you can practise for.
 *
 * Where a job card on the hub is drawn as the marks it leaves on your CV,
 * a practice tile is drawn as a conversation: their question on the left,
 * your answer on the right, back and forth. The bubbles draw in when the
 * tile arrives and again when you point at it, like the bars do.
 */

export interface PracticeJob {
  id: string;
  href: string;
  name: string;
  role: string;
  questions: number;
  /** Best answer so far, out of 100. Null when never practised. */
  best: number | null;
  /** "3 days ago", when practised before. */
  last: string | null;
}

/* Their question, your answer, their question — widths vary like real speech. */
const BUBBLES: { side: "them" | "you"; width: number }[] = [
  { side: "them", width: 74 },
  { side: "you", width: 58 },
  { side: "them", width: 64 },
  { side: "you", width: 80 },
];

function Conversation() {
  return (
    <div aria-hidden className="flex h-full flex-col justify-center gap-2">
      {BUBBLES.map((bubble, i) => (
        <span
          key={i}
          data-bar
          className={cn(
            "block h-[18px] rounded-2xl",
            bubble.side === "them"
              ? "origin-left self-start rounded-bl-md bg-sunken"
              : "origin-right self-end rounded-br-md bg-accent-fill/80",
          )}
          style={{ width: `${bubble.width}%` }}
        />
      ))}
    </div>
  );
}

export function PracticeGrid({ jobs }: { jobs: PracticeJob[] }) {
  return (
    <section className="mt-8 sm:mt-10">
      <h2 className="text-h3 font-semibold text-ink-strong">Choose a job to practise for</h2>
      <ul className="stagger mt-4 grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3">
        {jobs.map((job) => {
          const tint = TINT[tintFor(job.name)];
          return (
            <li key={job.id} className="min-w-0">
              <Tile href={job.href} className={cn("h-full p-4 shadow-card", tint.tile)}>
                <div className={cn("relative z-[2] flex h-full flex-col", tint.ink)}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="hub-icon grid size-9 place-items-center rounded-full bg-surface text-body font-semibold">
                      {job.name.charAt(0).toUpperCase()}
                    </span>
                    <span className="rounded-pill bg-surface/75 px-2.5 py-1 text-caption font-medium">
                      {job.questions} {job.questions === 1 ? "question" : "questions"}
                    </span>
                  </div>

                  <div className="mt-4 h-[132px] rounded-2xl bg-surface px-4 py-3">
                    <Conversation />
                  </div>

                  <div className="mt-4 flex items-end justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate text-lead font-semibold">{job.name}</h3>
                      <p className="truncate text-caption">
                        {job.last ? `Last practised ${job.last}` : job.role}
                      </p>
                    </div>
                    {job.best !== null ? (
                      <span className="shrink-0 rounded-full bg-surface p-1">
                        <ScoreRing
                          score={job.best}
                          size={44}
                          label={`Best answer so far: ${job.best} out of 100`}
                        />
                      </span>
                    ) : (
                      <span className="hub-icon grid size-[52px] shrink-0 place-items-center rounded-full bg-surface">
                        <Mic className="size-5" aria-hidden />
                      </span>
                    )}
                  </div>

                  <p className="mt-4 flex items-center gap-1.5 text-body font-semibold">
                    {job.best !== null ? "Practise again" : "Start practising"}
                    <ArrowRight className="hub-arrow size-4" aria-hidden />
                  </p>
                </div>
              </Tile>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
