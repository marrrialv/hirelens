"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Check, Minus, PencilLine, Plus, X } from "lucide-react";
import { ScoreRing } from "@/components/ui/score-ring";
import type { CvBlock, Lens, LensMark, LensRequirement, MarkKind } from "@/lib/lens";
import { MATCH_LABEL, type MatchStrength } from "@/lib/types";
import { CompanyMark } from "@/components/ui/company-logo";
import type { CompanyLogo } from "@/lib/company-logo";
import { cn } from "@/lib/utils";

/**
 * The desk: your CV, marked up through one job.
 *
 * ## The whole app, on one surface
 *
 * This replaces seven places. The dashboard, the applications list, the
 * compare screen and the four tabs of an analysis were all views of two
 * things — a CV and a job — and none of them showed the CV. Here the CV
 * is the page, the jobs are a strip of lenses above it, and everything
 * the product knows is written onto the document where it applies.
 *
 * It works in both directions, because people look for an answer both
 * ways. From the page: tap a highlighted line and the note under it says
 * what that line is doing for you. From the job: tap something the job
 * asks for and the page scrolls to the line that answers it — or says,
 * plainly, that nothing does.
 *
 * ## It talks like a person
 *
 * Every sentence here is addressed to the reader and says one thing. "This
 * line proves it. Nothing to change here." is a complete verdict; it does
 * not need a score beside it to be understood. The numbers are still on
 * the page, but as support for a sentence rather than in place of one.
 */

export interface LensChip {
  id: string;
  name: string;
  role: string;
  score: number;
  /** The company's logo, looked up on the server; null when unknown. */
  logo: CompanyLogo | null;
}

interface ActiveLens extends LensChip {
  band: string;
  stage: string | null;
  stale: boolean;
}

const KIND_CLASS: Record<MarkKind, string> = {
  proven: "hl-proven",
  once: "hl-once",
  similar: "hl-similar",
  listed: "hl-listed",
  rewrite: "",
};

const KIND_LABEL: Record<MarkKind, string> = {
  proven: MATCH_LABEL.strong,
  once: MATCH_LABEL.partial,
  similar: MATCH_LABEL.weak,
  listed: MATCH_LABEL["needs-evidence"],
  rewrite: "Could say more",
};

const STATE_CLASS: Record<MatchStrength, string> = {
  strong: "hl-proven",
  partial: "hl-once",
  weak: "hl-similar",
  "needs-evidence": "hl-listed",
  missing: "hl-missing",
};

/* A colour per job, so a lens is recognisable before its name is read. */
const AVATAR = [
  "bg-tint-sky text-tint-sky-ink",
  "bg-tint-peach text-tint-peach-ink",
  "bg-tint-lavender text-tint-lavender-ink",
  "bg-tint-mint text-tint-mint-ink",
  "bg-tint-pink text-tint-pink-ink",
  "bg-tint-lime text-tint-lime-ink",
];
const avatarFor = (name: string) =>
  AVATAR[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % AVATAR.length];

type Open = { blockId: number; markId: string | null } | null;

