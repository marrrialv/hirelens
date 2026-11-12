"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Highlighter,
  Inbox,
  Layers,
  MessageSquare,
  Plus,
  ScanSearch,
} from "lucide-react";
import type { MatchStrength } from "@/lib/types";
import { cn } from "@/lib/utils";
import { BlankMarks, JobTile, Marks, Tile, type JobCardData } from "@/components/desk/tile";
import { RiseWords } from "@/components/desk/screen-hero";

/**
 * The hub: the first screen after sign-in.
 *
 * ## The shape
 *
 * Three rows, each one answering a different question, each made of tiles
 * you open:
 *
 *   1. What should I do now?   one loud tile with the next move, and your
 *                              CV beside it.
 *   2. Where do my jobs stand? a rail of big cards, one per job.
 *   3. What else can I do?     the tools.
 *
 * ## One type scale, on purpose
 *
 * The brief was blunt: no text or numbers at different sizes thrown around
 * the page. So this screen has exactly five text steps and each has one
 * job — the hero line (`h1`, once), a row title (`h3`), a tile title
 * (`lead`), a sentence (`body`) and a caption. A score is never set as a
 * large figure: it only ever appears as the same 44px ring, wherever it
 * is. Tiles differ by colour and by what is drawn in them, not by how big
 * their words are.
 *
 * ## The motion is in the tiles
 *
 * Tiles lean toward the pointer, carry a light that follows it, lift,
 * and sink under a press; the marks inside them draw in when they first
 * appear and again when you point at them. The rows arrive one after
 * another. See the `.hub-*` block in globals.css for what each movement
 * is for and how it is gated.
 */

export type HubJob = JobCardData;

export interface HubAction {
  label: string;
  href: string;
  because: string;
  alternatives: { label: string; href: string }[];
}

/* -------------------------------------------------------------- The hub --- */

export function Hub({
  firstName,
  action,
  jobs,
  cvMarks,
  cvJobName,
}: {
  firstName: string;
  action: HubAction;
  jobs: HubJob[];
  /** The marks of the job you last looked through, for the CV tile. */
  cvMarks: MatchStrength[];
  cvJobName: string | null;
}) {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
      {/* ------------------------------------------ 1. What should I do now? --- */}
      <div className="stagger grid gap-4 lg:grid-cols-12">
        <Tile
          href={action.href}
          className="bg-accent-fill p-6 text-on-accent shadow-float sm:p-9 lg:col-span-7"
        >
          {/* Two slow pools of light inside the tile. Decorative, transform
              only, and still under reduced motion. */}
          <span
            aria-hidden
            className="hub-glow float -right-10 -top-16 size-64 bg-[hsl(258_95%_70%/0.55)]"
          />
          <span
            aria-hidden
            className="hub-glow float -bottom-28 left-[58%] size-72 bg-[hsl(199_100%_62%/0.36)]"
          />

          <div className="relative z-[2] flex h-full flex-col">
            <p className="text-body font-medium text-on-accent">
              {firstName}, here is your next move
            </p>
            {/* The one large line on the page. Each word rises in turn. */}
            <h1 className="display-lg mt-3 max-w-[18ch] text-balance text-h1 leading-[1.08] text-on-accent">
              <RiseWords text={action.label} />
            </h1>
            {/* Full white, and the pools of light are kept off the words: at
                90% over the lighter pool this sentence measured 4.3:1. */}
            <p className="mt-4 max-w-[46ch] text-body leading-relaxed text-on-accent">
              {action.because}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-2.5 sm:mt-auto sm:pt-8">
              <span className="inline-flex h-11 items-center gap-2 rounded-pill bg-surface px-5 text-body font-semibold text-accent">
                Let&rsquo;s go
                <ArrowRight className="hub-arrow size-4" aria-hidden />
              </span>
            </div>
          </div>
        </Tile>

        <Tile href="/cv" className="bg-surface p-6 shadow-card ring-1 ring-ink/[0.05] sm:p-7 lg:col-span-5">
          <div className="relative z-[2] flex h-full flex-col">
            {/* The CV at thumbnail size, with the last job's marks on it. */}
            <div className="relative h-44 overflow-hidden rounded-2xl bg-raised px-6 py-4 ring-1 ring-ink/[0.05] sm:h-48">
              {cvMarks.length ? (
                <Marks states={cvMarks} seed="your-cv" />
              ) : (
                <BlankMarks />
              )}
              <span className="hub-icon absolute bottom-3 right-3 grid size-10 place-items-center rounded-2xl bg-accent-fill text-on-accent shadow-float">
                <Highlighter className="size-5" aria-hidden />
              </span>
            </div>
            <h2 className="mt-5 text-lead font-semibold text-ink-strong">Your CV, marked up</h2>
            <p className="mt-1 text-body leading-relaxed text-ink-muted">
              {cvJobName
                ? `See it the way ${cvJobName} reads it. Green lines work. Yellow ones need proof.`
                : "See it the way a job reads it. Green lines work. Yellow ones need proof."}
            </p>
            <p className="mt-auto flex items-center gap-1.5 pt-5 text-body font-semibold text-accent">
              Open my CV
              <ArrowRight className="hub-arrow size-4" aria-hidden />
            </p>
          </div>
        </Tile>
      </div>

      {/* ---------------------------------------- 2. Where do my jobs stand? --- */}
      <JobsRail jobs={jobs} />

      {/* -------------------------------------------- 3. What else can I do? --- */}
      <section className="mt-10 sm:mt-12">
        <h2 className="text-h3 font-semibold text-ink-strong">What do you want to do?</h2>
        <div className="stagger mt-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
          {TOOLS.map((tool, i) => (
            <Tile
              key={tool.href}
              href={tool.href}
              className={cn(
                "bg-surface p-5 shadow-card ring-1 ring-ink/[0.05]",
                /* Five tools in two columns leaves a hole; the last one fills it. */
                i === TOOLS.length - 1 && "col-span-2 lg:col-span-1",
              )}
            >
              <div className="relative z-[2] flex h-full flex-col">
                <span className={cn("hub-icon grid size-11 place-items-center rounded-2xl", tool.tint)}>
                  <tool.icon className="size-5" aria-hidden />
                </span>
                <h3 className="mt-4 text-lead font-semibold text-ink-strong">{tool.title}</h3>
                <p className="mt-1 text-caption leading-relaxed text-ink-muted">{tool.line}</p>
              </div>
            </Tile>
          ))}
        </div>
      </section>
    </div>
  );
}

