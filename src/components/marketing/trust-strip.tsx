import * as React from "react";
import { Reveal } from "@/components/motion/reveal";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { BrandIcon } from "./brand-icon";

/**
 * The credibility strip.
 *
 * Five figures, each one measured in this repository and each one with the
 * measurement named under it; a row of the things the product is built on,
 * with their marks; three refusals with the file they live in. This is the
 * section a stranger reads to decide whether the page is describing a real
 * product. It is, and every claim on it can be checked.
 *
 * The number counts up on arrival — the one place on the page a counter is
 * honest, because the value it lands on was measured.
 */

const FIGURES: { value: number; label: string; note: string }[] = [
  { value: 210, label: "sample analyses re-checked on every change", note: "21 listings × 10 CVs" },
  { value: 7, label: "parts to every score", note: "each weighted, each shown" },
  { value: 27, label: "industries recognised", note: "from the listing and the CV alike" },
  { value: 0, label: "numbers written by AI", note: "the score is added up, not guessed" },
  { value: 1, label: "click to delete everything", note: "account, CV, every analysis" },
];

const STACK: { icon: string; label: string; role: string }[] = [
  { icon: "anthropic-icon", label: "Claude", role: "wording, never numbers" },
  { icon: "nextjs-icon", label: "Next.js", role: "the app" },
  { icon: "postgresql", label: "Postgres", role: "your data" },
  { icon: "vercel-icon", label: "Vercel", role: "hosting" },
  { icon: "resend-icon", label: "Resend", role: "reset emails only" },
  { icon: "google-calendar", label: "Google Calendar", role: "interviews, read-only" },
];

const REFUSALS: { title: string; where: string }[] = [
  { title: "Never lets AI write the score.", where: "lib/scoring/engine.ts" },
  { title: "Never invents a fact about you.", where: "lib/analysis/rewrite.ts" },
  { title: "Never sells, shares or trains on your CV.", where: "privacy policy" },
];

export function TrustStrip() {
  return (
    <section id="trust" className="relative scroll-mt-16 py-20 lg:py-28">
      <div className="container">
        <Reveal>
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow mb-4">Checked, not claimed</p>
            <h2 className="display-lg text-balance text-section text-ink-strong">
              Numbers you can go and count.
            </h2>
          </div>
        </Reveal>

        <ul className="mt-12 grid grid-cols-2 gap-px overflow-hidden rounded-3xl bg-line/60 sm:grid-cols-3 lg:grid-cols-5">
          {FIGURES.map((figure, index) => (
            <li key={figure.label} className="bg-surface">
              <Reveal delay={index * 0.05} className="h-full">
                <div className="flex h-full flex-col p-6 sm:p-7">
                  <p className="tabular display-lg text-figure-sm leading-none text-ink-strong">
                    <AnimatedNumber value={figure.value} />
                  </p>
                  <p className="mt-3 text-body font-semibold leading-snug text-ink-strong">{figure.label}</p>
                  <p className="mt-1 text-caption leading-snug text-ink-muted">{figure.note}</p>
                </div>
              </Reveal>
            </li>
          ))}
        </ul>

        <div className="mt-14 grid gap-10 lg:grid-cols-2 lg:gap-16">
          <Reveal delay={0.1}>
            <p className="microlabel text-ink-subtle">Runs on</p>
            <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {STACK.map((item) => (
                <li key={item.label} className="flex items-center gap-3 rounded-2xl bg-surface p-3 shadow-card ring-1 ring-ink/[0.04]">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-raised">
                    <BrandIcon name={item.icon} className="size-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-caption font-semibold text-ink-strong">{item.label}</span>
                    <span className="block text-caption leading-snug text-ink-subtle">{item.role}</span>
                  </span>
                </li>
              ))}
            </ul>
          </Reveal>

          <Reveal delay={0.16}>
            <p className="microlabel text-ink-subtle">Refuses to</p>
            <ul className="mt-4 divide-y divide-line/70">
              {REFUSALS.map((refusal) => (
                <li key={refusal.title} className="flex items-baseline justify-between gap-4 py-3">
                  <span className="text-body font-semibold text-ink-strong">{refusal.title}</span>
                  <code className="shrink-0 rounded-md bg-raised px-1.5 py-0.5 font-mono text-[12px] text-ink-muted">{refusal.where}</code>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