export function Desk({
  firstName,
  lens,
  chips,
  active,
}: {
  firstName: string;
  lens: Lens;
  chips: LensChip[];
  active: ActiveLens | null;
}) {
  const [open, setOpen] = React.useState<Open>(null);
  const [openMissing, setOpenMissing] = React.useState<string | null>(null);

  /* The order the strokes draw in: reading order, top of the page first. */
  const order = React.useMemo(() => {
    const sorted = [...lens.marks]
      .filter((m) => m.kind !== "rewrite")
      .sort((a, b) => a.blockId - b.blockId || (a.range?.[0] ?? 0) - (b.range?.[0] ?? 0));
    return new Map(sorted.map((m, i) => [m.id, i]));
  }, [lens.marks]);

  const marksByBlock = React.useMemo(() => {
    const map = new Map<number, LensMark[]>();
    for (const mark of lens.marks) {
      map.set(mark.blockId, [...(map.get(mark.blockId) ?? []), mark]);
    }
    return map;
  }, [lens.marks]);

  const reveal = React.useCallback((mark: LensMark) => {
    setOpenMissing(null);
    setOpen({ blockId: mark.blockId, markId: mark.range ? mark.id : null });
    requestAnimationFrame(() => {
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      document
        .getElementById(`cv-block-${mark.blockId}`)
        ?.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
    });
  }, []);

  /*
   * Where to start. The fix worth the most points, or failing that the
   * first line that could say more — so the page always has one answer
   * to "what do I do now", and it is a place on the reader's own CV.
   */
  const first = React.useMemo(() => {
    const fixable = lens.marks
      .filter((m) => m.kind !== "rewrite" && m.kind !== "proven" && m.points > 0)
      .sort((a, b) => b.points - a.points)[0];
    return fixable ?? lens.marks.find((m) => m.kind === "rewrite") ?? null;
  }, [lens.marks]);

  const openMarkIds = new Set(
    open
      ? open.markId
        ? [open.markId]
        : (marksByBlock.get(open.blockId) ?? []).filter((m) => !m.range).map((m) => m.id)
      : [],
  );

  return (
    <div className="hl-sweep mx-auto w-full max-w-6xl px-4 sm:px-6">
      <LensStrip chips={chips} activeId={active?.id ?? null} />

      <Voice firstName={firstName} lens={lens} active={active} first={first} onStart={reveal} />

      <div className="mt-7 grid gap-6 lg:grid-cols-[minmax(0,1fr)_21.5rem] lg:items-start">
        <article
          aria-label="Your CV"
          className="panel min-w-0 px-5 pb-8 pt-7 sm:px-10 sm:pb-11 sm:pt-10"
        >
          {lens.blocks.map((block) => (
            <Block
              key={block.id}
              block={block}
              marks={marksByBlock.get(block.id) ?? []}
              order={order}
              open={open}
              jobName={active?.name ?? ""}
              onToggle={(next) => {
                setOpenMissing(null);
                setOpen((current) =>
                  current && current.blockId === next.blockId && current.markId === next.markId
                    ? null
                    : next,
                );
              }}
            />
          ))}
        </article>

        {active ? (
          <aside className="min-w-0 lg:sticky lg:top-24">
            <Wanted
              jobName={active.name}
              requirements={lens.requirements}
              marks={lens.marks}
              openMarkIds={openMarkIds}
              openMissing={openMissing}
              onReveal={reveal}
              onMissing={(id) => {
                setOpen(null);
                setOpenMissing((current) => (current === id ? null : id));
              }}
            />
          </aside>
        ) : null}
      </div>
    </div>
  );
}

/**
 * The marked-up CV on its own: the page with its highlights and notes,
 * without the lens strip, the opening sentence or the requirements list.
 *
 * Other parts of the page open a line here by dispatching
 * `hl:reveal-block` with the block's id: the line's note opens and the page
 * scrolls to it. That is how a finding links to the passage it is about.
 */
export function MarkedCv({ lens, jobName }: { lens: Lens; jobName: string }) {
  const [open, setOpen] = React.useState<Open>(null);

  const order = React.useMemo(() => {
    const sorted = [...lens.marks]
      .filter((m) => m.kind !== "rewrite")
      .sort((a, b) => a.blockId - b.blockId || (a.range?.[0] ?? 0) - (b.range?.[0] ?? 0));
    return new Map(sorted.map((m, i) => [m.id, i]));
  }, [lens.marks]);

  const marksByBlock = React.useMemo(() => {
    const map = new Map<number, LensMark[]>();
    for (const mark of lens.marks) map.set(mark.blockId, [...(map.get(mark.blockId) ?? []), mark]);
    return map;
  }, [lens.marks]);

  React.useEffect(() => {
    const onReveal = (event: Event) => {
      const blockId = (event as CustomEvent<number>).detail;
      if (typeof blockId !== "number") return;
      setOpen({ blockId, markId: null });
      requestAnimationFrame(() => {
        const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const el = document.getElementById(`cv-block-${blockId}`);
        el?.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
        el?.animate(
          [{ backgroundColor: "hsl(var(--accent-soft))" }, { backgroundColor: "transparent" }],
          { duration: 1600, easing: "ease-out" },
        );
      });
    };
    window.addEventListener("hl:reveal-block", onReveal);
    return () => window.removeEventListener("hl:reveal-block", onReveal);
  }, []);

  return (
    <article aria-label="Your CV, marked up" className="hl-sweep panel min-w-0 px-5 pb-8 pt-7 sm:px-10 sm:pb-11 sm:pt-10">
      {lens.blocks.map((block) => (
        <Block
          key={block.id}
          block={block}
          marks={marksByBlock.get(block.id) ?? []}
          order={order}
          open={open}
          jobName={jobName}
          onToggle={(next) =>
            setOpen((current) =>
              current && current.blockId === next.blockId && current.markId === next.markId ? null : next,
            )
          }
        />
      ))}
    </article>
  );
}

