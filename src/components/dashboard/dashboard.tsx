"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { useReducedMotion } from "@/components/motion/use-reduced-motion";
import {
  ArrowRight,
  ArrowUpRight,
  BriefcaseBusiness,
  Check,
  CircleCheck,
  FileText,
  Mic,
  Search,
  Star,
  Target,
  TrendingUp,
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
  tone: "lavender" | "mint" | "peach" | "amber";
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
}

const TONES = {
  lavender: {
    chip: "bg-[hsl(250_100%_96%)] text-[hsl(250_70%_55%)]",
    line: ["hsl(250 95% 78%)", "hsl(258 80% 62%)"],
  },
  mint: {
    chip: "bg-[hsl(158_60%_93%)] text-[hsl(160_70%_32%)]",
    line: ["hsl(165 70% 72%)", "hsl(165 75% 40%)"],
  },
  peach: {
    chip: "bg-[hsl(32_100%_94%)] text-[hsl(30_90%_45%)]",
    line: ["hsl(260 90% 80%)", "hsl(252 80% 62%)"],
  },
  amber: {
    chip: "bg-[hsl(38_100%_93%)] text-[hsl(32_95%_44%)]",
    line: ["hsl(36 100% 78%)", "hsl(28 95% 58%)"],
  },
} as const;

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
  bestScore,
  improveHref,
}: {
  stats: DashStat[];
  recent: DashRecent | null;
  next: DashNext;
  bestScore: number | null;
  improveHref: string;
}) {
  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 sm:px-6 lg:px-8">
      <Hero bestScore={bestScore} />

      <section
        aria-label="Your numbers"
        className="stagger mt-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4"
      >
        {stats.map((stat) => (
          <StatCard key={stat.key} stat={stat} />
        ))}
      </section>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.42fr)_minmax(0,1fr)]">
        <RecentAnalysis recent={recent} />
        <div className="grid min-w-0 grid-cols-1 gap-4">
          <NextStep next={next} />
          <QuickActions improveHref={improveHref} />
        </div>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- Hero --- */

function Hero({ bestScore }: { bestScore: number | null }) {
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
    <section className="relative grid grid-cols-1 items-center gap-8 pb-2 pt-2 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:pt-4">
      <div className="min-w-0">
        {/* Each line rises from behind its own baseline; the gradient words
            travel with their line rather than being cut word by word. */}
        <h1 className="text-balance text-[2.5rem] font-bold leading-[1.04] tracking-[-0.035em] text-ink-strong sm:text-[3.25rem] lg:text-[3.5rem]">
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

      <HeroArt bestScore={bestScore} />
    </section>
  );
}

/** The CV on a pool of light, with its best match floating beside it. */
/**
 * The CV on a pool of light, with its best match floating beside it.
 *
 * The layers sit at different depths: as the pointer moves over the hero
 * they shift by different amounts, so the picture has depth without
 * anything spinning. Moved with the `translate` property, so the floating
 * drift (a transform) carries on underneath.
 */
