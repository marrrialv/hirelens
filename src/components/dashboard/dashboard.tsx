"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { useReducedMotion } from "@/components/motion/use-reduced-motion";
import {
  ArrowRight,
  ArrowUpRight,
  BriefcaseBusiness,
  CircleCheck,
  FileText,
  Mic,
  Search,
  Star,
  Target,
  TriangleAlert,
  Upload,
  WandSparkles,
  Zap,
} from "lucide-react";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { CompanyMark } from "@/components/ui/company-logo";
import type { CompanyLogo } from "@/lib/company-logo";
import { cn } from "@/lib/utils";
import { LineReveal } from "@/components/motion/text-reveal";
import { Lens, type LensJob } from "@/components/dashboard/lens";
import { JourneySection } from "@/components/dashboard/journey";
import type { Journey } from "@/lib/journey";

/**
 * The dashboard, built to Maria's mockup of 2026-11-12.
 *
 * Every figure on it is read from the account: the four counts, their
 * lines (how each one has grown over the last eight weeks), the latest
 * check and its insights, the next step. Where the mockup showed "CVs
 * uploaded" this shows jobs checked, because an account holds one CV and
 * a count that is always 1 says nothing.
 */

export interface DashStat {
  key: string;
  label: string;
  value: number;
  suffix?: string;
  /** Oldest first. Drawn as the line; never labelled, so never a claim on its own. */
  series: number[];
  trend: string;
  /** True when the trend is a rise, null when there is nothing to compare. */
  up: boolean | null;
}

export interface DashRecent {
  id: string;
  /** The company, for its logo or initial. */
  company: string;
  logo: CompanyLogo | null;
  title: string;
  meta: string;
  score: number;
  insights: { kind: "good" | "warn"; text: string }[];
}

export interface DashNext {
  title: string;
  line: string;
  href: string;
  /** The score now and the ceiling the step reaches, when it is about a score. */
  lift?: { from: number; to: number };
}

const ICONS = {
  checked: FileText,
  matches: BriefcaseBusiness,
  average: Star,
  applications: Zap,
} as const;

const EASE = [0.23, 1, 0.32, 1] as const;

export function Dashboard({
  stats,
  recent,
  next,
  jobs,
  firstName,
  journey,
  improveHref,
}: {
  stats: DashStat[];
  recent: DashRecent | null;
  next: DashNext;
  /** Every job checked, for the lens. */
  jobs: LensJob[];
  firstName: string | null;
  /** Progress, milestones and ideas for today, from the user's own records. */
  journey: Journey;
  improveHref: string;
}) {
  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 sm:px-6 lg:px-8">
      <Hero jobs={jobs} firstName={firstName} />

      <section
        aria-label="Your numbers"
        className="stagger mt-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4"
      >
        {stats.map((stat, index) => (
          <StatCard key={stat.key} stat={stat} index={index} />
        ))}
      </section>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.42fr)_minmax(0,1fr)]">
        <RecentAnalysis recent={recent} />
        <div className="grid min-w-0 grid-cols-1 gap-4">
          <NextStep next={next} />
          <QuickActions improveHref={improveHref} />
        </div>
      </div>

      <JourneySection journey={journey} />
    </div>
  );
}

/* --------------------------------------------------------------- Hero --- */

