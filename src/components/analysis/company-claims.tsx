"use client";

import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import { useReducedMotion } from "@/components/motion/use-reduced-motion";
import { DURATION, EASE_SNAP } from "@/lib/motion";
import { Badge, FilterPill } from "@/components/ui/primitives";
import type { CompanyClaim } from "@/lib/types";

/**
 * What is known about the company, split by how well it is known.
 *
 * This page was the one part of the analysis with no interaction at all — six
 * stacked cards of read-only text. The reflex fix is to make things expandable,
 * but these claims are single sentences: collapsing them would hide the content
 * and reveal nothing.
 *
 * The interaction this page actually wants is the distinction it already makes.
 * Every claim is labelled `observed` (traceable to public material we can link)
 * or `inferred` (our reading of the listing). That labelling is the product's
 * central honesty commitment, and it was doing nothing but sitting in a badge.
 *
 * Letting a reader isolate "only what is actually sourced" turns it into
 * something they can use — the question "what do you genuinely know about this
 * company?" answered in one click. The counts are on the filters, so choosing
 * `Observed` is an informed choice rather than a gamble, and an empty result
 * says so plainly instead of rendering a blank column.
 */

type Basis = "all" | "observed" | "inferred" | "estimated";

/*
 * The three words the reader actually needs.
 *
 * "Observed" and "Inferred" were the internal field values leaking into the
 * interface. FACT / INFERENCE / ESTIMATE says the same thing in the vocabulary
 * a candidate already reasons in, and makes the middle tier legible: the
 * evidence is real, the conclusion drawn from it is ours.
 */
const BASIS_LABEL: Record<"observed" | "inferred" | "estimated", string> = {
  observed: "Checked",
  inferred: "Our reading",
  estimated: "Rough guess",
};

export interface ClaimGroup {
  title: string;
  claims: CompanyClaim[];
  empty: string;
}

export function CompanyClaims({ groups }: { groups: ClaimGroup[] }) {
  const reduced = useReducedMotion();
  const [basis, setBasis] = React.useState<Basis>("all");

  const all = React.useMemo(() => groups.flatMap((g) => g.claims), [groups]);
  const counts = React.useMemo(
    () => ({
      all: all.length,
      observed: all.filter((c) => c.basis === "observed").length,
      inferred: all.filter((c) => c.basis === "inferred").length,
      estimated: all.filter((c) => c.basis === "estimated").length,
    }),
    [all],
  );

  const matches = (claim: CompanyClaim) => basis === "all" || claim.basis === basis;

  const visible = groups
    .map((g) => ({ ...g, claims: g.claims.filter(matches) }))
    .filter((g) => g.claims.length > 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ["all", "Everything"],
            ["observed", "Checked facts"],
            ["inferred", "Our reading"],
            ["estimated", "Rough guesses"],
          ] as const
        ).map(([key, label]) => {
          return (
            <FilterPill
              key={key}
              active={basis === key}
              count={counts[key]}
              disabled={counts[key] === 0}
              onClick={() => setBasis(key)}
            >
              {label}
            </FilterPill>
          );
        })}
      </div>

      {visible.length === 0 ? (
        <p className="text-body leading-relaxed text-ink-muted">
          Nothing here is {BASIS_LABEL[basis as "observed" | "inferred" | "estimated"].toLowerCase()}-level. Everything we
          know about this employer is under one of the other headings.
        </p>
      ) : (
        <div className="grid gap-2">
          {visible.map((group) => (
            <section key={group.title} className="tile px-5 py-4">
              {/*
                A heading and a divided list, not a card with a bordered header
                bar. Six of those stacked down one column was the densest
                box-on-box composition left in the product.
              */}
              <h3 className="text-body font-semibold text-ink-strong">{group.title}</h3>
              <ul className="mt-3 divide-y divide-line/70">
                <AnimatePresence initial={false}>
                  {group.claims.map((claim) => (
                    <motion.li
                      key={claim.text}
                      layout={reduced ? false : "position"}
                      initial={reduced ? false : { opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={
                        reduced
                          ? { duration: 0 }
                          : { duration: DURATION.fast, ease: EASE_SNAP }
                      }
                      className="flex gap-3 py-3.5"
                    >
                      <Badge
                        tone={claim.basis === "observed" ? "accent" : "outline"}
                        className="mt-0.5 h-fit shrink-0"
                      >
                        {BASIS_LABEL[claim.basis]}
                      </Badge>
                      <div className="min-w-0">
                        <p className="text-body leading-relaxed text-ink">
                          {claim.text}
                        </p>
                        {claim.source ? (
                          <p className="mt-1 text-caption text-ink-subtle">
                            Source: {claim.source}
                          </p>
                        ) : null}
                      </div>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            </section>
          ))}
        </div>
      )}

      {/* Groups with nothing to show at all, stated once rather than as empty
          cards taking up a column each. */}
      {groups
        .filter((g) => g.claims.length === 0)
        .map((g) => (
          <p key={g.title} className="text-caption text-ink-subtle">
            {g.title}: {g.empty}
          </p>
        ))}
    </div>
  );
}
