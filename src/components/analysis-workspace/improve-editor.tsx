"use client";

import * as React from "react";
import Link from "next/link";
import * as Dialog from "@radix-ui/react-dialog";
import { AnimatePresence, motion } from "motion/react";
import { useReducedMotion } from "@/components/motion/use-reduced-motion";
import {
  ArrowRight,
  Check,
  CircleCheck,
  Copy,
  Lock,
  PenLine,
  Plus,
  RotateCcw,
  Undo2,
  X,
} from "lucide-react";
import { CvPaper } from "@/components/cv/cv-paper";
import { useToast } from "@/components/ui/toast";
import { saveTailoredCvAction } from "@/app/(app)/cv/actions";
import { parseCvBlocks, type CvBlock } from "@/lib/lens";
import { cn } from "@/lib/utils";
import type { Suggestion, WorkspaceData } from "./workspace";

/**
 * Improve your CV — the editor.
 *
 * Grammarly's shape, applied to a CV: the document on the left with the
 * lines that could say more underlined, and on the right one card per
 * change — what is wrong with the line, the suggested wording, why — with
 * Accept, Edit and Dismiss. Accepted changes show in the document as you
 * go; nothing touches a saved CV until you review them and save a version.
 *
 * Nothing is invented. A suggestion that needs a fact only the person has
 * (a number, the verb for their own part) carries a bracketed blank, and it
 * cannot be accepted until they fill it in. A requirement the CV lists but
 * never shows is not rewritten at all: the person is asked to write the line
 * themselves, in their own words, and chooses where it goes.
 *
 * Decisions are kept in this browser while you work, so leaving the page
 * and coming back finds them where you left them.
 */

const PLACEHOLDER = /\[[^\]]+\]/g;
/* Not global: `.test` on a global pattern moves its lastIndex between calls. */
const HAS_BLANK = /\[[^\]]+\]/;
const EASE = [0.23, 1, 0.32, 1] as const;

type Decision = { status: "accepted" | "dismissed"; text: string };
type Addition = { id: string; skill: string; afterBlockId: number; text: string };
type Draft = { decisions: Record<string, Decision>; additions: Addition[]; savedId?: string };

const EMPTY: Draft = { decisions: {}, additions: [] };