function Hero({ jobs, firstName }: { jobs: LensJob[]; firstName: string | null }) {
  const reduced = useReducedMotion();
  /* Always the same props, so the first client render matches the server's;
     with reduced motion the app's MotionConfig drops the rise and keeps the
     fade. Returning {} for reduced motion once left this line at opacity 0:
     the server had already sent the starting style, and nothing animated it. */
  const rise = (i: number) => ({
    initial: { opacity: 0, transform: "translateY(14px)" },
    animate: { opacity: 1, transform: "translateY(0px)" },
    transition: reduced ? { duration: 0.2 } : { duration: 0.6, ease: EASE, delay: 0.06 * i },
  });

  return (
    <section className="relative grid grid-cols-1 items-center gap-6 pb-4 pt-2 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:gap-8 lg:pt-2">
      <div className="min-w-0">
        <motion.p
          {...rise(0)}
          className="mb-5 text-[0.75rem] font-semibold uppercase tracking-[0.16em] text-ink-subtle"
        >
          {firstName ? `Welcome back, ${firstName}` : "Welcome back"}
        </motion.p>
        {/* Each line rises from behind its own baseline; the gradient words
            travel with their line rather than being cut word by word. */}
        <h1 className="text-balance text-[2.75rem] font-bold leading-[1.02] tracking-[-0.045em] text-ink-strong sm:text-[3.25rem] lg:text-[3.5rem]">
          <LineReveal index={0}>Your career,</LineReveal>
          <br />
          <LineReveal index={1}>
            with a <span className="app-gradient-text">clearer direction.</span>
          </LineReveal>
        </h1>
        <motion.p
          {...rise(2)}
          className="mt-5 max-w-[34rem] text-[1.0625rem] leading-relaxed text-ink-muted"
        >
          Analyse your CV, understand your fit, and get personal recommendations
          to land your next opportunity.
        </motion.p>
        <motion.div {...rise(3)} className="mt-7 flex flex-wrap gap-3">
          <Link
            href="/profile"
            className="app-gradient focus-ring pressable inline-flex h-12 items-center gap-2 rounded-full px-6 text-body font-semibold text-on-accent shadow-float"
          >
            <Upload className="size-[18px]" aria-hidden />
            Upload your CV
          </Link>
          <Link
            href="/analyze"
            className="focus-ring pressable inline-flex h-12 items-center gap-2 rounded-full bg-surface px-6 text-body font-semibold text-ink-strong shadow-card ring-1 ring-line"
          >
            <Search className="size-[18px]" aria-hidden />
            Add a job description
          </Link>
        </motion.div>
      </div>

      <div className="min-w-0">
        <Lens jobs={jobs} />
        <p className="mx-auto -mt-2 max-w-[440px] text-center text-caption text-ink-subtle">
          {jobs.length
            ? `Every job you have checked, at its match. Open one from the dial.`
            : "Check a job and it appears on the dial, at its match."}
        </p>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------- Stats --- */

/**
 * A figure, the way a finance dashboard sets one: a quiet uppercase label,
 * the number large and tight, what changed this month, and the figure's
 * last eight weeks as a filled line along the card's floor.
 */
function StatCard({ stat, index }: { stat: DashStat; index: number }) {
  const Icon = ICONS[stat.key as keyof typeof ICONS] ?? FileText;
  return (
    <div className="app-card relative flex min-w-0 flex-col overflow-hidden">
      <div className="p-4 pb-0 sm:p-5 sm:pb-0">
        <div className="flex items-center gap-2.5">
          <span className="hidden size-8 shrink-0 place-items-center rounded-[10px] bg-accent-soft text-accent ring-1 ring-[hsl(219_97%_47%/0.12)] min-[440px]:grid">
            <Icon className="size-4" aria-hidden />
          </span>
          <p className="min-w-0 truncate text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-ink-subtle sm:tracking-[0.12em]">
            {stat.label}
          </p>
        </div>
        <p className="mt-4 text-[2rem] font-semibold leading-none tracking-[-0.045em] text-ink-strong sm:text-[2.375rem]">
          <AnimatedNumber value={stat.value} />
          {stat.suffix ? <span className="text-[0.6em] tracking-[-0.02em] text-ink-muted">{stat.suffix}</span> : null}
        </p>
        <p
          className={cn(
            "mt-2.5 inline-flex max-w-full items-center gap-1 text-[0.8125rem] font-medium",
            stat.up
              ? "rounded-full bg-[hsl(152_60%_94%)] px-2 py-0.5 text-[hsl(158_70%_26%)]"
              : "text-ink-subtle",
          )}
        >
          {stat.up ? <ArrowUpRight className="size-3.5 shrink-0" aria-hidden /> : null}
          <span className="truncate">{stat.trend}</span>
        </p>
      </div>
      <AreaLine values={stat.series} id={stat.key} shade={SHADES[index % SHADES.length]} />
    </div>
  );
}

/* One colour family, the logo's blue: the four lines are shades of it. */
const SHADES = [
  ["hsl(219 97% 47%)", "hsl(216 95% 62%)"],
  ["hsl(214 92% 50%)", "hsl(212 95% 66%)"],
  ["hsl(222 85% 50%)", "hsl(219 92% 68%)"],
  ["hsl(208 90% 44%)", "hsl(206 92% 62%)"],
] as const;

/**
 * The shape of a figure over time, with no axis and no labels — never a
 * claim on its own. Filled down to the card's edge, and wiped in from the
 * left when the card arrives.
 */
function AreaLine({
  values,
  id,
  shade,
}: {
  values: number[];
  id: string;
  shade: readonly [string, string];
}) {
  const W = 200;
  const H = 56;
  const pts = values.length > 1 ? values : [values[0] ?? 0, values[0] ?? 0];
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const span = max - min || 1;
  const xy = pts.map((v, i) => [
    (i / (pts.length - 1)) * W,
    max === min ? H * 0.6 : H - 6 - ((v - min) / span) * (H - 18),
  ]);
  /* Catmull-Rom through the points, as cubic Béziers: smooth, and it
     passes through every value rather than near it. */
  let d = `M${xy[0][0]},${xy[0][1].toFixed(1)}`;
  for (let i = 0; i < xy.length - 1; i++) {
    const p0 = xy[i - 1] ?? xy[i];
    const p1 = xy[i];
    const p2 = xy[i + 1];
    const p3 = xy[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  const area = `${d} L${W},${H} L0,${H} Z`;
  const gid = `area-${id}`;
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      className="stat-area mt-4 block h-14 w-full"
    >
      <defs>
        <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={shade[1]} stopOpacity="0.32" />
          <stop offset="1" stopColor={shade[1]} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gid})`} />
      <path
        d={d}
        fill="none"
        stroke={shade[0]}
        strokeWidth={2}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/* ------------------------------------------------------ Recent check --- */

function MatchRing({ score }: { score: number }) {
  const reduced = useReducedMotion();
  const tone =
    score >= 70
      ? "hsl(160 72% 40%)"
      : score >= 50
        ? "hsl(36 95% 50%)"
        : "hsl(4 80% 56%)";
  const r = 52;
  return (
    <div className="relative grid size-[132px] place-items-center">
      <svg
        viewBox="0 0 120 120"
        className="absolute inset-0 -rotate-90"
        aria-hidden
      >
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          stroke="hsl(var(--sunken))"
          strokeWidth="11"
        />
        <motion.circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          stroke={tone}
          strokeWidth="11"
          strokeLinecap="round"
          initial={reduced ? false : { pathLength: 0 }}
          whileInView={{ pathLength: score / 100 }}
          viewport={{ once: true, amount: 0.5 }}
          transition={{ duration: 1.2, ease: EASE }}
        />
      </svg>
      <p className="text-[1.75rem] font-bold tracking-[-0.03em] text-ink-strong">
        <AnimatedNumber value={score} />%
      </p>
    </div>
  );
}

function scorePill(score: number) {
  if (score >= 70) return "bg-[hsl(152_60%_93%)] text-[hsl(156_70%_26%)]";
  if (score >= 50) return "bg-[hsl(38_100%_92%)] text-[hsl(30_80%_30%)]";
  return "bg-[hsl(4_90%_95%)] text-[hsl(4_70%_40%)]";
}

function RecentAnalysis({ recent }: { recent: DashRecent | null }) {
  return (
    <section className="app-card p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[1.1875rem] font-semibold tracking-[-0.015em] text-ink-strong">
          Recent analysis
        </h2>
        <Link
          href="/applications"
          className="focus-ring group inline-flex items-center gap-1 rounded-lg text-caption font-semibold text-ink-strong"
        >
          View all
          <ArrowRight
            className="size-3.5 transition-transform duration-200 [@media(hover:hover)]:group-hover:translate-x-0.5"
            aria-hidden
          />
        </Link>
      </div>

      {recent ? (
        <>
          <div className="mt-5 flex items-center gap-3.5 rounded-2xl border border-line p-3.5">
            <CompanyMark name={recent.company} logo={recent.logo} size={48} className="shadow-card" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-body font-semibold text-ink-strong">
                {recent.title}
              </p>
              <p className="truncate text-caption text-ink-muted">
                {recent.meta}
              </p>
            </div>
            <span
              className={cn(
                "shrink-0 rounded-xl px-3 py-1.5 text-body font-bold",
                scorePill(recent.score),
              )}
            >
              <AnimatedNumber value={recent.score} />%
            </span>
          </div>

          <div className="mt-5 grid grid-cols-1 items-center gap-6 sm:grid-cols-[auto_minmax(0,1fr)]">
            <div className="flex flex-col items-center gap-2 sm:border-r sm:border-line sm:pr-8">
              <MatchRing score={recent.score} />
              <p className="text-caption font-medium text-ink-muted">
                Evidence coverage
              </p>
            </div>
            <div className="min-w-0">
              <h3 className="text-body font-semibold text-ink-strong">
                Key insights
              </h3>
              <ul className="mt-3 space-y-2.5">
                {recent.insights.map((insight, i) => (
                  <motion.li
                    key={i}
                    initial={{ opacity: 0, transform: "translateX(-8px)" }}
                    whileInView={{ opacity: 1, transform: "translateX(0px)" }}
                    viewport={{ once: true }}
                    transition={{
                      duration: 0.4,
                      ease: EASE,
                      delay: 0.2 + i * 0.08,
                    }}
                    className="flex items-start gap-2.5 text-caption text-ink"
                  >
                    {insight.kind === "good" ? (
                      <CircleCheck
                        className="mt-0.5 size-4 shrink-0 text-[hsl(160_70%_38%)]"
                        aria-hidden
                      />
                    ) : (
                      <TriangleAlert
                        className="mt-0.5 size-4 shrink-0 text-[hsl(36_95%_48%)]"
                        aria-hidden
                      />
                    )}
                    {insight.text}
                  </motion.li>
                ))}
              </ul>
              <div className="mt-5 flex justify-end">
                <Link
                  href={`/analysis/${recent.id}`}
                  className="focus-ring pressable group inline-flex h-10 items-center gap-2 rounded-full bg-ink-strong px-5 text-caption font-semibold text-surface"
                >
                  View full analysis
                  <ArrowRight
                    className="size-3.5 transition-transform duration-200 [@media(hover:hover)]:group-hover:translate-x-0.5"
                    aria-hidden
                  />
                </Link>
              </div>
            </div>
          </div>
        </>
      ) : (
        <div className="mt-6 grid place-items-center rounded-2xl border-2 border-dashed border-line px-6 py-12 text-center">
          <p className="text-body font-semibold text-ink-strong">
            No jobs checked yet
          </p>
          <p className="mt-1 max-w-sm text-caption text-ink-muted">
            Paste a job ad and see how well your CV fits it, in about two
            minutes.
          </p>
          <Link
            href="/analyze"
            className="app-gradient focus-ring pressable mt-5 inline-flex h-10 items-center gap-2 rounded-full px-5 text-caption font-semibold text-on-accent"
          >
            Check a job
          </Link>
        </div>
      )}
    </section>
  );
}

/* ---------------------------------------------------------- Next step --- */

function NextStep({ next }: { next: DashNext }) {
  return (
    <section className="app-card relative overflow-hidden p-5 sm:p-6">
      <h2 className="flex items-center gap-2.5 text-[1.1875rem] font-semibold tracking-[-0.015em] text-ink-strong">
        <span className="grid size-9 place-items-center rounded-full bg-accent-soft text-accent">
          <Target className="size-[18px]" aria-hidden />
        </span>
        Your next step
      </h2>
      <div
        className={cn(
          "mt-3 grid grid-cols-1 gap-5",
          next.lift && "sm:grid-cols-[minmax(0,1fr)_minmax(0,11.5rem)] sm:items-center",
        )}
      >
        <div className="min-w-0">
          <p className="text-body font-semibold leading-snug text-ink-strong">{next.title}</p>
          <p className="mt-1 line-clamp-4 text-caption leading-relaxed text-ink-muted">{next.line}</p>
          <Link
            href={next.href}
            className="focus-ring pressable group mt-4 inline-flex h-10 items-center gap-2 rounded-xl bg-accent-soft px-4 text-caption font-semibold text-accent ring-1 ring-accent/15"
          >
            Get started
            <ArrowRight
              className="size-3.5 transition-transform duration-200 [@media(hover:hover)]:group-hover:translate-x-0.5"
              aria-hidden
            />
          </Link>
        </div>
        {next.lift ? <ScoreLift from={next.lift.from} to={next.lift.to} /> : null}
      </div>
    </section>
  );
}

/**
 * What the next step is worth, drawn: the match now, and where the fixes
 * take it. The bar fills to today's score, then the part you can win back
 * extends from its end in green — the same two figures as the sentence
 * beside it ("win back 7 points"), and the same ceiling the analysis shows.
 *
 * It replaced a tilted checklist that ticked itself off: decoration that
 * said nothing about this step.
 */
function ScoreLift({ from, to }: { from: number; to: number }) {
  const gain = Math.max(0, to - from);
  return (
    <div
      role="img"
      aria-label={`From ${from}% to ${to}% if you make these changes: ${gain} points`}
      className="rounded-2xl border border-line bg-[hsl(220_40%_98.5%)] p-4 dark:bg-surface"
    >
      <div className="flex items-end justify-between gap-2" aria-hidden>
        <div>
          <p className="text-[0.625rem] font-semibold uppercase tracking-[0.14em] text-ink-subtle">Now</p>
          <p className="mt-1 text-[1.5rem] font-semibold leading-none tracking-[-0.04em] text-ink-strong">
            {from}
            <span className="text-[0.6em] text-ink-muted">%</span>
          </p>
        </div>
        <ArrowRight className="mb-1 size-4 text-ink-subtle" aria-hidden />
        <div className="text-right">
          <p className="text-[0.625rem] font-semibold uppercase tracking-[0.14em] text-ink-subtle">After</p>
          <p className="lift-after mt-1 text-[1.5rem] font-semibold leading-none tracking-[-0.04em] text-[hsl(158_70%_30%)]">
            {to}
            <span className="text-[0.6em]">%</span>
          </p>
        </div>
      </div>
      <div aria-hidden className="relative mt-3.5 h-2.5 overflow-hidden rounded-full bg-sunken">
        <span className="lift-now absolute inset-y-0 left-0 rounded-l-full bg-accent-fill" style={{ width: `${from}%` }} />
        <span
          className="lift-gain absolute inset-y-0 rounded-r-full bg-[hsl(158_64%_42%)]"
          style={{ left: `${from}%`, width: `${gain}%` }}
        />
      </div>
      <p aria-hidden className="lift-after mt-2.5 text-[0.75rem] font-semibold text-[hsl(158_70%_28%)]">
        +{gain} {gain === 1 ? "point" : "points"} to win back
      </p>
    </div>
  );
}

/* ------------------------------------------------------ Quick actions --- */

function QuickActions({ improveHref }: { improveHref: string }) {
  const actions = [
    { href: "/interview", label: "Practise interview", icon: Mic },
    { href: "/inbox", label: "Find jobs", icon: BriefcaseBusiness },
    { href: improveHref, label: "Improve CV", icon: WandSparkles },
  ];
  return (
    <section className="app-card p-5 sm:p-6">
      <h2 className="flex items-center gap-2 text-[1.1875rem] font-semibold tracking-[-0.015em] text-ink-strong">
        <Zap className="size-5 text-accent" aria-hidden />
        Quick actions
      </h2>
      <div className="mt-4 grid grid-cols-1 gap-2.5 min-[420px]:grid-cols-3">
        {actions.map(({ href, label, icon: Icon }) => (
          <Link
            key={label}
            href={href}
            className="focus-ring pressable group flex h-12 items-center justify-center gap-2 rounded-xl border border-line bg-surface px-3 text-caption font-semibold text-ink-strong transition-[border-color,background-color] duration-200 [@media(hover:hover)]:hover:border-accent/40 [@media(hover:hover)]:hover:bg-accent-soft"
          >
            <Icon
              className="size-4 text-ink-muted transition-colors group-hover:text-accent"
              aria-hidden
            />
            {label}
          </Link>
        ))}
      </div>
    </section>
  );
}
