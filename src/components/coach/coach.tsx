"use client";

import * as React from "react";
import Link from "next/link";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { AnimatePresence, motion } from "motion/react";
import { useReducedMotion } from "@/components/motion/use-reduced-motion";
import {
  BriefcaseBusiness,
  Check,
  ChevronDown,
  CircleCheck,
  Code,
  Mic,
  RefreshCw,
} from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The Interview Coach, built to Maria's mockup of 2026-11-12: a sphere of
 * light that breathes while it waits, one button to begin, and on the
 * right the job you are practising for and three things to remember.
 */

export interface CoachJob {
  id: string;
  company: string;
  role: string;
  skills: string[];
  /** Every question the job's analysis prepared. */
  questions: number;
}

const EASE = [0.23, 1, 0.32, 1] as const;

/*
 * The orb's box holds everything it draws: the outer ring is 1.62 times the
 * sphere and swells by 3.5% as it breathes (coach-ripple), so the box is 1.7
 * times the sphere. It was 1.9 with the rings filling it exactly, and the
 * card pulled it up into its own padding to fit a laptop screen — which cut
 * the outer ring off at the card's edge.
 */
const RING_BOX = 1.7;

export function Orb({ size = 200 }: { size?: number }) {
  return (
    <div
      aria-hidden
      className="coach-orb-wrap relative grid place-items-center"
      style={{ width: size * RING_BOX, height: size * RING_BOX }}
    >
      <div className="absolute inset-0 grid place-items-center">
        <span className="coach-ring absolute" style={{ width: size * 1.62, height: size * 1.62 }} />
        <span className="coach-ring absolute" style={{ width: size * 1.38, height: size * 1.38 }} />
        <span className="coach-ring absolute" style={{ width: size * 1.17, height: size * 1.17 }} />
      </div>
      <span
        className="absolute rounded-full bg-[hsl(214_100%_80%)] opacity-45 blur-3xl"
        style={{ width: size * 1.1, height: size * 1.1 }}
      />
      <span className="coach-orb relative rounded-full" style={{ width: size, height: size }} />
    </div>
  );
}

export function CoachRoom({ jobs, canSpeak }: { jobs: CoachJob[]; canSpeak: boolean }) {
  const [id, setId] = React.useState(jobs[0]?.id ?? null);
  const job = jobs.find((j) => j.id === id) ?? null;
  const reduced = useReducedMotion();

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      {/* Sized to fit a laptop screen with the page header and the cards
          beside it: the orb's rings are 1.9 times the sphere, so the sphere
          stays small and the outer ring is allowed to run under the edges. */}
      <section className="coach-stage app-card relative flex flex-col items-center justify-center overflow-hidden px-6 pb-8 pt-6 text-center">
        <Orb size={128} />
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={job?.id ?? "none"}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: 0.28, ease: EASE }}
            className="relative mt-2 flex flex-col items-center"
          >
            <h2 className="text-[1.5rem] font-bold tracking-[-0.025em] text-ink-strong">
              {job ? "Ready to start?" : "Check a job first"}
            </h2>
            <p className="mt-2 max-w-[26rem] text-body leading-relaxed text-ink-muted">
              {job
                ? `Let's practise the questions ${job.company} is most likely to ask a ${job.role}.`
                : "The questions come from a job's own ad and your CV, so the coach needs a job to practise for."}
            </p>
            {job ? (
              <>
                <Link
                  href={`/interview/${job.id}`}
                  className="coach-start app-gradient focus-ring pressable mt-6 inline-flex h-12 items-center gap-2 rounded-full px-7 text-body font-semibold text-on-accent shadow-float"
                >
                  <Mic className="size-[18px]" aria-hidden />
                  Start interview
                </Link>
                {!canSpeak ? (
                  <p className="mt-3 max-w-[24rem] text-caption text-ink-subtle">
                    Spoken practice is part of Pro.{" "}
                    <Link
                      href={`/analysis/${job.id}/interview`}
                      className="font-semibold text-accent underline-offset-4 hover:underline"
                    >
                      Read the {job.questions} questions
                    </Link>{" "}
                    on any plan.
                  </p>
                ) : null}
              </>
            ) : (
              <Link
                href="/analyze"
                className="app-gradient focus-ring pressable mt-6 inline-flex h-12 items-center gap-2 rounded-full px-7 text-body font-semibold text-on-accent shadow-float"
              >
                Check a job
              </Link>
            )}
          </motion.div>
        </AnimatePresence>
      </section>

      <div className="grid min-w-0 grid-cols-1 content-start gap-4">
        <ContextCard job={job} jobs={jobs} onChange={setId} />
        <TipsCard />
      </div>
    </div>
  );
}