const TOOLS = [
  {
    href: "/analyze",
    title: "Check a new job",
    line: "Paste a job. Get your score in two minutes.",
    icon: ScanSearch,
    tint: "bg-tint-sky text-tint-sky-ink",
  },
  {
    href: "/interview",
    title: "Practise an interview",
    line: "The questions this job is likely to ask.",
    icon: MessageSquare,
    tint: "bg-tint-lavender text-tint-lavender-ink",
  },
  {
    href: "/applications",
    title: "Track my jobs",
    line: "Where each one stands, in one list.",
    icon: Layers,
    tint: "bg-tint-mint text-tint-mint-ink",
  },
  {
    href: "/compare",
    title: "Compare two jobs",
    line: "Find where your next hour is worth most.",
    icon: Columns2,
    tint: "bg-tint-peach text-tint-peach-ink",
  },
  {
    href: "/inbox",
    title: "Jobs found for you",
    line: "New jobs that fit your CV.",
    icon: Inbox,
    tint: "bg-tint-pink text-tint-pink-ink",
  },
];

/* ------------------------------------------------------------- The rail --- */

function JobsRail({ jobs }: { jobs: HubJob[] }) {
  const rail = React.useRef<HTMLDivElement>(null);

  const nudge = (direction: 1 | -1) => {
    const el = rail.current;
    if (!el) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: calm ? "auto" : "smooth" });
  };

  return (
    <section className="mt-10 sm:mt-12">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-h3 font-semibold text-ink-strong">Your jobs</h2>
        <div className="flex items-center gap-1.5">
          <Link
            href="/applications"
            className="focus-ring pressable mr-1 inline-flex h-9 items-center rounded-pill bg-surface/85 px-3.5 text-caption font-semibold text-ink-strong ring-1 ring-ink/[0.07]"
          >
            See all
          </Link>
          <button
            type="button"
            aria-label="Earlier jobs"
            onClick={() => nudge(-1)}
            className="focus-ring pressable hidden size-9 place-items-center rounded-full bg-surface/85 text-ink-strong ring-1 ring-ink/[0.07] sm:grid"
          >
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <button
            type="button"
            aria-label="More jobs"
            onClick={() => nudge(1)}
            className="focus-ring pressable hidden size-9 place-items-center rounded-full bg-surface/85 text-ink-strong ring-1 ring-ink/[0.07] sm:grid"
          >
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </div>
      </div>

      <div ref={rail} className="hub-rail stagger -mx-4 mt-3 px-4 sm:-mx-6 sm:px-6">
        {jobs.map((job) => (
          <JobTile key={job.id} job={job} className="w-[236px] sm:w-[264px]" />
        ))}

        <Tile
          href="/analyze"
          className="grid w-[236px] place-items-center border-2 border-dashed border-line-strong bg-surface/50 p-4 sm:w-[264px]"
        >
          <div className="relative z-[2] text-center">
            <span className="hub-icon mx-auto grid size-12 place-items-center rounded-full bg-accent-fill text-on-accent">
              <Plus className="size-6" aria-hidden />
            </span>
            <p className="mt-3 text-lead font-semibold text-ink-strong">Check a new job</p>
            <p className="mt-1 text-caption text-ink-muted">Paste it. Two minutes.</p>
          </div>
        </Tile>
      </div>
    </section>
  );
}
