"use client";

import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import { useReducedMotion } from "@/components/motion/use-reduced-motion";
import { DURATION, EASE_SNAP } from "@/lib/motion";
import { Check, ChevronDown, Copy, Undo2, X } from "lucide-react";
import { diffWords, type DiffToken } from "@/lib/text/diff";
import type { CvRewrite } from "@/lib/types";
import { Badge } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

/**
 * The rewritten CV, line by line.
 *
 * Collapsed, each row shows the recommended line — the sentence you might paste
 * into your CV, which is what the page exists to produce. The original it
 * replaces and the argument for replacing it open on demand. Same accordion
 * grammar as `Risks` and `Improvements`, so this reads as the same product
 * rather than a separate editor bolted on.
 *
 * ## Accepting does not edit anything
 *
 * HireLens never touches the user's document. "Accept" marks a line as one they
 * intend to use and collects it into a block they can copy out; the CV on their
 * disk is theirs to change. Anything else would mean this product silently
 * rewriting a factual claim about someone's career, which is the one thing it
 * must not do — and the suggestions themselves are careful never to invent a
 * metric, so quietly applying them would undo that care at the last step.
 *
 * Decisions live in component state. They are lost on reload, which is stated in
 * the UI rather than pretended away; persisting them needs a store field and a
 * server action, and inventing one silently would be worse than the honest gap.
 */

type Decision = "accepted" | "rejected";

