"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, Check, FileText, Minus, TrendingUp, X } from "lucide-react";
import { Badge } from "@/components/ui/primitives";
import { DURATION, EASE_OUT } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * The four artefacts shown alongside the scroll narrative.
 *
 * Each is a real fragment of the product at the corresponding stage — same
 * type scale, same colour semantics, same copy — so the story on the landing
 * page is a description of what happens, not an illustration of it.
 */

function Panel({
  children,
  label,
  className,
}: {
  children: React.ReactNode;
  label: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex h-full flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-raised",
        className,
      )}
      role="img"
      aria-label={label}
    >
      {children}
    </div>
  );
}

function PanelHeader({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 bg-raised px-4 py-2.5">
      <span className="size-2 rounded-full bg-line-strong" />
      <span className="text-caption text-ink-subtle">{children}</span>
    </div>
  );
}

/* ------------------------------------------------------------ 1. Parse --- */

const DETECTED = [
  "Python",
  "PostgreSQL",
  "AWS",
  "Distributed systems",
  "Kafka",
  "Payments",
  "Kubernetes",
  "Go",
];

export function ParsePanel() {
  const reduced = useReducedMotion();

  return (
    <Panel label="A CV being parsed into structured skills and roles">
      <PanelHeader>alex-morgan-cv.pdf</PanelHeader>
      <div className="flex-1 p-5">
        <div className="flex items-center gap-3 rounded-lg border border-line bg-raised p-3">
          <div className="grid size-8 shrink-0 place-items-center rounded bg-surface">
            <FileText className="size-4 text-ink-muted" />
          </div>
          <div className="min-w-0">
            <p className="text-body font-semibold text-ink-strong">
              6.8 years · 3 roles
            </p>
            <p className="text-caption text-ink-subtle">
              11 achievement lines · 45% quantified
            </p>
          </div>
          <Check className="ml-auto size-4 shrink-0 text-positive" strokeWidth={2.5} />
        </div>

        <p className="eyebrow mb-2.5 mt-5">Skills detected</p>
        <div className="flex flex-wrap gap-1.5">
          {DETECTED.map((skill, index) => (
            <motion.span
              key={skill}
              initial={reduced ? false : { opacity: 0, scale: 0.9 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{
                duration: DURATION.base,
                ease: EASE_OUT,
                delay: reduced ? 0 : index * 0.05,
              }}
            >
              <Badge tone="neutral">{skill}</Badge>
            </motion.span>
          ))}
        </div>
      </div>
    </Panel>
  );
}

/* --------------------------------------------------------- 2. Job parse --- */

const REQUIREMENTS = [
  { label: "Distributed systems", required: true },
  { label: "Python", required: true },
  { label: "System design", required: true },
  { label: "PostgreSQL", required: true },
  { label: "Kubernetes", required: false },
  { label: "Kafka", required: false },
];

export function ListingPanel() {
  const reduced = useReducedMotion();

  return (
    <Panel label="A job listing broken into required and preferred requirements">
      <PanelHeader>Senior Software Engineer · Stripe</PanelHeader>
      <div className="flex-1 p-5">
        <p className="eyebrow mb-3">Requirements extracted</p>
        <ul className="space-y-2">
          {REQUIREMENTS.map((requirement, index) => (
            <motion.li
              key={requirement.label}
              initial={reduced ? false : { opacity: 0, x: -8 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{
                duration: DURATION.base,
                ease: EASE_OUT,
                delay: reduced ? 0 : index * 0.06,
              }}
              className="flex items-center justify-between gap-3 border-b border-line pb-2 last:border-0"
            >
              <span className="text-body text-ink">{requirement.label}</span>
              <span
                className={cn(
                  "text-caption",
                  requirement.required ? "text-ink-strong" : "text-ink-subtle",
                )}
              >
                {requirement.required ? "Required" : "Preferred"}
              </span>
            </motion.li>
          ))}
        </ul>
      </div>
    </Panel>
  );
}

/* ------------------------------------------------------------ 3. Score --- */

const DIMENSION_ROWS = [
  { label: "Skills", value: 53, weight: "30%" },
  { label: "Relevant experience", value: 91, weight: "25%" },
  { label: "Responsibility match", value: 48, weight: "15%" },
  { label: "Seniority", value: 100, weight: "10%" },
  { label: "Industry / domain", value: 100, weight: "10%" },
];

export function ScorePanel() {
  const reduced = useReducedMotion();

  return (
    <Panel label="A competitiveness score broken down by weighted dimension">
      <PanelHeader>Application competitiveness</PanelHeader>
      <div className="flex-1 p-5">
        <div className="flex items-baseline gap-2">
          <span className="tabular display text-display leading-none text-ink-strong">
            74
          </span>
          <span className="tabular text-lead text-ink-subtle">/100</span>
          <Badge tone="neutral" className="ml-auto">
            Competitive
          </Badge>
        </div>

        <div className="mt-6 space-y-2.5">
          {DIMENSION_ROWS.map((row, index) => (
            <div key={row.label} className="flex items-center gap-3">
              <span className="w-32 shrink-0 truncate text-caption text-ink-muted">
                {row.label}
              </span>
              <span className="tabular w-8 shrink-0 text-meta text-ink-subtle">
                {row.weight}
              </span>
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
                <motion.span
                  className={cn(
                    "block h-full rounded-full",
                    row.value >= 75
                      ? "bg-positive"
                      : row.value >= 55
                        ? "bg-ink-strong"
                        : "bg-caution",
                  )}
                  initial={{ width: reduced ? `${row.value}%` : 0 }}
                  whileInView={{ width: `${row.value}%` }}
                  viewport={{ once: true }}
                  transition={{
                    duration: DURATION.deliberate,
                    ease: EASE_OUT,
                    delay: reduced ? 0 : index * 0.08,
                  }}
                />
              </span>
              <span className="tabular w-6 shrink-0 text-right text-caption text-ink-strong">
                {row.value}
              </span>
            </div>
          ))}
        </div>
      </div>
    </Panel>
  );
}

/* ---------------------------------------------------------- 4. Improve --- */

const MATCHES = [
  { label: "Performance engineering", state: "strong" as const },
  { label: "AWS", state: "claimed" as const },
  { label: "System design", state: "missing" as const },
];

export function ImprovePanel() {
  const reduced = useReducedMotion();

  return (
    <Panel label="Ranked improvements with their modelled score impact">
      <PanelHeader>Improve your position</PanelHeader>
      <div className="flex-1 p-5">
        <ul className="space-y-2">
          {MATCHES.map((match, index) => {
            const config = {
              strong: { Icon: Check, tone: "text-positive", label: "Strong" },
              claimed: { Icon: Minus, tone: "text-caution", label: "Needs evidence" },
              missing: { Icon: X, tone: "text-negative", label: "Missing" },
            }[match.state];

            return (
              <motion.li
                key={match.label}
                initial={reduced ? false : { opacity: 0, y: 6 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{
                  duration: DURATION.base,
                  ease: EASE_OUT,
                  delay: reduced ? 0 : index * 0.08,
                }}
                className="flex items-center gap-2.5"
              >
                <config.Icon
                  className={cn("size-3.5 shrink-0", config.tone)}
                  strokeWidth={2.5}
                />
                <span className="text-body text-ink">{match.label}</span>
                <span className="ml-auto text-caption text-ink-subtle">
                  {config.label}
                </span>
              </motion.li>
            );
          })}
        </ul>

        <motion.div
          initial={reduced ? false : { opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: DURATION.slow, ease: EASE_OUT, delay: reduced ? 0 : 0.3 }}
          className="quiet mt-5"
        >
          <p className="eyebrow mb-1.5">Highest impact</p>
          <p className="text-body font-semibold text-ink-strong">
            Surface your AWS experience in a role, not a list
          </p>
          <div className="mt-3 flex items-center gap-2">
            <span className="tabular text-body text-ink-subtle">74</span>
            <ArrowRight className="size-3 text-ink-subtle" />
            <span className="tabular text-lead font-semibold text-positive">80</span>
            <span className="ml-auto flex items-center gap-1 rounded-full bg-positive-soft px-2 py-0.5 text-positive">
              <TrendingUp className="size-3" strokeWidth={2.5} />
              <span className="tabular text-caption font-semibold">+6</span>
            </span>
          </div>
        </motion.div>
      </div>
    </Panel>
  );
}
