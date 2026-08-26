"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AlertCircle, ArrowRight, Check, FileText, Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, Caveat, Note, Textarea, Input } from "@/components/ui/primitives";
import { ANALYSIS_STAGES } from "@/lib/analysis/stages";
import type { ExistingCv } from "@/components/app/cv-upload";
import { cn } from "@/lib/utils";

/**
 * The analyse flow.
 *
 * The loading state names the actual stages of the pipeline rather than showing
 * an indeterminate spinner. Stages advance on a timer because the request is a
 * single round trip — but they are the real stage names in the real order, so
 * the candidate learns what the product does while they wait.
 */

type Mode = "url" | "paste";

export function AnalyzeForm({ cv }: { cv: ExistingCv }) {
  const router = useRouter();
  const [mode, setMode] = React.useState<Mode>("paste");
  const [url, setUrl] = React.useState("");
  const [text, setText] = React.useState("");
  const [running, setRunning] = React.useState(false);
  const [error, setError] = React.useState<{ message: string; hint: string | null } | null>(
    null,
  );

  /*
   * The pasted listing survives a reload, a mistake, and a change of mind.
   *
   * A job description is a page of text someone copied out of another tab. It
   * lived in React state only, so navigating away — or hitting an error and
   * going back — lost it, and the person had to go and find the listing again.
   * That is the most expensive thing this screen could do to someone, and it
   * costs two effects to fix.
   *
   * `sessionStorage`, not `localStorage`: a draft belongs to this sitting, and
   * a listing left behind on a shared machine is not something to persist.
   */
  const DRAFT_KEY = "hirelens:analyze-draft";

  /*
   * `restored` is load-bearing, not defensive.
   *
   * Both effects run in the same commit on mount, in declaration order. The
   * restore sets state, but the save below still sees the *initial* empty
   * values in that same pass — so it promptly wrote the empty form over the
   * draft it had just read. The reload appeared to work and the draft was gone.
   *
   * The flag makes the save wait until the restore has actually been applied.
   */
  const restored = React.useRef(false);

  React.useEffect(() => {
    try {
      const saved = sessionStorage.getItem(DRAFT_KEY);
      if (saved) {
        const draft = JSON.parse(saved) as { mode?: Mode; url?: string; text?: string };
        if (draft.mode === "url" || draft.mode === "paste") setMode(draft.mode);
        if (typeof draft.url === "string") setUrl(draft.url);
        if (typeof draft.text === "string") setText(draft.text);
      }
    } catch {
      /* A corrupt or unavailable store just means no draft. */
    } finally {
      restored.current = true;
    }
  }, []);

  React.useEffect(() => {
    if (!restored.current) return;
    try {
      if (!url.trim() && !text.trim()) sessionStorage.removeItem(DRAFT_KEY);
      else sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ mode, url, text }));
    } catch {
      /* Private mode, or storage disabled. The form still works. */
    }
  }, [mode, url, text]);

  /** Lets the running request be abandoned without abandoning the page. */
  const controller = React.useRef<AbortController | null>(null);

  function cancel() {
    controller.current?.abort();
    controller.current = null;
    setRunning(false);
  }

  const ready = mode === "url" ? url.trim().length > 10 : text.trim().length >= 240;

  async function analyze() {
    setRunning(true);
    setError(null);
    controller.current = new AbortController();

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "content-type": "application/json" },
        signal: controller.current.signal,
        body: JSON.stringify(
          mode === "url" ? { jobUrl: url.trim() } : { jobText: text.trim() },
        ),
      });

      /*
       * Read the body defensively, and separate "server failed" from "network
       * failed".
       *
       * A 500 from a crashed route has an empty body, so `response.json()`
       * threw and landed in the catch below — which blamed the user's
       * connection. Someone with perfect internet was told to check their
       * internet, while the actual fault was server-side and invisible. The
       * status code is right there; use it.
       */
      const payload = await response.json().catch(() => null);

      if (!response.ok) {
        setError(
          payload?.error
            ? { message: payload.error, hint: payload.hint ?? null }
            : {
                message: "Something went wrong on our side.",
                hint: `The analysis failed before it finished (error ${response.status}). Your CV and job description are unchanged — try again, and if it keeps happening the listing may be triggering a bug worth reporting.`,
              },
        );
        setRunning(false);
        return;
      }

      if (!payload?.analysisId) {
        setError({
          message: "Something went wrong on our side.",
          hint: "The analysis finished but came back incomplete. Try again.",
        });
        setRunning(false);
        return;
      }

      // The listing has become an analysis; the draft has served its purpose.
      try {
        sessionStorage.removeItem(DRAFT_KEY);
      } catch {
        /* Nothing to clean up if storage was unavailable. */
      }
      router.push(`/analysis/${payload.analysisId}`);
    } catch (error) {
      // An abort is the user's own decision, not a failure to report at them.
      if (error instanceof DOMException && error.name === "AbortError") return;

      // Only a genuine transport failure reaches here now.
      setError({
        message: "We couldn't reach the server.",
        hint: "Check your connection and try again — nothing you've entered is lost.",
      });
      setRunning(false);
    }
  }

  if (running) return <LoadingStages onCancel={cancel} />;

  return (
    <div className="space-y-6">
      <Card>
        <div className="px-5 pb-2 pt-5">
          <p className="display text-h3 text-ink-strong">
            The job
          </p>
          <p className="mt-1 text-body text-ink-muted">
            Paste the description, or give us a link and we&rsquo;ll fetch it.
          </p>
        </div>

        <div className="px-5 py-5">
          <div className="flex gap-1 rounded-full border border-line bg-raised p-1">
            {(
              [
                { key: "paste", label: "Paste job description", icon: FileText },
                { key: "url", label: "Paste job URL", icon: Link2 },
              ] as const
            ).map((option) => (
              <button
                key={option.key}
                type="button"
                onClick={() => setMode(option.key)}
                className={cn(
                  "focus-ring flex flex-1 items-center justify-center gap-2 rounded-full px-3 py-1.5 text-body transition-colors",
                  mode === option.key
                    ? "bg-surface font-semibold text-ink shadow-card"
                    : "text-ink-muted hover:text-ink",
                )}
              >
                <option.icon className="size-3.5" />
                {option.label}
              </button>
            ))}
          </div>

          <div className="mt-4">
            {mode === "url" ? (
              <div className="space-y-2">
                <Input
                  type="url"
                  value={url}
                  onChange={(event) => setUrl(event.target.value)}
                  placeholder="https://company.com/careers/senior-backend-engineer"
                />
                <Caveat>
                  Some job boards block automated requests, and many render
                  listings with JavaScript we can&rsquo;t execute. If the fetch
                  fails, pasting the text works just as well.
                </Caveat>
              </div>
            ) : (
              <div className="space-y-2">
                <Textarea
                  rows={14}
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  placeholder={
                    "Paste the full listing — title, company, requirements and responsibilities.\n\nThe more complete it is, the more precise the analysis."
                  }
                />
                <div className="flex items-center justify-between">
                  <Caveat>
                    Include the requirements section — it&rsquo;s what the score
                    is built from.
                  </Caveat>
                  <span
                    className={cn(
                      "tabular text-caption",
                      text.trim().length >= 240 ? "text-positive" : "text-ink-subtle",
                    )}
                  >
                    {text.trim().length} characters
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </Card>

      <Card>
        <div className="flex items-center justify-between gap-4 px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex size-8 shrink-0 items-center justify-center rounded bg-raised">
              <FileText className="size-4 text-ink-muted" />
            </div>
            <div className="min-w-0">
              <p className="text-body font-semibold text-ink">
                Using {cv.fileName}
              </p>
              <p className="truncate text-caption text-ink-muted">
                {cv.totalYears} years · {cv.skills.slice(0, 5).join(", ")}
              </p>
            </div>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link href="/profile">Change</Link>
          </Button>
        </div>
      </Card>

      {error ? (
        <Note
          tone="negative"
          icon={<AlertCircle className="size-4" />}
          title={error.message}
        >
          <div className="min-w-0">
            {error.hint ? (
              <p className="leading-relaxed">{error.hint}</p>
            ) : null}
            {mode === "url" ? (
              <Button
                variant="secondary"
                size="sm"
                className="mt-3"
                onClick={() => {
                  setMode("paste");
                  setError(null);
                }}
              >
                Paste the description instead
              </Button>
            ) : null}
          </div>
        </Note>
      ) : null}

      <div className="flex items-center gap-3">
        <Button size="lg" onClick={analyze} disabled={!ready}>
          Analyze my fit
          <ArrowRight />
        </Button>
        {!ready ? (
          <p className="text-body text-ink-subtle">
            {mode === "url"
              ? "Add a job URL to continue."
              : "Paste at least a few paragraphs of the listing."}
          </p>
        ) : null}
      </div>
    </div>
  );
}

/* ----------------------------------------------------------- Loading UI --- */

function LoadingStages({ onCancel }: { onCancel: () => void }) {
  const [active, setActive] = React.useState(0);

  React.useEffect(() => {
    // Stages advance on a gentle curve — quick at the start where parsing is
    // genuinely fast, slower on research where the real work happens.
    const delays = [420, 700, 900, 1500, 1100, 1400];
    let index = 0;
    let timer: ReturnType<typeof setTimeout>;

    /*
     * Advances one past the last stage, deliberately.
     *
     * This used to `return` at `index >= length`, which left the final stage
     * marked current forever: the pulsing dot never resolved into a tick, so a
     * request that outran the timer sat on an unfinished checklist. Letting the
     * index reach `length` marks every stage done and leaves the list complete
     * while the response lands.
     *
     * It is still a timer, not real progress — the request is a single round
     * trip. What it will not do is imply the pipeline stalled on its last step.
     */
    const advance = () => {
      index += 1;
      setActive(index);
      if (index >= ANALYSIS_STAGES.length) return;
      timer = setTimeout(advance, delays[index] ?? 1000);
    };

    timer = setTimeout(advance, delays[0]);
    return () => clearTimeout(timer);
  }, []);

  return (
    <Card className="px-6 py-10">
      <p className="display text-h3 text-ink-strong">
        Analysing your fit
      </p>
      <p className="mt-1 text-body text-ink-muted">
        This usually takes a few seconds.
      </p>

      <ol className="mt-7 space-y-4">
        {ANALYSIS_STAGES.map((stage, index) => {
          const done = index < active;
          const current = index === active;

          return (
            <li key={stage.key} className="flex items-center gap-3">
              <span
                className={cn(
                  "flex size-5 shrink-0 items-center justify-center rounded-full transition-colors duration-300",
                  done
                    ? "bg-positive text-ink-inverted"
                    : current
                      ? "bg-accent-soft"
                      : "bg-raised",
                )}
              >
                {done ? (
                  <Check className="size-3" strokeWidth={3} />
                ) : current ? (
                  <span className="size-1.5 animate-pulse rounded-full bg-accent" />
                ) : (
                  <span className="size-1.5 rounded-full bg-line-strong" />
                )}
              </span>
              <span
                className={cn(
                  "text-body transition-colors duration-300",
                  done || current ? "text-ink" : "text-ink-subtle",
                )}
              >
                {stage.label}
              </span>
              {current ? (
                <span className="text-body text-ink-subtle">…</span>
              ) : null}
            </li>
          );
        })}
      </ol>

      {/*
        A way out.

        The stages take a few seconds, and until now there was no control on
        this screen at all — the only escape from a run someone had started by
        mistake was the browser's back button, which left the request going and
        the listing lost. Cancelling aborts the request and returns the form
        with everything still typed in it.
      */}
      <div className="mt-8 flex items-center gap-4">
        <Button variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <p className="text-caption text-ink-subtle">
          Your job description is kept if you do.
        </p>
      </div>
    </Card>
  );
}
