import * as React from "react";
import { Check, ChevronRight, Sparkles } from "lucide-react";
import { Reveal } from "@/components/motion/reveal";
import { FixCard } from "./bento-fix-card";
import { BrandIcon } from "./brand-icon";
import { cn } from "@/lib/utils";

/**
 * The bento.
 *
 * Five cards on five tints, each one a feature shown as a fragment of the
 * interface rather than described: three scored requirement rows, a before
 * and after, three switches you can flip, a spread of the places a listing
 * can come from, three questions built from a listing. The headline of each
 * card is the claim; the fragment is the proof.
 *
 * The figures on the cards are the same worked example the analysis pages
 * use — an invented candidate against an invented listing — and the caption
 * under the grid says so. Tints carry headings in their own ink, which
 * clears 7:1 on the tint; the fragments sit on opaque white tiles so their
 * small type never depends on the colour behind it.
 */

const ROWS: { skill: string; quote: string; points: string; tone: "positive" | "negative" | "caution" }[] = [
  { skill: "SQL", quote: "“…rebuilt the revenue model in SQL…”", points: "+8.4", tone: "positive" },
  { skill: "Stakeholder management", quote: "“…presented monthly to the CFO and VP Sales…”", points: "+5.1", tone: "positive" },
  { skill: "Looker", quote: "Not found in your CV", points: "−6.2", tone: "negative" },
];

const SOURCES: { icon?: string; label: string }[] = [
  { icon: "linkedin-icon", label: "LinkedIn" },
  { label: "Indeed" },
  { label: "Greenhouse" },
  { label: "Lever" },
  { label: "Workday" },
  { label: "Company pages" },
  { label: "PDF" },
  { label: "Pasted text" },
  { icon: "chrome", label: "Chrome extension" },
];

const QUESTIONS = [
  "Walk me through a model you rebuilt. What was wrong with the old one?",
  "This job asks for Looker. How would you close that gap in your first month?",
  "Tell me about a forecast you presented that turned out to be wrong.",
];

