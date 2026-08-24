"use client";

import * as React from "react";
import { useReducedMotion } from "motion/react";
import { Check, Minus, X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The analysis pipeline, driven by scroll position.
 *
 * A tall track with a sticky viewport: scrolling through the track advances a
 * 0→1 progress value, and each stage owns a slice of it. The user *operates*
 * the pipeline rather than watching it play — which is also the honest
 * representation, since the real pipeline is a sequence of discrete
 * deterministic steps rather than one opaque call.
 *
 * Three things here are deliberate, each from a way this broke:
 *
 *  1. **The heading lives inside the sticky frame.** With it above the track,
 *     the sticky element can only begin below it, so the section opens on a
 *     screen-height of dead space with the panels stranded at the bottom.
 *
 *  2. **No ancestor may clip overflow.** `overflow: hidden` on a parent makes
 *     that element the sticky's scroll container, and since it is exactly as
 *     tall as its content the sticky never sticks — progress stays at zero and
 *     the pipeline sits frozen on stage one. The section handles this; it is
 *     noted here because it is invisible from the markup that breaks it.
 *
 *  3. **Progress comes from a plain scroll listener, not from a MotionValue.**
 *     Scroll-linked MotionValues are sampled on `requestAnimationFrame`, which
 *     browsers suspend in background tabs and some embedded views — and when it
 *     is suspended the panels stay at their dimmed waiting state permanently.
 *     A passive `scroll` handler reading `getBoundingClientRect` always fires,
 *     and the resting state is the *finished* one, so any failure to track
 *     degrades to "all five stages visible" rather than to a ghost.
 */

const CV_SKILLS = [
  { label: "Python", detail: "4 role bullets" },
  { label: "AWS", detail: "skills list only" },
  { label: "PostgreSQL", detail: "2 role bullets" },
  { label: "Distributed systems", detail: "skills list only" },
];

const REQUIREMENTS = [
  { label: "Python", importance: "Required", match: "strong" as const },
  { label: "AWS", importance: "Required", match: "partial" as const },
  { label: "PostgreSQL", importance: "Required", match: "strong" as const },
  { label: "Kubernetes", importance: "Required", match: "missing" as const },
  { label: "System design", importance: "Required", match: "missing" as const },
];

const STAGES = [
  { key: "parse", label: "Read the CV", caption: "Roles, dates, skills, evidence" },
  { key: "listing", label: "Read the listing", caption: "Requirements, responsibilities" },
  { key: "match", label: "Compare them", caption: "Requirement by requirement" },
  { key: "score", label: "Score it", caption: "Seven weighted dimensions" },
  { key: "improve", label: "Rank the fixes", caption: "By impact per minute" },
];

/**
 * Scroll progress through an element, 0→1, without rAF.
 *
 * Starts at 1 — the finished state — and only drops once a real measurement
 * has been taken. If the listener never runs, the section renders complete.
 */
function useTrackProgress(ref: React.RefObject<HTMLDivElement | null>, enabled: boolean) {
  const [progress, setProgress] = React.useState(1);

  React.useEffect(() => {
    if (!enabled) return;
    const node = ref.current;
    if (!node) return;

    const measure = () => {
      const rect = node.getBoundingClientRect();
      const travel = rect.height - window.innerHeight;
      if (travel <= 0) {
        setProgress(1);
        return;
      }
      setProgress(Math.min(1, Math.max(0, -rect.top / travel)));
    };

    measure();
    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, [ref, enabled]);

  return progress;
}

export function EnginePipeline() {
  const ref = React.useRef<HTMLDivElement>(null);
  const reduced = Boolean(useReducedMotion());
  const progress = useTrackProgress(ref, !reduced);

  if (reduced) {
    return (
      <div className="container py-24">
        <Composition progress={1} />
      </div>
    );
  }

  return (
    <div ref={ref} className="relative h-[320vh]">
      <div className="sticky top-0 flex h-screen items-center">
        <div className="container w-full">
          <Composition progress={progress} />
        </div>
      </div>
    </div>
  );
}

function Composition({ progress }: { progress: number }) {
  const active = Math.min(
    STAGES.length - 1,
    Math.floor(progress * STAGES.length + 0.3),
  );

  return (
    <div>
      <div className="mx-auto max-w-2xl text-center">
        <p className="eyebrow mb-4">The engine</p>
        <h2 className="display-lg text-section text-ink-strong">
          Five steps. No black boxes.
        </h2>
      </div>

      <div className="mt-9 space-y-7 lg:mt-11">
        <StageRail active={active} />
        <div className="grid gap-4 lg:grid-cols-3">
          <SourcePanel progress={progress} />
          <RequirementPanel progress={progress} />
          <VerdictPanel progress={progress} />
        </div>
      </div>
    </div>
  );
}

/**
 * The stage indicator: one continuous rail, so it reads as a single process
 * advancing rather than five widgets each doing their own thing.
 */
function StageRail({ active }: { active: number }) {
  return (
    <div>
      <div className="relative h-px w-full bg-ink/12">
        <div
          className="absolute inset-y-0 left-0 bg-accent transition-[width] duration-500 ease-out"
          style={{ width: `${((active + 1) / STAGES.length) * 100}%` }}
        />
        {STAGES.map((stage, index) => (
          <span
            key={stage.key}
            className={cn(
              "absolute top-1/2 size-1.5 -translate-y-1/2 rounded-full transition-colors duration-500",
              index <= active ? "bg-accent" : "bg-ink/20",
            )}
            style={{ left: `${(index / STAGES.length) * 100}%` }}
          />
        ))}
      </div>

      <ol className="mt-3.5 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 lg:grid-cols-5">
        {STAGES.map((stage, index) => {
          const now = index === active;
          const done = index < active;
          return (
            <li key={stage.key} className="min-w-0">
              <p
                className={cn(
                  "truncate text-caption font-semibold transition-colors duration-500",
                  now ? "text-ink-strong" : done ? "text-ink-muted" : "text-ink-subtle",
                )}
              >
                <span className="tabular mr-1.5 text-meta text-ink-subtle">
                  {String(index + 1).padStart(2, "0")}
                </span>
                {stage.label}
              </p>
              <p
                className={cn(
                  "truncate text-caption transition-opacity duration-500",
                  now ? "text-ink-muted opacity-100" : "text-ink-subtle opacity-60",
                )}
              >
                {stage.caption}
              </p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** Linear 0→1 ramp between two progress marks. */
function ramp(progress: number, from: number, to: number) {
  if (progress <= from) return 0;
  if (progress >= to) return 1;
  return (progress - from) / (to - from);
}

/**
 * A panel that dims until its stage arrives. Waiting panels keep their border
 * and their layout, so the row never reflows — three boxes appearing one at a
 * time would shift the composition twice.
 */
function Panel({
  title,
  children,
  activeAt,
  progress,
}: {
  title: string;
  children: React.ReactNode;
  activeAt: number;
  progress: number;
}) {
  const lit = 0.32 + 0.68 * ramp(progress, Math.max(0, activeAt - 0.08), activeAt);

  return (
    <div
      style={{ opacity: lit }}
      className="glass min-h-[300px] rounded-2xl p-5 transition-opacity duration-300"
    >
      <p className="eyebrow mb-4">{title}</p>
      {children}
    </div>
  );
}

/** Stage 1: raw CV text resolving into structured evidence. */
function SourcePanel({ progress }: { progress: number }) {
  const parsed = ramp(progress, 0.04, 0.13);

  return (
    <Panel title="Your CV" activeAt={0.02} progress={progress}>
      <div className="relative">
        <div
          style={{ opacity: 1 - parsed }}
          className="absolute inset-x-0 top-0 transition-opacity duration-200"
        >
          <p className="text-body font-semibold text-ink">Senior Backend Engineer</p>
          <div className="mt-3 space-y-2.5">
            {[92, 78, 86, 64, 71].map((width, index) => (
              <div
                key={index}
                className="h-2 rounded-full bg-ink/10"
                style={{ width: `${width}%` }}
              />
            ))}
          </div>
        </div>

        <ul style={{ opacity: parsed }} className="space-y-2.5 transition-opacity duration-200">
          {CV_SKILLS.map((skill) => (
            <li
              key={skill.label}
              className="flex items-baseline justify-between gap-3 pb-2.5"
            >
              <span className="text-body text-ink">{skill.label}</span>
              <span className="text-caption text-ink-subtle">{skill.detail}</span>
            </li>
          ))}
          <li className="flex items-baseline justify-between gap-3 pt-1">
            <span className="text-body text-ink">Total experience</span>
            <span className="tabular text-body font-semibold text-ink-strong">
              6.8 years
            </span>
          </li>
        </ul>
      </div>
    </Panel>
  );
}

const MATCH_META = {
  strong: { icon: Check, className: "bg-positive/14 text-positive", label: "Evidenced" },
  partial: { icon: Minus, className: "bg-caution/14 text-caution", label: "Claimed only" },
  missing: { icon: X, className: "bg-negative/14 text-negative", label: "Not found" },
} as const;

/** Stage 2–3: the listing's requirements, then their verdicts landing. */
function RequirementPanel({ progress }: { progress: number }) {
  return (
    <Panel title="The listing asks for" activeAt={0.24} progress={progress}>
      <ul className="space-y-2.5">
        {REQUIREMENTS.map((requirement, index) => {
          const start = 0.42 + index * 0.028;
          const shown = ramp(progress, start, start + 0.04);
          const meta = MATCH_META[requirement.match];
          const Icon = meta.icon;
          return (
            <li
              key={requirement.label}
              className="flex items-center justify-between gap-3 border-b border-line/60 pb-2.5 last:border-0"
            >
              <span className="min-w-0">
                <span className="block truncate text-body text-ink">
                  {requirement.label}
                </span>
                <span className="text-caption text-ink-subtle">
                  {requirement.importance}
                </span>
              </span>
              <span
                style={{ opacity: shown, transform: `translateX(${(1 - shown) * 8}px)` }}
                className={cn(
                  "flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-caption font-semibold transition-none",
                  meta.className,
                )}
              >
                <Icon className="size-3" strokeWidth={3} />
                {meta.label}
              </span>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

/** Stage 4–5: the score resolving, then the ranked fixes. */
function VerdictPanel({ progress }: { progress: number }) {
  const scoreShown = ramp(progress, 0.6, 0.68);
  const bar = ramp(progress, 0.62, 0.76);
  const fixesShown = ramp(progress, 0.8, 0.88);

  return (
    <Panel title="The verdict" activeAt={0.58} progress={progress}>
      <div style={{ opacity: scoreShown }}>
        <p className="flex items-baseline gap-1.5">
          <span className="tabular display-lg text-display text-ink-strong">78</span>
          <span className="tabular text-body text-ink-subtle">/100</span>
        </p>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-ink/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-accent to-positive"
            style={{ width: `${bar * 78}%` }}
          />
        </div>
      </div>

      <ul style={{ opacity: fixesShown }} className="mt-5 space-y-2">
        {[
          { label: "Quantify backend impact", delta: "+4" },
          { label: "Surface AWS in a role", delta: "+3" },
          { label: "Add system design evidence", delta: "+5" },
        ].map((fix) => (
          <li
            key={fix.label}
            className="flex items-center justify-between gap-3 border-b border-line/60 pb-2.5 last:border-0"
          >
            <span className="min-w-0 truncate text-body text-ink">{fix.label}</span>
            <span className="tabular shrink-0 text-body font-semibold text-positive">
              {fix.delta}
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
