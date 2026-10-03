"use client";

import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check } from "lucide-react";
import { useReducedMotionSafe } from "@/components/motion/scene";
import { Reveal } from "@/components/motion/reveal";
import { cn } from "@/lib/utils";

/**
 * "Everyone applies for a different reason. Find the one that sounds like you."
 *
 * Five people, each a button; the one you pick opens a panel with what they
 * said, what the product hands them first, the three things in their
 * loadout, and one line on how their first day goes. The reference page's
 * character picker, with this product's people in it.
 *
 * The five are invented and the section says so. What each panel *shows* is
 * the real product — the card fragments are the analysis, the rewrite, the
 * interview coach and the dashboard as they ship — and the figures are the
 * worked example the rest of the page uses.
 */

type Tint = "pink" | "sky" | "lime" | "peach" | "lavender";

interface Character {
  id: string;
  name: string;
  line: string;
  tint: Tint;
  /** The panel: a headline, a fragment of the product, and a closing line. */
  headline: string;
  fragment: { label: string; rows: { text: string; value?: string; tone?: "positive" | "negative" | "muted" }[] };
  loadout: string[];
  dayOne: string;
}

const CHARACTERS: Character[] = [
  {
    id: "changer",
    name: "The Career-changer",
    line: "I have eight years. In the wrong field.",
    tint: "pink",
    headline: "It counts what carries over, and says which lines to lead with.",
    fragment: {
      label: "Requirements · Senior Content Marketing Manager",
      rows: [
        { text: "Proven SEO experience", value: "proven", tone: "positive" },
        { text: "5+ years in content marketing", value: "proven", tone: "positive" },
        { text: "Strong editorial judgement", value: "no evidence", tone: "negative" },
        { text: "HubSpot", value: "nice-to-have", tone: "muted" },
      ],
    },
    loadout: ["Transferable skills counted", "Ranked rewrites", "A straight answer on fit"],
    dayOne: "On day one: a score, and an honest sentence about whether this job is realistic for you.",
  },
  {
    id: "skeptic",
    name: "The Skeptic",
    line: "Prove it. Show me the line behind the number.",
    tint: "sky",
    headline: "Every point points at a line of your CV, quoted word for word.",
    fragment: {
      label: "Evidence · Kubernetes",
      rows: [
        { text: "“Run the production Kubernetes platform for 90 services across three AWS regions…”", tone: "muted" },
        { text: "Demonstrated in 2 role bullets", value: "strong", tone: "positive" },
        { text: "No AI wrote this number. Every analysis shows you how it was worked out.", tone: "muted" },
      ],
    },
    loadout: ["Word-for-word evidence", "Score breakdown", "Same answer every time"],
    dayOne: "Day one: 210 sample analyses are re-checked on every change, and yours is scored the same way.",
  },
  {
    id: "senior",
    name: "The Senior",
    line: "I have the experience. I want it counted.",
    tint: "lime",
    headline: "Thirteen years counted as thirteen years — and the one real gap named.",
    fragment: {
      label: "Senior Platform Engineer · Orbital Systems",
      rows: [
        { text: "Seniority", value: "94", tone: "positive" },
        { text: "Relevant experience", value: "96", tone: "positive" },
        { text: "Technical leadership", value: "−2.8", tone: "negative" },
        { text: "Kotlin — listed, never shown in a role", value: "+3.8 in 15 min", tone: "positive" },
      ],
    },
    loadout: ["Seniority counted", "Gaps vs. wording, separated", "Interview simulator"],
    dayOne: "Day one: 74 → 79 with two edits, and a question about leadership before the panel asks it.",
  },
  {
    id: "graduate",
    name: "The Graduate",
    line: "I have a degree and a phone.",
    tint: "peach",
    headline: "It scores what you have, and tells you what a first role is really asking.",
    fragment: {
      label: "Registered Nurse · Northgate Medical Group",
      rows: [
        { text: "Valid NMC registration", value: "proven", tone: "positive" },
        { text: "Electronic patient records — named, not shown", value: "+3.0 in 15 min", tone: "positive" },
        { text: "Post-registration experience", value: "no evidence", tone: "negative" },
      ],
    },
    loadout: ["Free analysis every month", "Works on a phone", "Plain-language verdict"],
    dayOne: "Day one: one free analysis, no card, and a fix that takes fifteen minutes.",
  },
  {
    id: "nine-to-five",
    name: "Already in a job",
    line: "I apply at 11pm. I need it to be quick.",
    tint: "lavender",
    headline: "Paste, wait two minutes, do the top edit, sleep.",
    fragment: {
      label: "Today · what to do",
      rows: [
        { text: "Senior Analyst — 3 edits worth +12.4 still on the table", tone: "muted" },
        { text: "Interview Thursday — from your calendar, six questions ready", tone: "muted" },
        { text: "Watched company posted a new role — captured as a lead", tone: "muted" },
      ],
    },
    loadout: ["Ranked by what pays most", "Calendar sync", "Application tracker"],
    dayOne: "Day one: the dashboard ranks every application by what there is still to gain.",
  },
];