function HeroArt({ bestScore }: { bestScore: number | null }) {
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const el = ref.current;
    const hero = el?.closest("section");
    if (!el || !hero) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const onMove = (event: PointerEvent) => {
      const box = hero.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width - 0.5;
      const y = (event.clientY - box.top) / box.height - 0.5;
      if (frame) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        el.style.setProperty("--px", x.toFixed(3));
        el.style.setProperty("--py", y.toFixed(3));
      });
    };
    const onLeave = () => {
      el.style.setProperty("--px", "0");
      el.style.setProperty("--py", "0");
    };
    hero.addEventListener("pointermove", onMove);
    hero.addEventListener("pointerleave", onLeave);
    return () => {
      hero.removeEventListener("pointermove", onMove);
      hero.removeEventListener("pointerleave", onLeave);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  const depth = (n: number) =>
    ({
      translate: `calc(var(--px, 0) * ${n}px) calc(var(--py, 0) * ${n}px)`,
      transition: "translate 900ms cubic-bezier(0.16, 1, 0.3, 1)",
    }) as React.CSSProperties;

  return (
    <div
      ref={ref}
      aria-hidden
      className="relative mx-auto hidden h-[330px] w-full max-w-[460px] md:block"
    >
      {/* The pool: two blurred shapes that drift. */}
      <span style={depth(10)} className="float absolute left-[8%] top-[6%] size-[290px] rounded-[42%_58%_55%_45%] bg-[radial-gradient(circle_at_35%_35%,hsl(220_100%_80%),hsl(246_90%_70%)_55%,hsl(268_80%_80%))] opacity-80 blur-[2px]" />
      <span style={depth(-16)} className="float-b absolute bottom-0 right-[2%] size-40 rounded-full bg-[hsl(330_90%_88%)] opacity-60 blur-2xl" />

      {/* The CV. */}
      <div style={depth(20)} className="float absolute left-[30%] top-[2%]">
        <div className="h-[300px] w-[230px] rotate-[8deg] rounded-[1.4rem] border border-white/70 bg-white/80 p-5 shadow-[0_30px_60px_-24px_hsl(245_60%_40%/0.45)] backdrop-blur-md">
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-full bg-[hsl(228_60%_88%)]">
              <span className="mt-2 size-5 rounded-t-full bg-[hsl(228_45%_62%)]" />
            </span>
            <span className="flex-1 space-y-2">
              <span className="block h-2.5 w-4/5 rounded-full bg-[hsl(230_40%_86%)]" />
              <span className="block h-2 w-3/5 rounded-full bg-[hsl(230_40%_90%)]" />
            </span>
          </div>
          {[92, 70, 84, 58, 88, 66, 78, 52].map((w, i) => (
            <span
              key={i}
              className={cn(
                "block h-2 rounded-full bg-[hsl(230_40%_90%)]",
                i % 3 === 0 ? "mt-5" : "mt-2.5",
              )}
              style={{ width: `${w}%` }}
            />
          ))}
        </div>
      </div>

      {/* The best match. */}
      {bestScore !== null ? (
        <div style={depth(34)} className="float-b absolute right-0 top-[30%] w-[150px] rounded-2xl border border-white/80 bg-white/90 p-3.5 shadow-[0_20px_40px_-18px_hsl(245_60%_40%/0.45)] backdrop-blur-md">
          {/* The card is white in both themes, so its words are dark in both. */}
          <p className="text-[1.75rem] font-bold leading-none tracking-[-0.03em] text-[hsl(232_47%_12%)]">
            {bestScore}%
          </p>
          <div className="mt-1 flex items-end justify-between">
            <p className="text-caption text-[hsl(230_13%_38%)]">Best match</p>
            <TrendingUp className="size-6 text-[hsl(160_70%_40%)]" />
          </div>
        </div>
      ) : null}
    </div>
  );
}

/* -------------------------------------------------------------- Stats --- */

function StatCard({ stat }: { stat: DashStat }) {
  const tone = TONES[stat.tone];
  const Icon = ICONS[stat.key as keyof typeof ICONS] ?? FileText;
  return (
    <div className="app-card group relative min-w-0 overflow-hidden p-4 transition-[transform,box-shadow] duration-300 ease-out [@media(hover:hover)]:hover:-translate-y-1 [@media(hover:hover)]:hover:shadow-float sm:p-5">
      {/* On a phone the card is half the screen wide, so the line sits up
          beside the icon and the label below gets the whole width. From
          `sm` it sits beside the number, as in the mockup. */}
      <div className="flex items-center justify-between gap-2">
        <span className={cn("grid size-10 shrink-0 place-items-center rounded-full", tone.chip)}>
          <Icon className="size-[18px]" aria-hidden />
        </span>
        <span className="sm:hidden">
          <Sparkline values={stat.series} colors={tone.line} id={`${stat.key}-s`} />
        </span>
      </div>
      <div className="mt-4 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[1.75rem] font-bold leading-none tracking-[-0.03em] text-ink-strong">
            <AnimatedNumber value={stat.value} />
            {stat.suffix}
          </p>
          <p className="mt-1.5 text-caption leading-snug text-ink-muted sm:truncate">{stat.label}</p>
        </div>
        <span className="hidden sm:block">
          <Sparkline values={stat.series} colors={tone.line} id={stat.key} />
        </span>
      </div>
      <p
        className={cn(
          "mt-3 flex items-center gap-1 text-[0.8125rem] font-medium",
          stat.up ? "text-[hsl(160_70%_30%)]" : "text-ink-subtle",
        )}
      >
        {stat.up ? <ArrowUpRight className="size-3.5" aria-hidden /> : null}
        {stat.trend}
      </p>
    </div>
  );
}

/**
 * A line with no axis and no labels: the shape of a figure over time.
 * It draws itself when the card arrives.
 */
