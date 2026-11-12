"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AlertCircle, ArrowRight, FileText, Link2, ListChecks } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Caveat, Note, Textarea, Input } from "@/components/ui/primitives";
import { AppCard } from "@/components/ui/app-card";
import {
  AnalysisProgress,
  useAnalysisRun,
} from "@/components/app/analysis-progress";
import type { ExistingCv } from "@/components/app/cv-upload";
import { cn } from "@/lib/utils";

/**
 * The analyse flow.
 *
 * The loading state is the pipeline's own progress, streamed from the server as
 * each step finishes. It used to be the real stage names on fake timing, which
 * meant the checklist and the work agreed only by coincidence.
 */

type Mode = "url" | "paste";

/**
 * A job that arrived from the inbox rather than being typed here.
 *
 * The text is carried, not just the id: the analysis still runs on text the
 * server receives in the request, exactly as a paste does, so an inbox capture
 * and a paste are the same operation on the same path. The id rides along only
 * so the inbox row can be marked done afterwards.
 */
export interface LeadPrefill {
  id: string;
  text: string;
  company: string | null;
  role: string | null;
  url: string | null;
}

export function AnalyzeForm({ cv, lead }: { cv: ExistingCv; lead?: LeadPrefill }) {
  const router = useRouter();
  const [mode, setMode] = React.useState<Mode>("paste");
  const [url, setUrl] = React.useState("");
  const [text, setText] = React.useState(lead?.text ?? "");
  const run = useAnalysisRun();
  const error = run.error;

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
    /*
     * A job opened from the inbox is not a draft.
     *
     * The saved draft is whatever was last typed on this screen; restoring it
     * over a capture the user just clicked "Analyse" on would silently analyse
     * the wrong listing. The capture wins, and the draft is left untouched for
     * the next visit that has no lead.
     */
    if (lead) {
      restored.current = true;
      return;
    }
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

  const ready = mode === "url" ? url.trim().length > 10 : text.trim().length >= 240;

  async function analyze() {
    const result = await run.start(
      mode === "url"
        ? { jobUrl: url.trim(), leadId: lead?.id }
        : { jobText: text.trim(), leadId: lead?.id },
    );
    if (!result) return;

    // The listing has become an analysis; the draft has served its purpose.
    try {
      sessionStorage.removeItem(DRAFT_KEY);
    } catch {
      /* Nothing to clean up if storage was unavailable. */
    }
    /*
     * A checked job comes back as a lens on your CV, not as a report on a
     * screen of its own. The CV is the home; the job is what you look at
     * it through.
     */
    router.push(`/analysis/${result.analysisId}`);
  }

  /*
   * The checklist replaces the form only once the wait is real — below that the
   * button's own busy state is the whole story, and swapping the screen out for
   * 200ms would be a flash rather than an explanation.
   *
   * Cancelling aborts the request and returns the form with everything still
   * typed in it: the listing is a page of text someone copied from another tab,
   * and a mistaken click must not cost them that.
   */
  if (run.showProgress) {
    return <AnalysisProgress done={run.done} onCancel={run.cancel} />;
  }

  return (
    <div className="space-y-5">
      <AppCard
        tint="sky"
        icon={ListChecks}
        title="The job"
        description="Paste the description, or give us a link and we’ll fetch it."
      >
        <div className="tile p-5">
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
                  aria-label="Job listing text"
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
      </AppCard>

      <AppCard icon={FileText} title="Your CV">
        <div className="tile flex items-center justify-between gap-4 px-5 py-4">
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
      </AppCard>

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
            {/*
              Some failures cannot be fixed by trying again — an expired session
              needs a sign-in, and a connection lost mid-run needs the dashboard,
              because the analysis it interrupted was probably saved anyway.
            */}
            {error.action ? (
              <Button asChild variant="secondary" size="sm" className="mt-3">
                <Link href={error.action.href}>{error.action.label}</Link>
              </Button>
            ) : null}
            {mode === "url" && !error.action ? (
              <Button
                variant="secondary"
                size="sm"
                className="mt-3"
                onClick={() => {
                  setMode("paste");
                  run.reset();
                }}
              >
                Paste the description instead
              </Button>
            ) : null}
          </div>
        </Note>
      ) : null}

      <div className="flex items-center gap-3">
        {/*
          Acknowledges the click in the same frame, before the checklist has
          decided whether this run is slow enough to explain.
        */}
        <Button
          size="lg"
          onClick={analyze}
          disabled={!ready}
          loading={run.running}
        >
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
