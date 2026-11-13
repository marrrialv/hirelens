"use client";

import * as React from "react";
import { Check, X } from "lucide-react";
import { motion } from "motion/react";
import { useReducedMotion } from "@/components/motion/use-reduced-motion";
import { ANALYSIS_STAGES, type AnalysisStreamMessage, type StageKey } from "@/lib/analysis/stages";
import { Card } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

/**
 * The analysis run, and the checklist that watches it.
 *
 * Both live here because they are the same fact seen twice: the list renders
 * exactly what the stream has reported and nothing else. There is no timer, no
 * estimated duration and no optimistic tick. If the server goes quiet on
 * "Researching the company", the candidate sees it sitting on "Researching the
 * company" — which is true, and more useful than a checklist that has already
 * congratulated itself.
 *
 * Previously this was two copies of a `setTimeout` chain, one in the onboarding
 * flow and one in the analyze form, drifting apart from each other and from the
 * pipeline they claimed to describe.
 */

export interface RunResult {
  analysisId: string;
  applicationId: string;
  score: number;
  company: string;
  role: string;
}

export interface RunError {
  message: string;
  hint: string | null;
  /**
   * A way out, when the fix is somewhere other than "try again".
   *
   * An expired session needs a sign-in link; a connection lost mid-run needs
   * the dashboard, because the analysis it interrupted has very probably
   * already been saved.
   */
  action?: { label: string; href: string };
}

/**
 * Did this failure happen after the pipeline had started?
 *
 * It matters more than it looks. Once `/api/analyze` has sent its headers the
 * server is running the analysis, and it **finishes and saves it even if the
 * client goes away** — verified by aborting mid-stream and finding the analysis
 * and its application both written.
 *
 * So the two halves need opposite advice. Before the stream: nothing was saved,
 * retrying is free. After it: the result probably exists, and "try again" would
 * produce a duplicate — and on the free plan would spend a month's quota on an
 * analysis the user already has.
 */
const LOST_MID_RUN: RunError = {
  message: "We lost the connection before the result came back.",
  hint: "The analysis was already running, and it usually finishes anyway. Check your dashboard before running it again — it may well be there.",
  action: { label: "Check your dashboard", href: "/dashboard" },
};

/**
 * What starts a run.
 *
 * `leadId` is optional and purely a back-reference: it tells the server which
 * inbox item produced this analysis so the item can be marked done. It never
 * *supplies* the job text — that still travels in `jobText`, so a tampered id
 * cannot make the server analyse somebody else's capture.
 */
type Body = ({ jobText: string } | { jobUrl: string }) & { leadId?: string };

export interface AnalysisRun {
  running: boolean;
  /**
   * Whether the wait has lasted long enough to be worth explaining.
   *
   * See `PROGRESS_AFTER_MS`.
   */
  showProgress: boolean;
  /** Stages the server has reported finishing, in arrival order. */
  done: { key: StageKey; note?: string }[];
  error: RunError | null;
  start: (body: Body) => Promise<RunResult | null>;
  cancel: () => void;
  reset: () => void;
}

/**
 * How long the run must last before the checklist is worth showing.
 *
 * With no model provider configured the entire pipeline is local computation
 * and finishes in single-digit milliseconds — measured at ~3ms, against ~430ms
 * of route and auth overhead. Showing a six-step checklist over that is theatre:
 * it would appear and vanish in the same frame, having narrated work the user
 * never waited for.
 *
 * With a provider configured the last stage makes two model round trips and the
 * wait is genuinely seconds long, which is when a checklist earns its place.
 *
 * So the feedback escalates instead of being fixed: the button goes busy at
 * once, and the detail arrives only if there is actually something to wait for.
 * The alternative — pad the fast case to make the animation legible — is the
 * same lie this whole change removed.
 */
const PROGRESS_AFTER_MS = 350;

/**
 * Runs an analysis and exposes the server's own progress.
 *
 * Returns the finished payload rather than navigating, because the two callers
 * do different things next — onboarding has a flag to set first.
 */