function Sparkline({
  values,
  colors,
  id,
}: {
  values: number[];
  colors: readonly [string, string];
  id: string;
}) {
  const reduced = useReducedMotion();
  const W = 96;
  const H = 40;
  const pts = values.length > 1 ? values : [values[0] ?? 0, values[0] ?? 0];
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const span = max - min || 1;
  const xy = pts.map((v, i) => [
    (i / (pts.length - 1)) * (W - 4) + 2,
    H - 4 - ((v - min) / span) * (H - 10) - (max === min ? (H - 10) / 2 : 0),
  ]);
  /* Catmull-Rom through the points, as cubic Béziers: smooth, and it
     passes through every value rather than near it. */
  let d = `M${xy[0][0]},${xy[0][1]}`;
  for (let i = 0; i < xy.length - 1; i++) {
    const p0 = xy[i - 1] ?? xy[i];
    const p1 = xy[i];
    const p2 = xy[i + 1];
    const p3 = xy[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  const gid = `spark-${id}`;
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${W} ${H}`}
      className="h-10 w-16 shrink-0 overflow-visible min-[420px]:w-[96px]"
    >
      <defs>
        <linearGradient id={gid} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor={colors[0]} />
          <stop offset="1" stopColor={colors[1]} />
        </linearGradient>
      </defs>
      <motion.path
        d={d}
        fill="none"
        stroke={`url(#${gid})`}
        strokeWidth={2.4}
        strokeLinecap="round"
        initial={reduced ? false : { pathLength: 0 }}
        whileInView={{ pathLength: 1 }}
        viewport={{ once: true, amount: 0.6 }}
        transition={{ duration: 1.1, ease: EASE, delay: 0.15 }}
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
              {recent.score}%
            </span>
          </div>

          <div className="mt-5 grid grid-cols-1 items-center gap-6 sm:grid-cols-[auto_minmax(0,1fr)]">
            <div className="flex flex-col items-center gap-2 sm:border-r sm:border-line sm:pr-8">
              <MatchRing score={recent.score} />
              <p className="text-caption font-medium text-ink-muted">
                Overall match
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
      <div className="relative z-[1] max-w-[62%]">
        <h2 className="flex items-center gap-2.5 text-[1.1875rem] font-semibold tracking-[-0.015em] text-ink-strong">
          <span className="grid size-9 place-items-center rounded-full bg-accent-soft text-accent">
            <Target className="size-[18px]" aria-hidden />
          </span>
          Your next step
        </h2>
        <p className="mt-3 text-body font-semibold leading-snug text-ink-strong">{next.title}</p>
        <p className="mt-1 line-clamp-3 text-caption leading-relaxed text-ink-muted">
          {next.line}
        </p>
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

      {/* A checklist, ticking itself off. Decorative. */}
      <div
        aria-hidden
        className="absolute right-5 top-1/2 hidden w-[36%] -translate-y-1/2 sm:block"
      >
        <span className="absolute -right-6 -top-10 size-36 rounded-full bg-[hsl(248_100%_94%)] blur-xl" />
        <div className="float relative ml-auto w-[150px]">
          <div className="relative rotate-[-6deg] rounded-2xl border border-white bg-white/90 p-3.5 shadow-[0_18px_36px_-18px_hsl(245_60%_40%/0.5)]">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className={cn("flex items-center gap-2", i > 0 && "mt-2.5")}
              >
                <motion.span
                  initial={{ scale: 0.6, opacity: 0 }}
                  whileInView={{ scale: 1, opacity: 1 }}
                  viewport={{ once: true }}
                  transition={{
                    type: "spring",
                    duration: 0.45,
                    bounce: 0.3,
                    delay: 0.3 + i * 0.18,
                  }}
                  className="grid size-4 place-items-center rounded-[5px] bg-accent-fill text-on-accent"
                >
                  <Check className="size-3" strokeWidth={3} />
                </motion.span>
                <span
                  className="h-2 flex-1 rounded-full bg-[hsl(240_40%_90%)]"
                  style={{ width: `${[80, 64, 72][i]}%` }}
                />
              </div>
            ))}
            <span className="float-b absolute -bottom-3 -right-2 grid size-8 place-items-center rounded-full bg-[hsl(var(--violet))] text-white shadow-float">
              <Check className="size-4" strokeWidth={3} />
            </span>
          </div>
        </div>
      </div>
    </section>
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