const norm = (s: string) =>
  s.toLowerCase().replace(/^\s*[-•*–]\s+/, "").replace(/[“”"']/g, "").replace(/\s+/g, " ").trim();

/* ----------------------------------------------------------- Applying --- */

function lastBlockOfRole(blocks: CvBlock[], roleId: number): number {
  const start = blocks.findIndex((b) => b.id === roleId);
  if (start < 0) return roleId;
  let last = blocks[start].id;
  for (let i = start + 1; i < blocks.length; i++) {
    if (blocks[i].kind === "role" || blocks[i].kind === "heading") break;
    last = blocks[i].id;
  }
  return last;
}

/** The CV text with every accepted change and added line written in. */
export function applyDraft(text: string, suggestions: Suggestion[], draft: Draft, blocks: CvBlock[]): string {
  const lines = text.split("\n");

  for (const s of suggestions) {
    const d = draft.decisions[s.key];
    if (d?.status !== "accepted") continue;
    const target = norm(s.original).slice(0, 60);
    outer: for (let i = 0; i < lines.length; i++) {
      let joined = "";
      for (let j = i; j < Math.min(lines.length, i + 4); j++) {
        joined = `${joined} ${norm(lines[j])}`.trim();
        if (joined.includes(target)) {
          const prefix = lines[i].match(/^\s*[-•*–]\s+/)?.[0] ?? "";
          lines.splice(i, j - i + 1, `${prefix}${d.text.trim()}`);
          break outer;
        }
        if (!lines[j].trim()) break;
      }
    }
  }

  /* Added lines go after the last bullet of the role they belong to. */
  const roleTexts = blocks.filter((b) => b.kind === "role").map((b) => norm(b.text));
  for (const add of draft.additions) {
    const role = blocks.find((b) => b.id === add.afterBlockId);
    if (!role) continue;
    const roleLine = lines.findIndex((l) => norm(l) && norm(role.text).startsWith(norm(l).slice(0, 40)));
    if (roleLine < 0) continue;
    let insertAt = roleLine + 1;
    for (let k = roleLine + 1; k < lines.length; k++) {
      const l = lines[k];
      const n = norm(l);
      if (/^[A-Z][A-Z &/,-]{2,}$/.test(l.trim())) break;
      if (n && roleTexts.some((r) => r !== norm(role.text) && r.startsWith(n.slice(0, 40)))) break;
      if (/^\s*[-•*–]\s+/.test(l)) insertAt = k + 1;
      else if (n && insertAt === k) insertAt = k + 1;
    }
    lines.splice(insertAt, 0, `- ${add.text.trim()}`);
  }
  return lines.join("\n");
}

/* --------------------------------------------------------- Persistence --- */

function readDraft(key: string): Draft {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as Draft;
    return { decisions: parsed.decisions ?? {}, additions: parsed.additions ?? [], savedId: parsed.savedId };
  } catch {
    return EMPTY;
  }
}

function writeDraft(key: string, draft: Draft) {
  try {
    window.localStorage.setItem(key, JSON.stringify(draft));
  } catch {
    /* Private mode or a full store: the editor still works, it just forgets. */
  }
}

const subscribe = () => () => {};

export function ImproveEditor({ data }: { data: WorkspaceData }) {
  /* Rendered only in the browser, so the saved draft can be its starting state. */
  const mounted = React.useSyncExternalStore(subscribe, () => true, () => false);

  if (!data.source) {
    return (
      <p className="app-card p-6 text-body text-ink-muted">
        You have no CV to improve yet.{" "}
        <Link href="/cv" className="font-semibold text-accent underline-offset-4 hover:underline">
          Add one in My CVs
        </Link>
        .
      </p>
    );
  }

  if (!data.canRewrite) {
    return (
      <div className="app-card flex flex-wrap items-center gap-5 p-6">
        <span className="grid size-12 place-items-center rounded-2xl bg-accent-soft text-accent">
          <Lock className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-body font-semibold text-ink-strong">
            {data.suggestions.length
              ? `${data.suggestions.length} ${data.suggestions.length === 1 ? "line" : "lines"} could be stronger for this job`
              : "Line-by-line rewriting"}
          </p>
          <p className="mt-1 text-caption text-ink-muted">
            The editor that rewrites them with you is part of Plus and Pro. The priorities above are yours on
            any plan.
          </p>
        </div>
        <Link
          href="/settings#plan"
          className="app-gradient focus-ring pressable inline-flex h-11 items-center gap-2 rounded-xl px-5 text-caption font-semibold text-on-accent"
        >
          See plans
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    );
  }

  if (!mounted) {
    return <div className="app-card h-[420px] animate-pulse bg-surface/70" aria-busy="true" aria-label="Loading the editor" />;
  }
  return <Editor data={data} source={data.source} />;
}

function Editor({ data, source }: { data: WorkspaceData; source: NonNullable<WorkspaceData["source"]> }) {
  const reduced = useReducedMotion();
  const storageKey = `hl:improve:${data.id}:${source.id}`;
  const [draft, setDraft] = React.useState<Draft>(() => readDraft(storageKey));
  const [active, setActive] = React.useState<string | null>(data.suggestions.find((s) => s.found)?.key ?? null);
  const [reviewOpen, setReviewOpen] = React.useState(false);
  const blocks = React.useMemo(() => parseCvBlocks(source.text), [source.text]);

  const update = (next: (d: Draft) => Draft) =>
    setDraft((current) => {
      const value = { ...next(current), savedId: undefined };
      writeDraft(storageKey, value);
      return value;
    });

  /* Other parts of the page can open a line here, or open the review. */
  React.useEffect(() => {
    const onFocus = (event: Event) => {
      const blockId = (event as CustomEvent<number | null>).detail;
      const match = data.suggestions.find((s) => s.blockId === blockId);
      if (match) setActive(match.key);
    };
    const onReview = () => setReviewOpen(true);
    window.addEventListener("hl:focus-block", onFocus);
    window.addEventListener("hl:open-review", onReview);
    return () => {
      window.removeEventListener("hl:focus-block", onFocus);
      window.removeEventListener("hl:open-review", onReview);
    };
  }, [data.suggestions]);

  const usable = data.suggestions.filter((s) => s.found);
  const reviewed = usable.filter((s) => draft.decisions[s.key]).length;
  const accepted = usable.filter((s) => draft.decisions[s.key]?.status === "accepted").length;
  const changes = accepted + draft.additions.length;

  const bySuggestionBlock = new Map<number, Suggestion>();
  for (const s of usable) if (s.blockId !== null) bySuggestionBlock.set(s.blockId, s);
  const additionsAfter = new Map<number, Addition[]>();
  for (const add of draft.additions) {
    const after = lastBlockOfRole(blocks, add.afterBlockId);
    additionsAfter.set(after, [...(additionsAfter.get(after) ?? []), add]);
  }

  if (!usable.length && !data.additions.length) {
    return (
      <p className="app-card flex items-center gap-3 p-6 text-body text-ink-muted">
        <CircleCheck className="size-5 text-[hsl(152_62%_38%)]" aria-hidden />
        No line of {source.name} needs rewording for this job. The priorities above are about experience, not wording.
      </p>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
      {/* ------------------------------------------- Progress, full width */}
      <div className="app-card overflow-hidden lg:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <div className="min-w-0">
            <p className="truncate text-body font-semibold text-ink-strong">{source.name}</p>
            <p className="text-caption text-ink-muted">
              {reviewed} of {usable.length} reviewed · {changes} {changes === 1 ? "change" : "changes"} ready
            </p>
          </div>
          <button
            type="button"
            disabled={!changes}
            onClick={() => setReviewOpen(true)}
            className="app-gradient focus-ring pressable inline-flex h-10 items-center gap-2 rounded-xl px-4 text-caption font-semibold text-on-accent disabled:bg-none disabled:bg-sunken disabled:text-ink-muted disabled:shadow-none"
          >
            Review changes
            <ArrowRight className="size-3.5" aria-hidden />
          </button>
        </div>
        <div className="h-1 bg-sunken">
          <motion.div
            className="app-gradient h-full origin-left"
            animate={{ scaleX: usable.length ? reviewed / usable.length : 0 }}
            transition={reduced ? { duration: 0 } : { duration: 0.5, ease: EASE }}
          />
        </div>
      </div>

      {/* ----------------------------------------------------- Document */}
      {/* Second on a phone: the changes come first, the page they apply to after. */}
      <div className="app-card order-last min-w-0 overflow-hidden lg:order-none">
        <article className="px-5 py-6 sm:px-10 sm:py-9" aria-label={`${source.name}, with suggested changes`}>
          {blocks.map((block) => {
            const s = bySuggestionBlock.get(block.id);
            const d = s ? draft.decisions[s.key] : undefined;
            return (
              <React.Fragment key={block.id}>
                <DocBlock
                  block={block}
                  suggestion={s ?? null}
                  decision={d ?? null}
                  active={s ? active === s.key : false}
                  onSelect={() => s && setActive(s.key)}
                />
                {(additionsAfter.get(block.id) ?? []).map((add) => (
                  <div key={add.id} className="mt-2.5 flex gap-3 rounded-lg bg-[hsl(152_60%_94%)] px-2 py-1 text-body leading-relaxed text-[hsl(156_70%_20%)]">
                    <Plus className="mt-1 size-4 shrink-0" aria-hidden />
                    <span className="min-w-0 flex-1">{add.text}</span>
                  </div>
                ))}
              </React.Fragment>
            );
          })}
        </article>
      </div>

      {/* -------------------------------------------------------- Rail */}
      <div className="min-w-0 space-y-2.5 lg:sticky lg:top-28 lg:max-h-[calc(100vh-8rem)] lg:overflow-y-auto lg:pb-2 lg:pr-1">
        {data.suggestions.map((s, index) => (
          <SuggestionCard
            key={s.key}
            index={index}
            s={s}
            sourceName={source.name}
            decision={draft.decisions[s.key] ?? null}
            open={active === s.key}
            onOpen={() => setActive((c) => (c === s.key ? null : s.key))}
            onDecide={(decision) =>
              update((d) => ({ ...d, decisions: { ...d.decisions, [s.key]: decision } }))
            }
            onUndo={() =>
              update((d) => {
                const decisions = { ...d.decisions };
                delete decisions[s.key];
                return { ...d, decisions };
              })
            }
            onNext={() => {
              const next = usable.find((x) => x.key !== s.key && !draft.decisions[x.key]);
              setActive(next?.key ?? null);
            }}
          />
        ))}

        {data.additions.length && data.roles.length ? (
          <div className="pt-3">
            <p className="px-1 text-[0.75rem] font-semibold uppercase tracking-[0.06em] text-ink-subtle">
              Show something you left out
            </p>
            <div className="mt-2 space-y-2.5">
              {data.additions.map((a) => (
                <AdditionCard
                  key={a.id}
                  item={a}
                  roles={data.roles}
                  added={draft.additions.find((x) => x.id === a.id) ?? null}
                  onAdd={(afterBlockId, text) =>
                    update((d) => ({
                      ...d,
                      additions: [...d.additions.filter((x) => x.id !== a.id), { id: a.id, skill: a.skill, afterBlockId, text }],
                    }))
                  }
                  onRemove={() => update((d) => ({ ...d, additions: d.additions.filter((x) => x.id !== a.id) }))}
                />
              ))}
            </div>
          </div>
        ) : null}
      </div>

      <ReviewDialog
        open={reviewOpen}
        onOpenChange={setReviewOpen}
        data={data}
        source={source}
        blocks={blocks}
        draft={draft}
        onSaved={(id) => {
          const value = { ...draft, savedId: id };
          writeDraft(storageKey, value);
          setDraft(value);
        }}
        onReset={() => update(() => EMPTY)}
      />
    </div>
  );
}

/* ----------------------------------------------------------- Document --- */

function DocBlock({
  block,
  suggestion,
  decision,
  active,
  onSelect,
}: {
  block: CvBlock;
  suggestion: Suggestion | null;
  decision: Decision | null;
  active: boolean;
  onSelect: () => void;
}) {
  const ref = React.useRef<HTMLButtonElement>(null);
  /* Follow the selection when it moves to this line — not when the page
     opens with this line already selected, or the analysis would open
     scrolled down to the editor instead of at its verdict. */
  const wasActive = React.useRef(active);
  React.useEffect(() => {
    if (active && !wasActive.current) ref.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    wasActive.current = active;
  }, [active]);

  /* Accepting a change lights its line in the document, so the eye sees
     the edit land where it belongs rather than only on the card. */
  const status = decision?.status;
  const previous = React.useRef(status);
  React.useEffect(() => {
    const el = ref.current;
    const landed = status === "accepted" && previous.current !== "accepted";
    previous.current = status;
    if (!landed || !el || typeof el.animate !== "function") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.animate(
      [{ backgroundColor: "hsl(152 60% 84%)" }, { backgroundColor: "hsl(152 60% 93%)" }],
      { duration: 900, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    );
  }, [status]);

  const text = decision?.status === "accepted" ? decision.text : block.text;
  let body: React.ReactNode = text;
  if (suggestion) {
    body = (
      <button
        ref={ref}
        type="button"
        onClick={onSelect}
        aria-pressed={active}
        className={cn(
          "focus-ring -mx-1 rounded-md px-1 text-left transition-colors",
          decision?.status === "accepted"
            ? "bg-[hsl(152_60%_93%)] text-[hsl(156_70%_18%)]"
            : decision?.status === "dismissed"
              ? "text-ink"
              : "underline decoration-[hsl(219_97%_52%)] decoration-wavy decoration-from-font underline-offset-[5px]",
          active && !decision && "bg-accent-soft",
          active && decision && "ring-2 ring-accent/30",
        )}
      >
        {body}
        <span className="sr-only">
          {decision ? `, ${decision.status}` : ", a suggested change"}. Show it.
        </span>
      </button>
    );
  }

  switch (block.kind) {
    case "name":
      return <p className="text-[1.5rem] font-bold tracking-[-0.03em] text-ink-strong">{body}</p>;
    case "title":
      return <p className="mt-1 text-lead text-ink-muted">{body}</p>;
    case "contact":
      return <p className="mt-1 text-caption text-ink-subtle">{body}</p>;
    case "heading":
      return <h3 className="microlabel mb-3 mt-7 border-b border-line pb-2">{body}</h3>;
    case "role":
      return <p className="mt-5 text-body font-semibold text-ink-strong">{body}</p>;
    case "dates":
      return <p className="mt-0.5 text-caption text-ink-subtle">{body}</p>;
    case "bullet":
      return (
        <div className="mt-2.5 flex gap-3 text-body leading-relaxed text-ink">
          <span aria-hidden className="mt-[0.7em] size-1 shrink-0 rounded-full bg-ink-subtle" />
          <div className="min-w-0">{body}</div>
        </div>
      );
    default:
      return <p className="mt-2 text-body leading-[1.8] text-ink">{body}</p>;
  }
}

/* ------------------------------------------------------- Suggestion --- */

function SuggestionCard({
  index,
  s,
  sourceName,
  decision,
  open,
  onOpen,
  onDecide,
  onUndo,
  onNext,
}: {
  index: number;
  s: Suggestion;
  sourceName: string;
  decision: Decision | null;
  open: boolean;
  onOpen: () => void;
  onDecide: (d: Decision) => void;
  onUndo: () => void;
  onNext: () => void;
}) {
  const reduced = useReducedMotion();
  const blanks = s.recommended.match(PLACEHOLDER) ?? [];
  const [answers, setAnswers] = React.useState<string[]>(() => blanks.map(() => ""));
  const [editing, setEditing] = React.useState(false);
  const filled = blanks.reduce((text, blank, i) => text.replace(blank, answers[i]?.trim() || blank), s.recommended);
  const [draftText, setDraftText] = React.useState(filled);
  const ready = blanks.every((_, i) => answers[i]?.trim());
  const editHasBlank = HAS_BLANK.test(draftText);

  return (
    <div
      className={cn(
        "rounded-2xl border bg-surface transition-[border-color,box-shadow] duration-200",
        open ? "border-accent/30 shadow-card" : "border-line",
        !s.found && "opacity-70",
      )}
    >
      <button type="button" onClick={onOpen} aria-expanded={open} className="focus-ring flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left">
        <span
          className={cn(
            "grid size-6 shrink-0 place-items-center rounded-full text-[0.6875rem] font-bold",
            decision?.status === "accepted"
              ? "bg-[hsl(152_62%_42%)] text-white"
              : decision?.status === "dismissed"
                ? "bg-ink/[0.08] text-ink-muted"
                : "bg-accent-soft text-accent",
          )}
        >
          {decision?.status === "accepted" ? <Check className="size-3.5" strokeWidth={3} /> : decision ? <X className="size-3.5" /> : index + 1}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-caption font-semibold text-ink-strong">{s.original}</span>
          <span className="block text-[0.75rem] text-ink-subtle">
            {decision?.status === "accepted"
              ? "Accepted"
              : decision?.status === "dismissed"
                ? "Dismissed"
                : !s.found
                  ? `No longer in ${sourceName}`
                  : s.needsInput
                    ? "Needs a detail from you"
                    : "Ready to accept"}
          </span>
        </span>
      </button>

      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            initial={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={reduced ? { opacity: 1 } : { height: "auto", opacity: 1 }}
            exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: EASE }}
            className="overflow-hidden"
          >
            <div className="space-y-4 px-4 pb-4">
              <div>
                <p className="text-[0.75rem] font-semibold uppercase tracking-[0.06em] text-ink-subtle">Why change it</p>
                <p className="mt-1 text-caption leading-relaxed text-ink">{s.why}</p>
              </div>
              <div>
                <p className="text-[0.75rem] font-semibold uppercase tracking-[0.06em] text-ink-subtle">Your line</p>
                <p className="mt-1 rounded-lg bg-[hsl(4_90%_97%)] px-3 py-2 text-caption leading-relaxed text-ink line-through decoration-[hsl(4_70%_55%/0.5)]">
                  {s.original}
                </p>
              </div>
              <div>
                <p className="text-[0.75rem] font-semibold uppercase tracking-[0.06em] text-ink-subtle">Suggested</p>
                {editing ? (
                  <textarea
                    value={draftText}
                    onChange={(e) => setDraftText(e.target.value)}
                    rows={4}
                    className="focus-ring mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-caption leading-relaxed text-ink-strong"
                    aria-label="Your wording"
                  />
                ) : (
                  <p className="mt-1 rounded-lg bg-[hsl(152_60%_95%)] px-3 py-2 text-caption leading-relaxed text-ink-strong">
                    {decision?.status === "accepted" ? decision.text : filled}
                  </p>
                )}
              </div>

              {s.needsInput && !decision && !editing && blanks.length ? (
                <div className="rounded-xl bg-accent-soft/60 p-3">
                  <p className="text-caption font-semibold text-accent">Only you know this</p>
                  <p className="mt-0.5 text-caption text-ink-muted">
                    We need {s.inputNeeded}. We will not guess it: a made-up number on a CV is worse than none.
                  </p>
                  <div className="mt-2.5 space-y-2">
                    {blanks.map((blank, i) => (
                      <label key={`${blank}-${i}`} className="block">
                        <span className="text-[0.75rem] font-semibold text-ink-strong">{blank.slice(1, -1)}</span>
                        <input
                          value={answers[i] ?? ""}
                          onChange={(e) => setAnswers((a) => a.map((v, j) => (j === i ? e.target.value : v)))}
                          className="focus-ring mt-1 h-9 w-full rounded-lg border border-line bg-surface px-3 text-caption text-ink-strong"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              ) : null}

              {decision ? (
                <button
                  type="button"
                  onClick={onUndo}
                  className="focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-caption font-semibold text-ink-strong"
                >
                  <Undo2 className="size-3.5" aria-hidden />
                  Undo
                </button>
              ) : editing ? (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={!draftText.trim() || editHasBlank}
                    onClick={() => {
                      onDecide({ status: "accepted", text: draftText.trim() });
                      setEditing(false);
                      onNext();
                    }}
                    className="app-gradient focus-ring pressable inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-caption font-semibold text-on-accent disabled:bg-none disabled:bg-sunken disabled:text-ink-muted disabled:shadow-none"
                  >
                    <Check className="size-3.5" aria-hidden />
                    Use my wording
                  </button>
                  <button type="button" onClick={() => setEditing(false)} className="focus-ring h-9 rounded-lg px-3 text-caption font-semibold text-ink-muted">
                    Cancel
                  </button>
                  {editHasBlank ? <p className="w-full text-[0.75rem] text-[hsl(30_80%_30%)]">Replace the part in brackets first.</p> : null}
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={!s.found || !ready}
                    onClick={() => {
                      onDecide({ status: "accepted", text: filled });
                      onNext();
                    }}
                    className="app-gradient focus-ring pressable inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-caption font-semibold text-on-accent disabled:bg-none disabled:bg-sunken disabled:text-ink-muted disabled:shadow-none"
                  >
                    <Check className="size-3.5" aria-hidden />
                    Accept
                  </button>
                  <button
                    type="button"
                    disabled={!s.found}
                    onClick={() => {
                      setDraftText(filled);
                      setEditing(true);
                    }}
                    className="focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-caption font-semibold text-ink-strong disabled:opacity-40"
                  >
                    <PenLine className="size-3.5" aria-hidden />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDecide({ status: "dismissed", text: s.original });
                      onNext();
                    }}
                    className="focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-caption font-semibold text-ink-muted"
                  >
                    <X className="size-3.5" aria-hidden />
                    Dismiss
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

/* --------------------------------------------------------- Additions --- */

function AdditionCard({
  item,
  roles,
  added,
  onAdd,
  onRemove,
}: {
  item: WorkspaceData["additions"][number];
  roles: WorkspaceData["roles"];
  added: Addition | null;
  onAdd: (afterBlockId: number, text: string) => void;
  onRemove: () => void;
}) {
  const [open, setOpen] = React.useState(false);
  const [text, setText] = React.useState(added?.text ?? "");
  const [role, setRole] = React.useState<number>(added?.afterBlockId ?? roles[0]?.blockId ?? 0);
  const reduced = useReducedMotion();

  return (
    <div className={cn("rounded-2xl border bg-surface", open ? "border-accent/30 shadow-card" : "border-line")}>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="focus-ring flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left">
        <span className={cn("grid size-6 shrink-0 place-items-center rounded-full", added ? "bg-[hsl(152_62%_42%)] text-white" : "bg-ink/[0.06] text-ink-muted")}>
          {added ? <Check className="size-3.5" strokeWidth={3} /> : <Plus className="size-3.5" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-caption font-semibold text-ink-strong">Show {item.skill} in a role</span>
          <span className="block text-[0.75rem] text-ink-subtle">{added ? "Line added" : item.required ? "Required by the job" : "Nice to have"}</span>
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            initial={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={reduced ? { opacity: 1 } : { height: "auto", opacity: 1 }}
            exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: EASE }}
            className="overflow-hidden"
          >
            <div className="space-y-3 px-4 pb-4">
              <p className="text-caption leading-relaxed text-ink">{item.fix}</p>
              <p className="text-caption text-ink-muted">
                Only if you have done it. Write it in your own words: where, what you did, and what came of it.
              </p>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={3}
                placeholder={`e.g. Used ${item.skill} to …`}
                aria-label={`Your line about ${item.skill}`}
                className="focus-ring w-full rounded-lg border border-line bg-surface px-3 py-2 text-caption leading-relaxed text-ink-strong placeholder:text-ink-subtle"
              />
              <label className="block">
                <span className="text-[0.75rem] font-semibold text-ink-strong">Under which role</span>
                <select
                  value={role}
                  onChange={(e) => setRole(Number(e.target.value))}
                  className="focus-ring mt-1 h-9 w-full rounded-lg border border-line bg-surface px-2 text-caption text-ink-strong"
                >
                  {roles.map((r) => (
                    <option key={r.blockId} value={r.blockId}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={text.trim().length < 12}
                  onClick={() => onAdd(role, text)}
                  className="app-gradient focus-ring pressable inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-caption font-semibold text-on-accent disabled:bg-none disabled:bg-sunken disabled:text-ink-muted disabled:shadow-none"
                >
                  <Plus className="size-3.5" aria-hidden />
                  {added ? "Update the line" : "Add to my CV"}
                </button>
                {added ? (
                  <button type="button" onClick={onRemove} className="focus-ring h-9 rounded-lg px-3 text-caption font-semibold text-ink-muted">
                    Remove
                  </button>
                ) : null}
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

/* ------------------------------------------------------------ Review --- */

function ReviewDialog({
  open,
  onOpenChange,
  data,
  source,
  blocks,
  draft,
  onSaved,
  onReset,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  data: WorkspaceData;
  source: NonNullable<WorkspaceData["source"]>;
  blocks: CvBlock[];
  draft: Draft;
  onSaved: (id: string) => void;
  onReset: () => void;
}) {
  const { toast } = useToast();
  const [pending, start] = React.useTransition();
  const [tab, setTab] = React.useState<"changes" | "preview">("changes");
  const text = React.useMemo(() => applyDraft(source.text, data.suggestions, draft, blocks), [source.text, data.suggestions, draft, blocks]);
  const accepted = data.suggestions.filter((s) => draft.decisions[s.key]?.status === "accepted");

  const save = () =>
    start(async () => {
      const result = await saveTailoredCvAction({ analysisId: data.id, sourceId: source.id, text });
      if (!result.ok || !result.id) {
        toast({ title: "That did not save", description: result.error, tone: "error" });
        return;
      }
      onSaved(result.id);
      toast({ title: `Saved as a version of ${source.name} for ${data.company}` });
    });

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="app-overlay fixed inset-0 z-50 bg-[hsl(232_47%_12%/0.35)] backdrop-blur-sm" />
        <Dialog.Content className="app-palette fixed left-1/2 top-1/2 z-50 flex max-h-[90vh] w-[calc(100vw-2rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[1.5rem] bg-surface shadow-pop data-[state=open]:animate-fade-in">
          <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
            <div>
              <Dialog.Title className="text-[1.25rem] font-semibold tracking-[-0.02em] text-ink-strong">
                Review your changes
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-caption text-ink-muted">
                {accepted.length + draft.additions.length} changes to {source.name}. Saving makes a new CV for{" "}
                {data.company}; {source.name} itself does not change.
              </Dialog.Description>
            </div>
            <Dialog.Close aria-label="Close" className="focus-ring grid size-9 shrink-0 place-items-center rounded-full text-ink-muted hover:bg-ink/[0.05]">
              <X className="size-4" aria-hidden />
            </Dialog.Close>
          </div>

          <div className="flex gap-1 px-6 pt-4">
            {(["changes", "preview"] as const).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={cn(
                  "focus-ring h-9 rounded-lg px-3 text-caption font-semibold",
                  tab === key ? "bg-accent-soft text-accent" : "text-ink-muted hover:text-ink-strong",
                )}
              >
                {key === "changes" ? "Changes" : "Preview the CV"}
              </button>
            ))}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
            {tab === "changes" ? (
              <ul className="space-y-4">
                {accepted.map((s) => (
                  <li key={s.key} className="space-y-1.5">
                    <p className="rounded-lg bg-[hsl(4_90%_97%)] px-3 py-2 text-caption text-ink line-through decoration-[hsl(4_70%_55%/0.5)]">{s.original}</p>
                    <p className="rounded-lg bg-[hsl(152_60%_95%)] px-3 py-2 text-caption text-ink-strong">{draft.decisions[s.key]?.text}</p>
                  </li>
                ))}
                {draft.additions.map((a) => (
                  <li key={a.id}>
                    <p className="text-[0.75rem] font-semibold text-ink-subtle">Added, under {blocks.find((b) => b.id === a.afterBlockId)?.text}</p>
                    <p className="mt-1 rounded-lg bg-[hsl(152_60%_95%)] px-3 py-2 text-caption text-ink-strong">{a.text}</p>
                  </li>
                ))}
                {!accepted.length && !draft.additions.length ? (
                  <p className="text-caption text-ink-muted">Nothing accepted yet.</p>
                ) : null}
              </ul>
            ) : (
              <CvPaper text={text} className="shadow-none" />
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-6 py-4">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(text);
                    toast({ title: "Copied the full CV text" });
                  } catch {
                    toast({ title: "Could not copy", tone: "error" });
                  }
                }}
                className="focus-ring inline-flex h-10 items-center gap-1.5 rounded-xl border border-line px-3 text-caption font-semibold text-ink-strong"
              >
                <Copy className="size-3.5" aria-hidden />
                Copy text
              </button>
              <button
                type="button"
                onClick={() => {
                  onReset();
                  onOpenChange(false);
                }}
                className="focus-ring inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-caption font-semibold text-ink-muted"
              >
                <RotateCcw className="size-3.5" aria-hidden />
                Start over
              </button>
            </div>
            {data.example ? (
              /* The example has no account to save into: the edits are the
                 visitor's to try, and keeping them is what signing up is for. */
              <Link
                href="/signup"
                className="app-gradient focus-ring pressable inline-flex h-11 items-center gap-2 rounded-xl px-5 text-caption font-semibold text-on-accent"
              >
                Sign up to do this with your CV
              </Link>
            ) : draft.savedId ? (
              <Link
                href={`/cv/${draft.savedId}`}
                className="focus-ring pressable inline-flex h-11 items-center gap-2 rounded-xl bg-[hsl(152_60%_93%)] px-5 text-caption font-semibold text-[hsl(156_70%_22%)]"
              >
                <CircleCheck className="size-4" aria-hidden />
                Saved. Open it in My CVs
              </Link>
            ) : (
              <button
                type="button"
                disabled={pending || (!accepted.length && !draft.additions.length)}
                onClick={save}
                className="app-gradient focus-ring pressable inline-flex h-11 items-center gap-2 rounded-xl px-5 text-caption font-semibold text-on-accent disabled:bg-none disabled:bg-sunken disabled:text-ink-muted disabled:shadow-none"
              >
                {pending ? "Saving…" : `Save as a version for ${data.company}`}
              </button>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