export function useAnalysisRun(): AnalysisRun {
  const [running, setRunning] = React.useState(false);
  const [showProgress, setShowProgress] = React.useState(false);
  const [done, setDone] = React.useState<{ key: StageKey; note?: string }[]>([]);
  const [error, setError] = React.useState<RunError | null>(null);
  const controller = React.useRef<AbortController | null>(null);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = React.useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);

  /*
   * Every way a run can end, in one place.
   *
   * The first version cleared the timer and `running` at each exit and forgot
   * `showProgress` at all of them, so a failure after the checklist had appeared
   * left the user watching a checklist that would never advance — the error was
   * set, and the screen rendering it was never reached. Four exits, one of them
   * wrong, is a bug waiting to be re-added; one function is not.
   */
  const stop = React.useCallback(() => {
    clearTimer();
    setRunning(false);
    setShowProgress(false);
  }, [clearTimer]);

  /* A run abandoned by unmounting must not leave its timer behind. */
  React.useEffect(() => clearTimer, [clearTimer]);

  const cancel = React.useCallback(() => {
    controller.current?.abort();
    controller.current = null;
    stop();
    setDone([]);
  }, [stop]);

  const reset = React.useCallback(() => {
    setError(null);
    setDone([]);
  }, []);

  const start = React.useCallback(async (body: Body): Promise<RunResult | null> => {
    setRunning(true);
    setError(null);
    setDone([]);
    setShowProgress(false);
    controller.current = new AbortController();
    let streamOpened = false;
    clearTimer();
    timer.current = setTimeout(() => setShowProgress(true), PROGRESS_AFTER_MS);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "content-type": "application/json" },
        signal: controller.current.signal,
        body: JSON.stringify(body),
      });

      /*
       * Validation still fails the old way, with a status code and a JSON
       * body — "you have used your free analysis" is not a stage event. Only
       * a run that actually started streams.
       */
      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        if (response.status === 401) {
          setError({
            message: "You have been signed out.",
            hint: "Your CV and everything you have analysed are still here. Sign in again and this listing will still be in the box.",
            action: { label: "Sign in again", href: "/signin?next=/analyze" },
          });
          stop();
          return null;
        }
        setError(
          payload?.error
            ? { message: payload.error, hint: payload.hint ?? null }
            : {
                message: "Something went wrong on our side.",
                hint: `The analysis failed before it started (error ${response.status}). Your CV and job description are unchanged — try again, and if it keeps happening the listing may be triggering a bug worth reporting.`,
              },
        );
        stop();
        return null;
      }

      if (!response.body) {
        setError({
          message: "Something went wrong on our side.",
          hint: "The analysis started but sent nothing back. Try again.",
        });
        stop();
        return null;
      }

      streamOpened = true;
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let result: RunResult | null = null;

      /* One JSON object per line; a chunk may split one, so hold the tail. */
      for (;;) {
        const { done: finished, value } = await reader.read();
        if (finished) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.trim()) continue;

          let message: AnalysisStreamMessage;
          try {
            message = JSON.parse(line) as AnalysisStreamMessage;
          } catch {
            continue;
          }

          if (message.type === "stage") {
            setDone((current) => [...current, { key: message.key, note: message.note }]);
          } else if (message.type === "done") {
            result = message;
          } else if (message.type === "error") {
            setError({ message: message.error, hint: message.hint });
            stop();
            return null;
          }
        }
      }

      if (!result) {
        setError(LOST_MID_RUN);
        stop();
        return null;
      }

      return result;
    } catch (caught) {
      // An abort is the user's own doing, not a failure to report.
      if (caught instanceof DOMException && caught.name === "AbortError") return null;
      setError(
        streamOpened
          ? LOST_MID_RUN
          : {
              message: "The analysis didn't reach us.",
              hint: "Check your connection and try again — nothing was saved, and nothing you have entered is lost.",
            },
      );
      stop();
      return null;
    } finally {
      controller.current = null;
    }
  }, [clearTimer, stop]);

  return { running, showProgress, done, error, start, cancel, reset };
}

/* ------------------------------------------------------------ the list --- */

export function AnalysisProgress({
  done,
  title = "Analysing your fit",
  onCancel,
}: {
  done: { key: StageKey; note?: string }[];
  title?: string;
  onCancel?: () => void;
}) {
  const reduced = useReducedMotion();

  /*
   * "Current" is derived, not announced.
   *
   * The server reports completions only, so the step in progress is the one
   * after the last report. That makes the current marker unfakeable: it can
   * only move forward when real work has finished behind it.
   */
  const completed = done.length;
  const current = completed < ANALYSIS_STAGES.length ? completed : -1;
  const stage = current >= 0 ? ANALYSIS_STAGES[current] : null;

  return (
    <Card className="px-6 py-10">
      <p className="display text-h3 text-ink-strong">{title}</p>
      <p className="mt-1 text-body text-ink-muted" aria-live="polite">
        {stage
          ? stage.detail
          : "Putting your analysis together."}
      </p>

      <ol className="mt-7 space-y-4">
        {ANALYSIS_STAGES.map((entry, index) => {
          const report = done[index];
          const isDone = index < completed;
          const isCurrent = index === current;

          return (
            <li key={entry.key} className="flex items-start gap-3">
              <span
                className={cn(
                  "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full",
                  "transition-colors duration-[var(--dur-react)] ease-[var(--ease-out)]",
                  isDone
                    ? "bg-positive-fill text-ink-inverted"
                    : isCurrent
                      ? "bg-accent-soft"
                      : "bg-raised",
                )}
              >
                {isDone ? (
                  <Check className="size-3" strokeWidth={3} />
                ) : isCurrent ? (
                  <span
                    className={cn(
                      "size-1.5 rounded-full bg-accent",
                      reduced ? "" : "animate-pulse",
                    )}
                  />
                ) : (
                  <span className="size-1.5 rounded-full bg-line-strong" />
                )}
              </span>

              <div className="min-w-0 flex-1">
                <p
                  className={cn(
                    "text-body transition-colors duration-[var(--dur-react)]",
                    isDone || isCurrent ? "text-ink" : "text-ink-subtle",
                  )}
                >
                  {entry.label}
                </p>

                {/*
                  The note is the step's own finding, so it appears only once
                  that step has reported — never as a preview of what we expect
                  to find.
                */}
                {isDone && report?.note ? (
                  <motion.p
                    initial={reduced ? false : { opacity: 0, y: -2 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.18 }}
                    className="mt-0.5 text-caption text-ink-muted"
                  >
                    {report.note}
                  </motion.p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>

      <div className="mt-7 flex items-center justify-between gap-4 border-t border-line pt-5">
        <p className="text-caption text-ink-muted">
          Nothing for you to do — this finishes on its own.
        </p>
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            className="focus-ring inline-flex items-center gap-1.5 rounded px-2 py-1 text-caption text-ink-subtle transition-colors hover:text-ink"
          >
            <X className="size-3.5" />
            Cancel
          </button>
        ) : null}
      </div>
    </Card>
  );
}
