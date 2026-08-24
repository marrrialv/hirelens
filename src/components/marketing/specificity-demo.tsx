"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { useInViewOnce } from "@/components/motion/use-in-view";
import { ArrowRight, Ban, FileText, Quote } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Generic advice, struck out, next to what the product actually returns.
 *
 * This is the whole argument in one screen. Everything on the left is what a
 * language model hands back when you paste a CV into it — true, unfalsifiable,
 * and useless. Everything on the right is anchored: a quoted requirement, a
 * quoted CV line, a named location, a modelled effect.
 *
 * The reveal on the right is deliberate. It arrives after the left has been
 * struck through, so the sequence reads as a replacement rather than a
 * comparison.
 */

const GENERIC = [
  "Highlight your leadership experience.",
  "Tailor your resume to the job description.",
  "Quantify your achievements where possible.",
  "Research the company before interviewing.",
];

const SPECIFIC = {
  requirement: "Production experience operating Kubernetes at scale.",
  cvLine: "Migrated backend services to cloud infrastructure across three regions.",
  locator: "Senior Backend Engineer, Acme · bullet 2",
  verdict: "No production Kubernetes evidence found in your CV.",
  action:
    "If you genuinely ran Kubernetes on this migration, say which parts you operated — cluster upgrades, autoscaling, ingress, on-call — and at what scale. If you did not, do not claim it.",
  before: 4,
  after: 8,
  points: "+3 to +5",
};

export function SpecificityDemo() {
  const reduced = useReducedMotion();
  const [ref, inView] = useInViewOnce<HTMLDivElement>();

  return (
    <div
      ref={ref}
      className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,0.85fr)_auto_minmax(0,1.15fr)] lg:items-center"
    >
      {/* What everything else says */}
      <div className="rounded-xl border border-line bg-raised p-5">
        <p className="eyebrow mb-3 flex items-center gap-1.5 text-ink-subtle">
          <Ban className="size-3" />
          What generic tools tell you
        </p>
        <ul className="space-y-2.5">
          {GENERIC.map((line, index) => (
            <li key={line} className="relative text-body leading-relaxed text-ink-subtle">
              {line}
              <motion.span
                aria-hidden
                className="absolute left-0 top-1/2 h-px bg-negative/70"
                initial={reduced ? { width: "100%" } : { width: 0 }}
                animate={inView ? { width: "100%" } : {}}
                transition={{
                  duration: 0.45,
                  delay: reduced ? 0 : 0.25 + index * 0.12,
                  ease: [0.22, 1, 0.36, 1],
                }}
              />
            </li>
          ))}
        </ul>
        <p className="mt-4 pt-3 text-caption leading-relaxed text-ink-subtle">
          All true. None of it tells you which line to open, what to type, or
          what it would be worth.
        </p>
      </div>

      <motion.div
        className="hidden justify-center lg:flex"
        initial={reduced ? false : { opacity: 0, x: -8 }}
        animate={inView ? { opacity: 1, x: 0 } : {}}
        transition={{ duration: 0.4, delay: 0.8 }}
      >
        <ArrowRight className="size-5 text-ink-subtle" />
      </motion.div>

      {/* What this returns */}
      <motion.div
        className="rounded-xl border border-line-strong bg-surface p-5 shadow-card"
        initial={reduced ? false : { opacity: 0, y: 12 }}
        animate={inView ? { opacity: 1, y: 0 } : {}}
        transition={{ duration: 0.5, delay: reduced ? 0 : 0.85, ease: [0.22, 1, 0.36, 1] }}
      >
        <p className="eyebrow mb-4 text-accent">What you get instead</p>

        <Trail
          icon={Quote}
          label="The listing asks for"
          tone="accent"
          quote={SPECIFIC.requirement}
        />
        <Trail
          icon={FileText}
          label="Your closest line"
          quote={SPECIFIC.cvLine}
          caption={SPECIFIC.locator}
        />

        <div className="mt-4 pt-4">
          <p className="eyebrow mb-1.5">Assessment</p>
          <p className="text-body leading-relaxed text-ink">{SPECIFIC.verdict}</p>
        </div>

        <div className="mt-4">
          <p className="eyebrow mb-1.5">What to do</p>
          <p className="text-body leading-relaxed text-ink">{SPECIFIC.action}</p>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 pt-4">
          <div>
            <p className="eyebrow mb-1">Evidence strength</p>
            <p className="tabular flex items-baseline gap-1.5 text-body text-ink">
              {SPECIFIC.before}/10
              <ArrowRight className="size-3 text-ink-subtle" />
              <span className="font-semibold text-positive">{SPECIFIC.after}/10</span>
            </p>
          </div>
          <div>
            <p className="eyebrow mb-1">Modelled score impact</p>
            <p className="tabular text-body font-semibold text-positive">
              {SPECIFIC.points} points
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

function Trail({
  icon: Icon,
  label,
  quote,
  caption,
  tone,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  quote: string;
  caption?: string;
  tone?: "accent";
}) {
  return (
    <div className="mb-3.5">
      <p className="eyebrow mb-1.5 flex items-center gap-1.5">
        <Icon className="size-3" />
        {label}
      </p>
      <blockquote
        className={cn(
          "quiet text-body leading-relaxed text-ink",
          tone === "accent" && "border-accent/45",
        )}
      >
        &ldquo;{quote}&rdquo;
        {caption ? (
          <span className="mt-1 block text-caption text-ink-subtle">{caption}</span>
        ) : null}
      </blockquote>
    </div>
  );
}