export function CvSuggestions({ suggestions }: { suggestions: CvRewrite[] }) {
  const reduced = useReducedMotion();
  const [open, setOpen] = React.useState<string | null>(
    suggestions[0]?.original ?? null,
  );
  const [decisions, setDecisions] = React.useState<Record<string, Decision>>({});

  const decide = (key: string, decision: Decision) => {
    setDecisions((current) => {
      const next = { ...current };
      if (next[key] === decision) delete next[key];
      else next[key] = decision;
      return next;
    });
  };

  const accepted = suggestions.filter((s) => decisions[s.original] === "accepted");

  return (
    <div className="space-y-5">
      <ol className="grid gap-2">
        {suggestions.map((suggestion, index) => {
          const expanded = open === suggestion.original;
          const decision = decisions[suggestion.original];

          return (
            <li
              key={suggestion.original}
              className={cn(
                "tile relative overflow-hidden transition-colors",
                decision === "accepted" && "!bg-positive-soft/60",
                decision === "rejected" && "opacity-55",
              )}
            >
              <button
                type="button"
                onClick={() => setOpen(expanded ? null : suggestion.original)}
                aria-expanded={expanded}
                className="focus-ring flex w-full items-start gap-4 px-5 py-4 text-left transition-colors hover:bg-raised/50"
              >
                <span className="tabular mt-0.5 shrink-0 text-caption font-semibold text-ink-subtle">
                  {String(index + 1).padStart(2, "0")}
                </span>

                <span className="min-w-0 flex-1">
                  <span
                    className={cn(
                      "block text-body leading-relaxed text-ink",
                      !expanded && "line-clamp-2",
                      decision === "rejected" && "line-through decoration-ink-subtle/50",
                    )}
                  >
                    {suggestion.recommended}
                  </span>
                  {!expanded ? (
                    <span className="mt-1.5 block text-caption text-ink-subtle">
                      {decision === "accepted"
                        ? "Accepted — in your revised lines below"
                        : decision === "rejected"
                          ? "Rejected"
                          : "Replaces a line in your CV"}
                    </span>
                  ) : null}
                </span>

                <span className="flex shrink-0 items-center gap-3">
                  {decision === "accepted" ? (
                    <Badge tone="positive">Accepted</Badge>
                  ) : suggestion.needsInput ? (
                    <Badge tone="caution">Needs a number from you</Badge>
                  ) : (
                    <Badge tone="neutral">Ready to use</Badge>
                  )}
                  <ChevronDown
                    className={cn(
                      "size-4 text-ink-subtle transition-transform duration-200",
                      expanded && "rotate-180",
                    )}
                  />
                </span>
              </button>

              <AnimatePresence initial={false}>
                {expanded ? (
                  <motion.div
                    initial={reduced ? false : { height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
                    transition={
                      reduced ? { duration: 0 } : { duration: DURATION.fast, ease: EASE_SNAP }
                    }
                    className="overflow-hidden"
                  >
                    <div className="space-y-5 px-5 pb-5 sm:pl-[52px]">
                      <Comparison
                        original={suggestion.original}
                        recommended={suggestion.recommended}
                      />

                      <div>
                        <p className="microlabel mb-1.5">Why this change</p>
                        <p className="max-w-3xl text-body leading-relaxed text-ink-muted">
                          {suggestion.why}
                        </p>
                      </div>

                      {suggestion.needsInput && suggestion.inputNeeded ? (
                        <div className="quiet bg-caution-fill/[0.07]">
                          <p className="microlabel mb-1">You need to supply</p>
                          <p className="max-w-3xl text-body leading-relaxed text-ink">
                            {suggestion.inputNeeded}
                          </p>
                        </div>
                      ) : null}

                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => decide(suggestion.original, "accepted")}
                          aria-pressed={decision === "accepted"}
                          className={cn(
                            "focus-ring inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-caption transition-colors duration-150",
                            decision === "accepted"
                              ? "bg-positive-soft text-positive"
                              : "bg-raised text-ink-muted hover:bg-sunken hover:text-ink-strong",
                          )}
                        >
                          {decision === "accepted" ? (
                            <>
                              <Undo2 className="size-3.5" />
                              Undo
                            </>
                          ) : (
                            <>
                              <Check className="size-3.5" strokeWidth={3} />
                              Use this version
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => decide(suggestion.original, "rejected")}
                          aria-pressed={decision === "rejected"}
                          className={cn(
                            "focus-ring inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-caption transition-colors duration-150",
                            decision === "rejected"
                              ? "bg-sunken text-ink-strong"
                              : "text-ink-subtle hover:bg-raised hover:text-ink",
                          )}
                        >
                          <X className="size-3.5" strokeWidth={2.5} />
                          {decision === "rejected" ? "Rejected" : "Keep mine"}
                        </button>
                      </div>
                    </div>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </li>
          );
        })}
      </ol>

      {accepted.length ? <AcceptedLines lines={accepted} /> : null}
    </div>
  );
}

/**
 * The two versions, with what changed marked.
 *
 * Side by side on a wide screen and stacked below it — two columns of prose on a
 * phone is unreadable, and the comparison is the content here, not the layout.
 *
 * The marking is deliberately quiet: removed words are struck and dimmed,
 * added words carry a soft tint. A highlighter-yellow diff would make every
 * suggestion look like a tracked-changes document, and the point is to let
 * someone see the edit at a glance, not to shout about it.
 */
function Comparison({
  original,
  recommended,
}: {
  original: string;
  recommended: string;
}) {
  const diff = React.useMemo(
    () => diffWords(original, recommended),
    [original, recommended],
  );

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="quiet">
        <p className="microlabel">Your current version</p>
        <p className="mt-1.5 text-body leading-relaxed text-ink-muted">
          <Marked tokens={diff.before} />
        </p>
      </div>
      <div className="quiet bg-positive-fill/[0.06]">
        <p className="microlabel">Recommended version</p>
        <p className="mt-1.5 text-body leading-relaxed text-ink">
          <Marked tokens={diff.after} />
        </p>
      </div>
    </div>
  );
}

function Marked({ tokens }: { tokens: DiffToken[] }) {
  return (
    <>
      {tokens.map((token, index) =>
        token.kind === "same" ? (
          <React.Fragment key={index}>{token.text}</React.Fragment>
        ) : token.kind === "removed" ? (
          <span
            key={index}
            className="text-ink-subtle line-through decoration-ink-subtle/50"
          >
            {token.text}
          </span>
        ) : (
          <span key={index} className="rounded-sm bg-positive-fill/[0.12] text-ink-strong">
            {token.text}
          </span>
        ),
      )}
    </>
  );
}

/**
 * What the reader decided to use, in one block they can copy.
 *
 * This is the actual handoff: the product does not edit the CV, so the last
 * useful thing it can do is hand over exactly the lines that were accepted, in
 * order, ready to paste.
 */
function AcceptedLines({ lines }: { lines: CvRewrite[] }) {
  const [copied, setCopied] = React.useState(false);
  const text = lines.map((line) => line.recommended).join("\n\n");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard permission denied, or an insecure origin. The text is on
      // screen and selectable either way, so this fails quietly rather than
      // throwing an error at someone who can just highlight it.
    }
  };

  return (
    <div className="tile px-6 py-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-body font-semibold text-ink-strong">
            Your revised lines
            <span className="tabular ml-2 font-normal text-ink-subtle">
              {lines.length}
            </span>
          </p>
          <p className="mt-0.5 text-caption text-ink-subtle">
            Paste these into your own CV — HireLens does not edit the file.
          </p>
        </div>
        <button
          type="button"
          onClick={copy}
          className="focus-ring inline-flex items-center gap-1.5 rounded-full bg-raised px-3.5 py-1.5 text-caption text-ink-muted transition-colors hover:bg-sunken hover:text-ink-strong"
        >
          {copied ? (
            <>
              <Check className="size-3.5 text-positive" strokeWidth={3} />
              Copied
            </>
          ) : (
            <>
              <Copy className="size-3.5" />
              Copy all
            </>
          )}
        </button>
      </div>

      <ul className="mt-4 space-y-2.5 pt-4">
        {lines.map((line) => (
          <li
            key={line.original}
            className="quiet bg-positive-fill/[0.06] text-body leading-relaxed text-ink"
          >
            {line.recommended}
          </li>
        ))}
      </ul>

      <p className="mt-4 text-caption text-ink-subtle">
        These choices are not saved — reloading the page clears them.
      </p>
    </div>
  );
}