export function ContextCard({
  job,
  jobs,
  onChange,
}: {
  job: CoachJob | null;
  jobs?: CoachJob[];
  onChange?: (id: string) => void;
}) {
  return (
    <section className="app-card p-5">
      <h2 className="text-lead font-semibold tracking-[-0.015em] text-ink-strong">Your context</h2>
      {job ? (
        <dl className="mt-3 space-y-3">
          <div className="flex items-start gap-3">
            <dt className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
              <BriefcaseBusiness className="size-[18px]" aria-label="Role" />
            </dt>
            <dd className="min-w-0">
              <p className="line-clamp-2 text-body font-semibold leading-snug text-ink-strong">{job.role}</p>
              <p className="truncate text-caption text-ink-muted">{job.company}</p>
            </dd>
          </div>
          {job.skills.length ? (
            <div className="flex items-start gap-3">
              <dt className="grid size-10 shrink-0 place-items-center rounded-xl bg-[hsl(158_60%_93%)] text-[hsl(160_70%_32%)]">
                <Code className="size-[18px]" aria-label="Key skills" />
              </dt>
              <dd className="min-w-0">
                <p className="text-body font-semibold text-ink-strong">Key skills</p>
                <p className="text-caption text-ink-muted">{job.skills.join(", ")}</p>
              </dd>
            </div>
          ) : null}
        </dl>
      ) : (
        <p className="mt-3 text-caption text-ink-muted">No job picked yet.</p>
      )}

      {jobs && jobs.length > 1 && onChange ? (
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              className="focus-ring pressable mx-auto mt-4 flex h-10 items-center gap-2 rounded-full border border-line bg-surface px-4 text-caption font-semibold text-accent shadow-card"
            >
              <RefreshCw className="size-3.5" aria-hidden />
              Change
              <ChevronDown className="size-3.5" aria-hidden />
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="center"
              sideOffset={6}
              className="z-50 max-h-80 min-w-64 overflow-y-auto rounded-xl border border-line bg-surface p-1 shadow-pop data-[state=open]:animate-fade-in"
            >
              {jobs.map((j) => (
                <DropdownMenu.Item
                  key={j.id}
                  onSelect={() => onChange(j.id)}
                  className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 outline-none data-[highlighted]:bg-accent-soft"
                >
                  <span className="grid size-4 shrink-0 place-items-center text-accent">
                    {j.id === job?.id ? <Check className="size-4" aria-hidden /> : null}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-caption font-semibold text-ink-strong">
                      {j.company}
                    </span>
                    <span className="block truncate text-[0.75rem] text-ink-muted">{j.role}</span>
                  </span>
                </DropdownMenu.Item>
              ))}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      ) : null}
    </section>
  );
}

const TIPS = [
  "Showcase your projects: name one you built and what it changed.",
  "Highlight your impact with a number wherever you have one.",
  "Be concise: answer first, then the story behind it.",
];

export function TipsCard() {
  return (
    <section className="app-card p-5">
      <h2 className="text-lead font-semibold tracking-[-0.015em] text-ink-strong">Interview tips</h2>
      <ul className="mt-3 space-y-2.5">
        {TIPS.map((tip, i) => (
          <motion.li
            key={tip}
            initial={{ opacity: 0, x: -8 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.4, ease: EASE, delay: 0.1 + i * 0.08 }}
            className={cn("flex items-start gap-2.5 text-caption text-ink")}
          >
            <CircleCheck className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
            {tip}
          </motion.li>
        ))}
      </ul>
    </section>
  );
}