const TINT: Record<Tint, { bg: string; ink: string; bar: string }> = {
  pink: { bg: "bg-tint-pink", ink: "text-tint-pink-ink", bar: "bg-tint-pink-ink" },
  sky: { bg: "bg-tint-sky", ink: "text-tint-sky-ink", bar: "bg-tint-sky-ink" },
  lime: { bg: "bg-tint-lime", ink: "text-tint-lime-ink", bar: "bg-tint-lime-ink" },
  peach: { bg: "bg-tint-peach", ink: "text-tint-peach-ink", bar: "bg-tint-peach-ink" },
  lavender: { bg: "bg-tint-lavender", ink: "text-tint-lavender-ink", bar: "bg-tint-lavender-ink" },
};

export function Characters() {
  const reduced = useReducedMotionSafe();
  const [activeId, setActiveId] = React.useState(CHARACTERS[2].id);
  const active = CHARACTERS.find((c) => c.id === activeId) ?? CHARACTERS[0];
  const tint = TINT[active.tint];

  return (
    <section id="characters" className="relative scroll-mt-16 py-24 lg:py-32">
      <div className="container">
        <Reveal>
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-lead text-ink-muted">Everyone applies for a different reason.</p>
            <h2 className="display-lg mt-2 text-balance text-section text-ink-strong">Find the one that sounds like you.</h2>
          </div>
        </Reveal>

        <Reveal delay={0.06}>
          <div role="tablist" aria-label="Who are you?" className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {CHARACTERS.map((character) => {
              const selected = character.id === activeId;
              return (
                <button
                  key={character.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`character-${character.id}`}
                  onClick={() => setActiveId(character.id)}
                  className={cn(
                    "focus-ring flex flex-col rounded-2xl p-4 text-left transition-[transform,box-shadow,background-color] duration-[var(--dur-react)] ease-[var(--ease-snap)]",
                    selected
                      ? "bg-surface shadow-float ring-1 ring-ink/[0.08]"
                      : "bg-surface/60 ring-1 ring-ink/[0.04] hover:-translate-y-0.5 hover:bg-surface hover:shadow-card",
                  )}
                >
                  <span className="microlabel text-ink-strong">{character.name}</span>
                  <span className={cn("mt-2 h-0.5 w-6 rounded-full", TINT[character.tint].bar, !selected && "opacity-40")} aria-hidden />
                  <span className="mt-3 text-caption leading-snug text-ink-muted">{character.line}</span>
                </button>
              );
            })}
          </div>
        </Reveal>

        <div className="relative mt-6 min-h-[22rem]">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={active.id}
              id={`character-${active.id}`}
              role="tabpanel"
              initial={reduced ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? undefined : { opacity: 0, y: -6 }}
              transition={{ type: "spring", duration: 0.45, bounce: 0.1 }}
              className={cn("grid gap-4 rounded-3xl p-4 sm:p-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]", tint.bg)}
            >
              {/* What they said, and what they get. */}
              <div className="flex flex-col p-3 sm:p-4">
                <p className={cn("text-h3 leading-snug", tint.ink)}>“{active.line}”</p>
                <p className={cn("mt-4 text-body leading-relaxed", tint.ink, "opacity-80")}>{active.headline}</p>
                <div className="mt-auto pt-8">
                  <p className={cn("microlabel", tint.ink, "opacity-70")}>What you get</p>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {active.loadout.map((item) => (
                      <li key={item} className="rounded-pill bg-surface px-3 py-1 text-caption font-medium text-ink shadow-card">
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* The fragment of the product. */}
              <div className="rounded-2xl bg-surface p-5 shadow-card ring-1 ring-ink/[0.04]">
                <p className="microlabel text-ink-subtle">{active.fragment.label}</p>
                <ul className="mt-3 divide-y divide-line/70">
                  {active.fragment.rows.map((row) => (
                    <li key={row.text} className="flex items-baseline justify-between gap-4 py-2.5">
                      <span className={cn("text-caption leading-snug", row.tone === "muted" ? "text-ink-muted" : "text-ink-strong")}>
                        {row.text}
                      </span>
                      {row.value ? (
                        <span
                          className={cn(
                            "tabular shrink-0 rounded-pill px-2 py-0.5 text-caption font-semibold",
                            row.tone === "positive" && "bg-positive-soft text-positive",
                            row.tone === "negative" && "bg-negative-soft text-negative",
                            row.tone === "muted" && "bg-raised text-ink-muted",
                          )}
                        >
                          {row.value}
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
                <p className="mt-4 flex items-start gap-1.5 text-caption leading-snug text-ink-muted">
                  <Check className="mt-0.5 size-3.5 shrink-0 text-positive" aria-hidden />
                  {active.dayOne}
                </p>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        <Reveal delay={0.1}>
          <p className="mt-6 text-center text-caption text-ink-subtle">
            Five invented people. The cards show the real product, and the numbers are from the sample analyses used across this page.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
