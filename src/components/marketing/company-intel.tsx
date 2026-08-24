"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { useInViewOnce } from "@/components/motion/use-in-view";
import { cn } from "@/lib/utils";

/**
 * The company intelligence surface.
 *
 * ## What this used to show, and why it had to go
 *
 * A dense left column of counts — "Large technology companies 18/43", "Python
 * 21", "AWS 19" — under the heading *Observed*, beside a table headed **"Your
 * profile vs comparable hires"** with a *Comparable* column. The header read
 * "43 public profiles · 9 sources" and the footnote said "Counts are drawn from
 * public listings and profiles."
 *
 * None of it existed. There is no profile corpus, no sample of 43, no hires
 * data anywhere in this product. The figures were fixed constants in this file,
 * and a source comment described them as "illustrative sample data for this
 * page" — but the page told the visitor they were measurements.
 *
 * Two things were wrong with that, and the second is the serious one:
 *
 *  1. It advertised a capability the product does not have. Someone signing up
 *     for the counts would find the company section derives claims from public
 *     material and the listing, and counts nothing.
 *  2. **It is the exact claim this product refuses to make.** "Comparable
 *     hires" is an assertion about people who were actually hired. The
 *     positioning section on this same page says, in as many words, that the
 *     modelled distribution is *"not real applicants — no product has access to
 *     a company's applicant pool."* The page contradicted itself, and the
 *     invented half was the half being sold.
 *
 * ## What it shows now
 *
 * The two things the product genuinely produces, in the same two columns.
 *
 * Left: claims about the company, each carrying its **basis** — `observed`
 * means traceable to public material we can link, `inferred` means our reading
 * of the listing, and the UI never blurs them. This is the real contract in
 * `lib/research/company.ts`, rendered honestly.
 *
 * Right: the requirement-by-requirement comparison — what the listing asked
 * for, against what the CV evidences, in the listing's own words and the CV's
 * own words. That is the genuinely distinctive thing this product does, and it
 * needs no invented denominator to be impressive.
 *
 * The example is Stripe because Stripe is one of the two companies the research
 * step actually has sourced material for, so nothing here overstates what a
 * reader would get.
 */

/** Claims as `researchCompany` returns them, with their basis carried. */
const CLAIMS = [
  {
    text: "API design is treated as a product surface, not an implementation detail — the public API reference is versioned and unusually detailed.",
    basis: "observed",
    source: "Stripe API reference",
  },
  {
    text: "Correctness is load-bearing: the systems move money, and failure modes are discussed openly in their engineering writing.",
    basis: "observed",
    source: "Stripe engineering blog",
  },
  {
    text: "Production ownership — on-call, incident response, operating what you build — is commonly named in their engineering listings.",
    basis: "inferred",
    source: null,
  },
] as const;

/** The comparison the product actually makes: listing wording vs CV wording. */
const REQUIREMENTS = [
  {
    label: "Distributed systems",
    state: "evidenced",
    detail: "“Rebuilt the payments ledger service, cutting p99 from 840ms to 120ms”",
  },
  {
    label: "Payments domain",
    state: "evidenced",
    detail: "“Owned the payments on-call rotation across four services”",
  },
  {
    label: "AWS",
    state: "claimed",
    detail: "Skills section only — no role bullet demonstrates it",
  },
  {
    label: "Kubernetes",
    state: "missing",
    detail: "No evidence found in the CV",
  },
] as const;

const STATE_STYLE = {
  evidenced: { label: "Evidenced in a role", dot: "bg-positive", text: "text-positive" },
  claimed: { label: "Claimed only", dot: "bg-caution", text: "text-caution" },
  missing: { label: "Not found", dot: "bg-negative", text: "text-negative" },
} as const;

export function CompanyIntel() {
  const reduced = useReducedMotion();
  const [ref, inView] = useInViewOnce<HTMLDivElement>();
  const show = inView || reduced;

  return (
    <div ref={ref} className="glass glass-deep overflow-hidden rounded-2xl">
      {/*
        The header states only what is true: whose listing this is, and how many
        public sources the research step draws on for this company. It used to
        say "43 public profiles · 9 sources", and there were never 43 of
        anything.
      */}
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 bg-raised/50 px-6 py-4">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-lead font-semibold text-ink-strong">Stripe</span>
          <span className="text-body text-ink-muted">
            Senior Software Engineer, Payments Infrastructure
          </span>
        </div>
        <span className="text-caption text-ink-muted">3 public sources</span>
      </div>

      <div className="grid grid-cols-1 divide-y divide-line/60 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:divide-x lg:divide-y-0">
        {/* What we found about the company, and where each claim comes from. */}
        <div className="p-6">
          <p className="eyebrow mb-1">What we found</p>
          <p className="mb-5 text-caption text-ink-subtle">
            Each claim carries its basis
          </p>

          <ul className="space-y-5">
            {CLAIMS.map((claim, index) => (
              <motion.li
                key={claim.source ?? claim.text}
                initial={reduced ? false : { opacity: 0, y: 8 }}
                animate={show ? { opacity: 1, y: 0 } : {}}
                transition={{
                  duration: 0.45,
                  delay: reduced ? 0 : 0.15 + index * 0.09,
                  ease: [0.16, 1, 0.3, 1],
                }}
              >
                <span
                  className={cn(
                    "inline-flex items-center rounded-full px-2 py-0.5 text-meta font-semibold uppercase tracking-wide",
                    claim.basis === "observed"
                      ? "bg-positive/12 text-positive"
                      : "bg-ink/[0.06] text-ink-muted",
                  )}
                >
                  {claim.basis}
                </span>
                <p className="mt-2 text-body leading-relaxed text-ink-muted">
                  {claim.text}
                </p>
                {claim.source ? (
                  <p className="mt-1.5 text-caption text-ink-subtle">
                    Source: {claim.source}
                  </p>
                ) : (
                  <p className="mt-1.5 text-caption text-ink-subtle">
                    Read from the listing, not from a source we can link
                  </p>
                )}
              </motion.li>
            ))}
          </ul>
        </div>

        {/* The comparison that is real: the listing's words against the CV's. */}
        <div className="p-6">
          <p className="eyebrow mb-1">This listing against your CV</p>
          <p className="mb-5 text-caption text-ink-subtle">
            Every requirement, checked line by line
          </p>

          <ul className="divide-y divide-line/60">
            {REQUIREMENTS.map((row, index) => {
              const style = STATE_STYLE[row.state];
              return (
                <motion.li
                  key={row.label}
                  className="py-3.5"
                  initial={reduced ? false : { opacity: 0, y: 8 }}
                  animate={show ? { opacity: 1, y: 0 } : {}}
                  transition={{
                    duration: 0.45,
                    delay: reduced ? 0 : 0.3 + index * 0.08,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-body text-ink">{row.label}</span>
                    <span
                      className={cn(
                        "flex shrink-0 items-center gap-1.5 text-caption font-semibold",
                        style.text,
                      )}
                    >
                      <span
                        className={cn("size-1.5 shrink-0 rounded-full", style.dot)}
                        aria-hidden
                      />
                      {style.label}
                    </span>
                  </div>
                  <p className="mt-1 text-caption leading-relaxed text-ink-subtle">
                    {row.detail}
                  </p>
                </motion.li>
              );
            })}
          </ul>

          <p className="mt-5 pt-4 text-caption leading-relaxed text-ink-subtle">
            Observed claims trace to public material we can link. Anything the
            evidence only suggests is labelled inferred, never presented as fact.
            We hold no data on who a company has hired, and never infer or score
            a protected characteristic.
          </p>
        </div>
      </div>
    </div>
  );
}