export function Bento() {
  return (
    <section id="features" className="relative scroll-mt-16 py-20 lg:py-28">
      <div className="container">
        <Reveal>
          <div className="mx-auto max-w-3xl text-center">
            <p className="eyebrow mb-4">What you get</p>
            <h2 className="display-lg text-balance text-section text-ink-strong">
              Everything from the job ad{" "}
              <span className="text-ink-subtle">to the interview.</span>
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-body leading-relaxed text-ink-muted">
              A score you can check line by line, changes written in your own
              words, and the questions you will be asked. All from one paste.
            </p>
          </div>
        </Reveal>

        {/* The white shell the reference page puts its bento in: the cards
            sit on a surface, and the surface sits on the page's colour. */}
        <div className="mt-14 grid gap-4 rounded-[2rem] bg-surface/80 p-3 shadow-float ring-1 ring-ink/[0.05] backdrop-blur-[20px] sm:gap-5 sm:p-5 lg:grid-cols-6">
          {/* 1. Every point, explained. */}
          <Card tint="pink" className="lg:col-span-4" delay={0}>
            <CardHead
              tint="pink"
              title="Every point, explained."
              text="We add the score up in front of you. For each thing the job asks for, we show the line in your CV that proves it, and how many points it is worth."
            />
            <ul className="mt-6 grid gap-2">
              {ROWS.map((row) => (
                <li
                  key={row.skill}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl bg-surface px-4 py-3 shadow-card ring-1 ring-ink/[0.04] sm:grid-cols-[9.5rem_minmax(0,1fr)_auto]"
                >
                  <span className="text-body font-semibold text-ink-strong">{row.skill}</span>
                  <span className="col-span-2 truncate text-caption text-ink-muted sm:col-span-1">{row.quote}</span>
                  <span
                    className={cn(
                      "tabular col-start-2 row-start-1 rounded-pill px-2.5 py-0.5 text-caption font-semibold sm:col-start-auto sm:row-start-auto",
                      row.tone === "positive" && "bg-positive-soft text-positive",
                      row.tone === "negative" && "bg-negative-soft text-negative",
                    )}
                  >
                    {row.points}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-4 flex items-start gap-1.5 text-caption text-tint-pink-ink/90">
              <Sparkles className="mt-1 size-3.5 shrink-0" aria-hidden />
              No AI writes a number. You can see the whole sum, and it is the same every time.
            </p>
          </Card>

          {/* 2. Fix it in one tap. */}
          <Card tint="lime" className="lg:col-span-2" delay={0.06}>
            <CardHead
              tint="lime"
              title="Fix it in one tap."
              text="Every change shows what it is worth. Tick the ones you would really make, and watch the score move."
            />
            <FixCard />
          </Card>

          {/* 3. Rewrites that stay true. */}
          <Card tint="sky" className="lg:col-span-2" delay={0.1}>
            <CardHead
              tint="sky"
              title="Rewrites that keep your words."
              text="Your line and your numbers, said the way this job says it. We never add anything you did not do."
            />
            <div className="mt-6 grid gap-2">
              <div className="rounded-xl bg-surface p-3.5 shadow-card ring-1 ring-ink/[0.04]">
                <p className="microlabel mb-1 text-ink-subtle">Before</p>
                <p className="text-caption leading-snug text-ink-muted line-through decoration-ink/30">
                  Responsible for reporting to leadership.
                </p>
              </div>
              <div className="flex justify-center text-tint-sky-ink/60">
                <ChevronRight className="size-4 rotate-90" aria-hidden />
              </div>
              <div className="rounded-xl bg-surface p-3.5 shadow-card ring-1 ring-accent/20">
                <p className="microlabel mb-1 text-accent">After</p>
                <p className="text-caption leading-snug text-ink-strong">
                  Built the weekly revenue report in SQL for 14 account managers; presented monthly to the CFO.
                </p>
              </div>
            </div>
          </Card>

          {/* 4. Works with every listing. */}
          <Card tint="lavender" className="lg:col-span-2" delay={0.14}>
            <CardHead
              tint="lavender"
              title="Any job ad, from anywhere."
              text="A link, a PDF, text you paste in, or our browser add-on while you are on the page."
            />
            <ul className="mt-6 flex flex-wrap gap-2">
              {SOURCES.map((source) => (
                <li
                  key={source.label}
                  className="inline-flex items-center gap-1.5 rounded-pill bg-surface px-3 py-1.5 text-caption font-medium text-ink shadow-card ring-1 ring-ink/[0.04]"
                >
                  {source.icon ? <BrandIcon name={source.icon} className="size-3.5" /> : null}
                  {source.label}
                </li>
              ))}
            </ul>
          </Card>

          {/* 5. Questions from the listing. */}
          <Card tint="peach" className="lg:col-span-2" delay={0.18}>
            <CardHead
              tint="peach"
              title="The questions, before the interview."
              text="Written from the gaps in your own CV. Then you can practise answering them, and we score each answer."
            />
            <ol className="mt-6 grid gap-2">
              {QUESTIONS.map((question, index) => (
                <li
                  key={question}
                  className="flex gap-3 rounded-xl bg-surface px-3.5 py-3 text-caption leading-snug text-ink shadow-card ring-1 ring-ink/[0.04]"
                >
                  <span className="tabular shrink-0 font-semibold text-tint-peach-ink">{index + 1}</span>
                  {question}
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <Reveal delay={0.2}>
          <p className="mt-8 flex items-start justify-center gap-1.5 text-center text-caption text-ink-subtle">
            <Check className="mt-1 size-3.5 shrink-0" aria-hidden />
            These numbers come from our example: a made-up person applying for a made-up job.
          </p>
        </Reveal>
      </div>
    </section>
  );
}

/* ----------------------------------------------------------------- Parts --- */

type Tint = "pink" | "mint" | "sky" | "lavender" | "peach" | "lime";

const TINT_BG: Record<Tint, string> = {
  pink: "bg-tint-pink",
  mint: "bg-tint-mint",
  sky: "bg-tint-sky",
  lavender: "bg-tint-lavender",
  peach: "bg-tint-peach",
  lime: "bg-tint-lime",
};

const TINT_INK: Record<Tint, string> = {
  pink: "text-tint-pink-ink",
  mint: "text-tint-mint-ink",
  sky: "text-tint-sky-ink",
  lavender: "text-tint-lavender-ink",
  peach: "text-tint-peach-ink",
  lime: "text-tint-lime-ink",
};

function Card({
  tint,
  className,
  delay,
  children,
}: {
  tint: Tint;
  className?: string;
  delay: number;
  children: React.ReactNode;
}) {
  return (
    <Reveal delay={delay} className={cn("min-w-0", className)}>
      <article
        className={cn(
          "group flex h-full flex-col rounded-3xl p-6 transition-transform duration-[var(--dur-react)] ease-[var(--ease-snap)] hover:-translate-y-1 sm:p-7",
          TINT_BG[tint],
        )}
      >
        {children}
      </article>
    </Reveal>
  );
}

function CardHead({ tint, title, text }: { tint: Tint; title: string; text: string }) {
  return (
    <header>
      <h3 className={cn("display-lg text-h2 text-balance", TINT_INK[tint])}>{title}</h3>
      <p className={cn("mt-2 max-w-md text-body leading-relaxed", TINT_INK[tint], "opacity-80")}>{text}</p>
    </header>
  );
}