/* ------------------------------------------------------------ The lenses --- */

function LensStrip({ chips, activeId }: { chips: LensChip[]; activeId: string | null }) {
  return (
    <nav
      aria-label="Jobs"
      className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 pt-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden"
    >
      {chips.map((chip) => {
        const on = chip.id === activeId;
        return (
          <Link
            key={chip.id}
            href={`/cv?lens=${chip.id}`}
            scroll={false}
            aria-current={on ? "page" : undefined}
            className={cn(
              "focus-ring pressable flex shrink-0 items-center gap-2.5 rounded-pill py-1.5 pl-1.5 pr-4",
              on
                ? "bg-surface text-ink-strong shadow-float ring-1 ring-ink/[0.06]"
                : "bg-surface/55 text-ink ring-1 ring-ink/[0.05]",
            )}
          >
            {chip.logo ? (
              <CompanyMark name={chip.name} logo={chip.logo} size={32} className="rounded-full" />
            ) : (
              <span
                aria-hidden
                className={cn(
                  "grid size-8 place-items-center rounded-full text-caption font-semibold",
                  avatarFor(chip.name),
                )}
              >
                {chip.name.charAt(0).toUpperCase()}
              </span>
            )}
            <span className="max-w-[11rem] truncate text-body font-semibold">{chip.name}</span>
            <span className="tabular text-caption text-ink-muted">{chip.score}</span>
          </Link>
        );
      })}
      <Link
        href="/analyze"
        className="focus-ring pressable flex shrink-0 items-center gap-2 rounded-pill border border-dashed border-line-strong py-1.5 pl-3 pr-4 text-body font-medium text-ink-muted"
      >
        <Plus className="size-4" aria-hidden />
        {chips.length ? "Another job" : "Check your first job"}
      </Link>
    </nav>
  );
}

/* ------------------------------------------------------------- The voice --- */

function Count({ kind, children }: { kind: string; children: React.ReactNode }) {
  return (
    <span className={cn("hl-word tabular font-semibold text-ink-strong", kind)}>{children}</span>
  );
}

