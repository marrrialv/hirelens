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
import { ScoreRing } from "@/components/ui/score-ring";
import type { MatchStrength } from "@/lib/types";
import { cn } from "@/lib/utils";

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

export interface HubJob {
  id: string;
  href: string;
  name: string;
  role: string;
  stage: string;
  score: number | null;
  /** One entry per thing the job asks for. Empty when it is not checked yet. */
  states: MatchStrength[];
}

export interface HubAction {
  label: string;
  href: string;
  because: string;
  alternatives: { label: string; href: string }[];
}

const TINTS = [
  { tile: "bg-tint-sky", ink: "text-tint-sky-ink" },
  { tile: "bg-tint-peach", ink: "text-tint-peach-ink" },
  { tile: "bg-tint-lavender", ink: "text-tint-lavender-ink" },
  { tile: "bg-tint-mint", ink: "text-tint-mint-ink" },
  { tile: "bg-tint-pink", ink: "text-tint-pink-ink" },
  { tile: "bg-tint-lime", ink: "text-tint-lime-ink" },
];
const tintFor = (name: string) =>
  TINTS[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % TINTS.length];

const BAR: Record<MatchStrength, string> = {
  strong: "bg-[hsl(var(--hl-proven))]",
  partial: "bg-[hsl(var(--hl-once))]",
  weak: "bg-[hsl(var(--hl-similar))]",
  "needs-evidence": "bg-[hsl(var(--hl-listed))]",
  missing: "bg-[hsl(var(--hl-missing))]",
};

/* ------------------------------------------------------------------ Tile --- */

/**
 * A tile that answers the hand.
 *
 * The lean and the light are two CSS variables written on pointer move;
 * the stylesheet does the rest, and gates both to real pointers and to
 * people who have not asked for less motion.
 *
 * The bars inside a tile are drawn with the Web Animations API rather
 * than a CSS animation, for one reason: their resting state has to be the
 * *finished* state. A CSS entrance holds its first frame while a tab is
 * hidden, and a job card whose marks are frozen at zero width is showing
 * the wrong thing. Here the marks are simply there, and the drawing is
 * something that happens to them — once when the tile scrolls into view,
 * and again each time it is pointed at.
 */
function Tile({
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
  const ref = React.useRef<HTMLAnchorElement>(null);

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

  /* Once, when the tile first comes into view. */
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

  const onMove = (event: React.PointerEvent<HTMLAnchorElement>) => {
    if (event.pointerType !== "mouse") return;
    const el = event.currentTarget;
    const box = el.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const y = (event.clientY - box.top) / box.height;
    el.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
    el.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
    el.style.setProperty("--ry", `${((x - 0.5) * 7).toFixed(2)}deg`);
    el.style.setProperty("--rx", `${((0.5 - y) * 7).toFixed(2)}deg`);
    el.setAttribute("data-tracking", "");
  };

  const onLeave = (event: React.PointerEvent<HTMLAnchorElement>) => {
    const el = event.currentTarget;
    el.removeAttribute("data-tracking");
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
  };

  return (
    <Link
      ref={ref}
      href={href}
      aria-label={label}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") draw();
      }}
      className={cn("hub-tile focus-ring block min-w-0 rounded-3xl", className)}
    >
      {children}
    </Link>
  );
}

/* ----------------------------------------------------------- The drawing --- */

/**
 * A job, drawn as the marks it leaves on your CV.
 *
 * One bar per thing the job asks for, in the colour of its verdict: green
 * where a line proves it, yellow where it is only listed, pink where the
 * page has nothing. It is the marked-up CV at thumbnail size, so two jobs
 * can be compared at a glance without a number being read — and opening
 * the tile shows the same marks at full size on the real document.
 */
function Marks({ states, seed }: { states: MatchStrength[]; seed: string }) {
  /* Bar lengths vary like lines of text, and the same job always draws the same. */
  const base = [...seed].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  const rows = states.slice(0, 9);
  return (
    <div aria-hidden className="flex h-full flex-col justify-center gap-[7px]">
      {rows.map((state, i) => (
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
              {action.label.split(" ").map((word, i) => (
                <span
                  key={i}
                  className="stack-in inline-block"
                  style={{ "--stagger-index": i } as React.CSSProperties}
                >
                  {word}
                  {" "}
                </span>
              ))}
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
                <div aria-hidden className="flex h-full flex-col justify-center gap-[7px]">
                  {[78, 92, 64, 86, 58, 74].map((w, i) => (
                    <span key={i} data-bar className="block h-[9px] origin-left rounded-full bg-sunken" style={{ width: `${w}%` }} />
                  ))}
                </div>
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
        {jobs.map((job) => {
          const tint = tintFor(job.name);
          return (
            <Tile
              key={job.id}
              href={job.href}
              className={cn("w-[236px] p-4 shadow-card sm:w-[264px]", tint.tile)}
            >
              <div className={cn("relative z-[2] flex h-full flex-col", tint.ink)}>
                <div className="flex items-center justify-between gap-2">
                  <span className="hub-icon grid size-9 place-items-center rounded-full bg-surface text-body font-semibold">
                    {job.name.charAt(0).toUpperCase()}
                  </span>
                  <span className="rounded-pill bg-surface/75 px-2.5 py-1 text-caption font-medium">
                    {job.stage}
                  </span>
                </div>

                {/* The job's picture: its marks on your CV. */}
                <div className="mt-4 h-[132px] rounded-2xl bg-surface px-4 py-3">
                  {job.states.length ? (
                    <Marks states={job.states} seed={job.id} />
                  ) : job.score !== null ? (
                    /*
                      A score with no marks behind it: the job was scored
                      once and only the number was kept. The picture is a
                      blank page — true to what we hold — rather than the
                      words "not checked yet" beside a score, which is two
                      statements that cannot both be right.
                    */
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
                  ) : (
                    <div className="grid h-full place-items-center rounded-xl border border-dashed border-line-strong">
                      <p className="text-caption font-medium text-ink-muted">Not checked yet</p>
                    </div>
                  )}
                </div>

                <div className="mt-4 flex items-end justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-lead font-semibold">{job.name}</h3>
                    <p className="truncate text-caption opacity-90">{job.role}</p>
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
        })}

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