function Voice({
  firstName,
  lens,
  active,
  first,
  onStart,
}: {
  firstName: string;
  lens: Lens;
  active: ActiveLens | null;
  first: LensMark | null;
  onStart: (mark: LensMark) => void;
}) {
  if (!active) {
    return (
      <header className="mt-6 max-w-2xl">
        <h1 className="display-lg text-balance text-[1.75rem] leading-[1.12] tracking-[-0.022em] text-ink-strong sm:text-h1">
          {firstName}, this is your CV the way we read it.
        </h1>
        <p className="mt-3 text-lead leading-relaxed text-ink-muted">
          Put a job on top of it and I will show you what that job sees. Which lines prove
          something. Which skills you only list. And what is missing.
        </p>
        <Link
          href="/analyze"
          className="focus-ring pressable mt-5 inline-flex h-11 items-center gap-2 rounded-pill bg-accent-fill px-5 text-body font-semibold text-on-accent"
        >
          Check a job
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </header>
    );
  }

  const { counts } = lens;
  return (
    <header className="mt-6 flex flex-wrap items-start justify-between gap-x-10 gap-y-5">
      <div className="min-w-0 max-w-2xl">
        <h1 className="display-lg text-balance text-[1.75rem] leading-[1.12] tracking-[-0.022em] text-ink-strong sm:text-h1">
          {firstName}, here is your CV the way <span className="text-accent">{active.name}</span>{" "}
          would read it.
        </h1>

        {/*
          The four counts always add up to the total, and each number wears
          the colour of the marks it is counting — so this sentence is also
          the key to the page below it.
        */}
        <p className="mt-3.5 text-lead leading-[1.7] text-ink-muted">
          They ask for {counts.total} things.{" "}
          {counts.shown ? (
            <>
              Your CV shows <Count kind="hl-proven">{counts.shown}</Count> of them.{" "}
            </>
          ) : (
            <>Your CV does not show any of them yet. </>
          )}
          {counts.similar ? (
            <>
              <Count kind="hl-similar">{counts.similar}</Count>{" "}
              {counts.similar === 1 ? "is" : "are"} close, but not quite it.{" "}
            </>
          ) : null}
          {counts.listed ? (
            <>
              <Count kind="hl-listed">{counts.listed}</Count>{" "}
              {counts.listed === 1 ? "is" : "are"} in your skills list, but no job shows{" "}
              {counts.listed === 1 ? "it" : "them"}.{" "}
            </>
          ) : null}
          {counts.missing ? (
            <>
              <Count kind="hl-missing">{counts.missing}</Count>{" "}
              {counts.missing === 1 ? "is" : "are"} not here at all.
            </>
          ) : (
            <>Nothing they ask for is missing.</>
          )}
        </p>

        {active.stale ? (
          <p className="mt-2 text-caption text-ink-muted">
            You changed your CV after you checked this job.{" "}
            <Link href="/analyze" className="font-medium text-accent underline-offset-4 hover:underline">
              Check it again
            </Link>{" "}
            to refresh these marks.
          </p>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center gap-2">
          {first ? (
            <button
              type="button"
              onClick={() => onStart(first)}
              className="focus-ring pressable inline-flex h-11 items-center gap-2 rounded-pill bg-accent-fill px-5 text-body font-semibold text-on-accent"
            >
              {first.kind === "rewrite" ? "Show me a line to rewrite" : "Show me the biggest win"}
              <ArrowRight className="size-4" aria-hidden />
            </button>
          ) : null}
          {/*
            Pills on a surface, not blue text on the field.

            As bare links these measured 4.23:1 against the violet pool
            behind them — under AA, and the same rule the rest of the app
            already follows: nothing lighter than body ink sits directly
            on the colour field. On a surface they clear it, and they are
            a 44px target for a thumb instead of a line of text.
          */}
          <Link
            href={`/interview/${active.id}`}
            className="focus-ring pressable inline-flex h-11 items-center rounded-pill bg-surface/85 px-4 text-body font-medium text-ink-strong ring-1 ring-ink/[0.07]"
          >
            Practise the interview
          </Link>
          <Link
            href={`/analysis/${active.id}`}
            className="focus-ring pressable inline-flex h-11 items-center rounded-pill bg-surface/85 px-4 text-body font-medium text-ink-strong ring-1 ring-ink/[0.07]"
          >
            See every number
          </Link>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-3.5 rounded-3xl bg-surface/70 py-3 pl-3 pr-5 ring-1 ring-ink/[0.05]">
        <ScoreRing score={active.score} size={60} stroke={5} />
        <div>
          <p className="text-body font-semibold text-ink-strong">{active.band}</p>
          <p className="text-caption text-ink-muted">
            {active.stage ? active.stage : "out of 100"}
          </p>
        </div>
      </div>
    </header>
  );
}

/* -------------------------------------------------------------- The page --- */

function Block({
  block,
  marks,
  order,
  open,
  jobName,
  onToggle,
}: {
  block: CvBlock;
  marks: LensMark[];
  order: Map<string, number>;
  open: Open;
  jobName: string;
  onToggle: (next: { blockId: number; markId: string | null }) => void;
}) {
  const lineMarks = marks.filter((m) => !m.range);
  const wordMarks = marks
    .filter((m): m is LensMark & { range: [number, number] } => Boolean(m.range))
    .sort((a, b) => a.range[0] - b.range[0]);

  const fill = lineMarks.find((m) => m.kind !== "rewrite");
  const pencil = lineMarks.some((m) => m.kind === "rewrite");
  const isOpen = open?.blockId === block.id;
  const noteId = `cv-note-${block.id}`;

  const shown: LensMark[] = isOpen
    ? open.markId
      ? marks.filter((m) => m.id === open.markId)
      : lineMarks
    : [];

  let body: React.ReactNode = block.text;

  if (wordMarks.length) {
    const parts: React.ReactNode[] = [];
    let cursor = 0;
    for (const mark of wordMarks) {
      const [start, end] = mark.range;
      if (start < cursor) continue;
      if (start > cursor) parts.push(block.text.slice(cursor, start));
      const on = isOpen && open.markId === mark.id;
      parts.push(
        <button
          key={mark.id}
          type="button"
          aria-expanded={on}
          aria-controls={noteId}
          onClick={() => onToggle({ blockId: block.id, markId: mark.id })}
          style={{ "--i": order.get(mark.id) ?? 0 } as React.CSSProperties}
          className={cn("hl-word focus-ring cursor-pointer text-ink-strong", KIND_CLASS[mark.kind])}
        >
          {block.text.slice(start, end)}
          <span className="sr-only">, {KIND_LABEL[mark.kind]}</span>
        </button>,
      );
      cursor = end;
    }
    if (cursor < block.text.length) parts.push(block.text.slice(cursor));
    body = parts;
  } else if (lineMarks.length) {
    body = (
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={noteId}
        onClick={() => onToggle({ blockId: block.id, markId: null })}
        style={{ "--i": fill ? (order.get(fill.id) ?? 0) : 0 } as React.CSSProperties}
        className={cn(
          "hl-line focus-ring inline-block max-w-full cursor-pointer rounded-md text-left align-top",
          fill && KIND_CLASS[fill.kind],
          pencil && "hl-pencil",
        )}
      >
        {block.text}
        {pencil ? (
          /* A no-break space, so the pencil stays with the last word
             instead of dropping onto a line of its own. */
          <>
            {" "}
            <PencilLine className="inline size-[15px] -translate-y-px text-accent" aria-hidden />
          </>
        ) : null}
        <span className="sr-only">
          , {lineMarks.map((m) => KIND_LABEL[m.kind]).join(" and ")}. {isOpen ? "Hide" : "Show"} the
          note.
        </span>
      </button>
    );
  }

  const text =
    block.kind === "name" ? (
      <p className="display text-h1 text-ink-strong">{body}</p>
    ) : block.kind === "title" ? (
      <p className="mt-1 text-lead text-ink-muted">{body}</p>
    ) : block.kind === "contact" ? (
      <p className="mt-1.5 text-caption text-ink-subtle">{body}</p>
    ) : block.kind === "heading" ? (
      <h2 className="microlabel mb-3 mt-8 border-b border-line pb-2">{body}</h2>
    ) : block.kind === "role" ? (
      <p className="mt-5 text-body font-semibold text-ink-strong">{body}</p>
    ) : block.kind === "dates" ? (
      <p className="mt-0.5 text-caption text-ink-subtle">{body}</p>
    ) : block.kind === "bullet" ? (
      <div className="mt-2.5 flex gap-3 text-body leading-relaxed text-ink">
        <span aria-hidden className="mt-[0.7em] size-1 shrink-0 rounded-full bg-ink-subtle" />
        <div className="min-w-0">{body}</div>
      </div>
    ) : (
      <p className="mt-2 text-body leading-[1.85] text-ink">{body}</p>
    );

  return (
    <div id={`cv-block-${block.id}`} className="scroll-mt-28">
      {text}
      {shown.length ? (
        <div id={noteId} className={cn("mb-1 mt-3", block.kind === "bullet" && "sm:ml-4")}>
          {shown.map((mark) => (
            <Note key={mark.id} mark={mark} jobName={jobName} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** What a mark means, said out loud. */
function Note({ mark, jobName }: { mark: LensMark; jobName: string }) {
  const rewrite = mark.kind === "rewrite";
  return (
    <div
      className={cn(
        "note-in mt-2 rounded-2xl px-4 py-3.5 first:mt-0 sm:px-5 sm:py-4",
        rewrite ? "bg-accent/[0.07]" : cn(KIND_CLASS[mark.kind], "bg-[hsl(var(--hl)/0.42)]"),
      )}
    >
      <p className="text-caption font-semibold text-ink-strong">
        {rewrite ? KIND_LABEL.rewrite : mark.skill}
        {rewrite ? null : (
          <span className="font-normal text-ink-muted"> · {KIND_LABEL[mark.kind]}</span>
        )}
      </p>

      <p className="mt-1 text-body leading-relaxed text-ink-strong">
        {rewrite ? mark.rewrite?.why : mark.note}
      </p>

      {rewrite && mark.rewrite ? (
        <>
          <p className="mt-2.5 text-body leading-relaxed text-ink-strong">
            <span className="font-semibold">Try this: </span>
            {mark.rewrite.recommended}
          </p>
          {mark.rewrite.needs ? (
            <p className="mt-1.5 text-caption leading-relaxed text-ink-muted">
              You will need to add {mark.rewrite.needs}. Only you know the real number.
            </p>
          ) : null}
        </>
      ) : null}

      {!rewrite && mark.fix ? (
        <p className="mt-2 text-body leading-relaxed text-ink-strong">
          <span className="font-semibold">What to add: </span>
          {mark.fix}
        </p>
      ) : null}

      {!rewrite && mark.points > 0 ? (
        <p className="mt-1.5 text-caption text-ink-muted">
          Worth about {mark.points} {mark.points === 1 ? "point" : "points"}
          {mark.minutes ? `, and about ${mark.minutes} minutes of work` : ""}.
        </p>
      ) : null}

      {!rewrite && mark.asked ? (
        <p className="mt-2.5 text-caption leading-relaxed text-ink-muted">
          {jobName} wrote: &ldquo;{mark.asked}&rdquo;
        </p>
      ) : null}
    </div>
  );
}

/* --------------------------------------------------- What the job wants --- */

function StateDot({ state }: { state: MatchStrength }) {
  const Icon = state === "missing" ? X : state === "strong" || state === "partial" ? Check : Minus;
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-[22px] shrink-0 place-items-center rounded-full bg-[hsl(var(--hl))] text-ink-strong",
        STATE_CLASS[state],
      )}
    >
      <Icon className="size-3" strokeWidth={2.6} />
    </span>
  );
}

function Wanted({
  jobName,
  requirements,
  marks,
  openMarkIds,
  openMissing,
  onReveal,
  onMissing,
}: {
  jobName: string;
  requirements: LensRequirement[];
  marks: LensMark[];
  openMarkIds: Set<string>;
  openMissing: string | null;
  onReveal: (mark: LensMark) => void;
  onMissing: (id: string) => void;
}) {
  const groups = [
    { label: "They need", rows: requirements.filter((r) => r.required) },
    { label: "Nice to have", rows: requirements.filter((r) => !r.required) },
  ].filter((group) => group.rows.length);

  return (
    /*
      Never taller than the screen it is pinned to.

      A job with ten requirements made this panel 838px tall on an 807px
      laptop viewport: the last rows could not be reached while it was
      pinned, and near the end of the page it slid up underneath the bar.
      It scrolls inside itself instead, so every row is always reachable
      and the heading never leaves.
    */
    <section className="panel overscroll-contain px-5 pb-3 pt-5 lg:max-h-[calc(100dvh-7.5rem)] lg:overflow-y-auto">
      <h2 className="display text-h3 text-balance text-ink-strong">What {jobName} is looking for</h2>
      <p className="mt-1.5 text-caption leading-relaxed text-ink-muted">
        Tap one. I will show you where your CV answers it.
      </p>

      {groups.map((group) => (
        <div key={group.label} className="mt-4">
          <h3 className="microlabel">{group.label}</h3>
          <ul className="mt-1 divide-y divide-line">
            {group.rows.map((req) => {
              const mark = req.markId ? marks.find((m) => m.id === req.markId) : undefined;
              const on = mark ? openMarkIds.has(mark.id) : openMissing === req.id;
              return (
                <li key={req.id}>
                  <button
                    type="button"
                    aria-expanded={on}
                    onClick={() => (mark ? onReveal(mark) : onMissing(req.id))}
                    className={cn(
                      "focus-ring -mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors duration-150",
                      "active:bg-ink/[0.05] [@media(hover:hover)]:hover:bg-ink/[0.03]",
                      on && "bg-ink/[0.04]",
                    )}
                  >
                    <StateDot state={req.state} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-body font-medium text-ink-strong">
                        {req.skill}
                      </span>
                      <span className="block text-caption text-ink-muted">{req.label}</span>
                    </span>
                  </button>

                  {!mark && on ? (
                    <div className="note-in hl-missing mb-2.5 rounded-2xl bg-[hsl(var(--hl)/0.42)] px-4 py-3.5">
                      <p className="text-body leading-relaxed text-ink-strong">{req.note}</p>
                      <p className="mt-2 text-caption leading-relaxed text-ink-muted">
                        {jobName} wrote: &ldquo;{req.asked}&rdquo;
                      </p>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </section>
  );
}
