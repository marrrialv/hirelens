"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion } from "motion/react";
import { useReducedMotion } from "@/components/motion/use-reduced-motion";
import { AlertCircle, ArrowLeft, ArrowRight, Check, FileText, Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, Caveat, Input, Note, Textarea } from "@/components/ui/primitives";
import { CvUpload, type ExistingCv } from "@/components/app/cv-upload";
import { AnalysisProgress, useAnalysisRun } from "@/components/app/analysis-progress";
import { completeOnboarding, markOnboarded } from "./actions";
import { cn } from "@/lib/utils";
import { TextReveal } from "@/components/motion/text-reveal";

/**
 * Onboarding: two decisions, ending in the thing the user came for.
 *
 * ## What this replaced, and the reasoning
 *
 * First it was two steps — five profile fields nobody read, then the CV. The
 * profile step was deleted because `runAnalysis` never receives a profile:
 * every one of those fields cost a new user a form and bought them nothing,
 * and two of the labels promised things the product does not do.
 *
 * What was left was a single CV step that **ended before producing anything**.
 * It collected the CV, then handed the user to `/analyze` to paste a listing —
 * so the path to a first result spanned two disconnected experiences, and the
 * one called "onboarding" finished without an outcome.
 *
 * An analysis needs a CV *and* a listing. Asking for the listing is not asking
 * a question because we can; it is the other half of the answer. So the flow is
 * now the two things the result actually requires, in order, ending on the
 * result itself.
 *
 * ## One decision at a time
 *
 * Each step asks for exactly one thing and shows what it did with it. The CV
 * step reports what was read back — years, skills, roles — before moving on,
 * because "we got your file" is not the same as "we understood it". The job
 * step states the one quality bar that matters (include the requirements) and
 * counts toward it live.
 *
 * ## The last screen before the wait
 *
 * Step two ends by naming what is about to be produced. Someone who has spent
 * ninety seconds on a form deserves to know what it buys before the spinner
 * starts, and the list is the honest one: it is what the analysis page actually
 * contains.
 */

type Step = "cv" | "job";

export function OnboardingFlow({ name, cv }: { name: string; cv: ExistingCv | null }) {
  const router = useRouter();
  const reduced = useReducedMotion();

  const [step, setStep] = React.useState<Step>(cv ? "job" : "cv");
  const [cvSummary, setCvSummary] = React.useState<ExistingCv | null>(cv);

  const [mode, setMode] = React.useState<"paste" | "url">("paste");
  const [text, setText] = React.useState("");
  const [url, setUrl] = React.useState("");
  const run = useAnalysisRun();
  const error = run.error;

  const firstName = name.split(/\s+/)[0] ?? name;
  const ready = mode === "url" ? url.trim().length > 10 : text.trim().length >= 240;

  /*
   * The listing survives a reload, as it does on the analyse page.
   *
   * Someone part-way through onboarding is the *most* likely person to lose
   * their work — they are exploring, they have another tab open with the
   * listing in it, and they have no reason yet to trust that we kept anything.
   */
  const DRAFT_KEY = "hirelens:onboarding-job";
  const restored = React.useRef(false);

  React.useEffect(() => {
    try {
      const saved = sessionStorage.getItem(DRAFT_KEY);
      if (saved) {
        const draft = JSON.parse(saved) as { mode?: "paste" | "url"; text?: string; url?: string };
        if (draft.mode === "paste" || draft.mode === "url") setMode(draft.mode);
        if (typeof draft.text === "string") setText(draft.text);
        if (typeof draft.url === "string") setUrl(draft.url);
      }
    } catch {
      /* No draft is a fine outcome. */
    } finally {
      restored.current = true;
    }
  }, []);

  React.useEffect(() => {
    if (!restored.current) return;
    try {
      if (!text.trim() && !url.trim()) sessionStorage.removeItem(DRAFT_KEY);
      else sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ mode, text, url }));
    } catch {
      /* Storage unavailable; the form still works. */
    }
  }, [mode, text, url]);

  async function analyse() {
    /*
     * Setup is recorded before the analysis, and without navigating.
     *
     * The signed-in layout bounces anyone still un-onboarded back to this
     * screen — so an analysis that finished would land on its own result page
     * and be redirected straight off it. `markOnboarded` sets the flag and
     * returns; `completeOnboarding` redirects, which is why it is not used here.
     */
    await markOnboarded();

    const result = await run.start(
      mode === "url" ? { jobUrl: url.trim() } : { jobText: text.trim() },
    );
    if (!result) return;

    try {
      sessionStorage.removeItem(DRAFT_KEY);
    } catch {
      /* Nothing to clear. */
    }
    router.push(`/analysis/${result.analysisId}`);
  }

  /*
   * No cancel here, unlike the analyze form.
   *
   * This is the last step of setup and there is nothing to go back to that
   * would be worth the confusion — the listing is already saved as a draft, and
   * the escape hatch below the form is the deliberate way out.
   */
  if (run.showProgress) {
    return (
      <div className="mx-auto w-full max-w-xl">
        <AnalysisProgress
          done={run.done}
          title="Reading the listing against your CV"
        />
      </div>
    );
  }

  return (
    /* On a card, like sign-up before it and the dashboard after it. */
    <div className="panel mx-auto w-full max-w-xl p-6 sm:p-8">
      <Progress step={step} reduced={Boolean(reduced)} />

      {/*
        The incoming step animates; nothing waits for the outgoing one.

        This was `AnimatePresence mode="wait"`, which holds the next step until
        the previous one's *exit animation completes* — and completion is
        driven by requestAnimationFrame. In a backgrounded tab rAF never fires,
        so the exit never finishes and the flow stalls on step one with no way
        forward: the upload succeeded, the tick appeared, and the next screen
        never arrived.

        A navigational state change must not depend on an animation finishing.
        Keying a single motion.div gives the same fade-and-rise on arrival with
        nothing to wait for.
      */}
      <div>
        <motion.div
          key={step}
          initial={reduced ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: [0.4, 0, 0.6, 1] }}
        >
          {step === "cv" ? (
            <section className="mt-8">
              <h1 className="display-lg text-h1 text-ink-strong">
                <TextReveal text={`Hi ${firstName}. Let’s set up your search.`} />
              </h1>
              {/*
                Says the one thing the component below does not.

                An earlier draft repeated both the privacy line and the accepted
                formats, each of which `CvUpload` already states — so the screen
                said the same two things twice within 200 pixels. Redundant
                microcopy is the fastest way to make a considered screen feel
                assembled.
              */}
              <p className="mt-2.5 text-lead leading-relaxed text-ink-muted">
                Two steps to your first Application X-Ray: what your CV proves
                for a real job, what is missing, and what to change first.
                Start with your CV. We read it once and measure every job you
                check against it.
              </p>

              <Card tone="filled" className="mt-7 p-6">
                <CvUpload
                  existing={cvSummary}
                  compact
                  onUploaded={(result) => {
                    setCvSummary({
                      fileName: result.fileName,
                      uploadedAt: result.uploadedAt,
                      totalYears: result.totalYears,
                      skills: [],
                    });
                    // A beat, so the reader sees what was understood before the
                    // screen changes under them.
                    setTimeout(() => setStep("job"), 1400);
                  }}
                />
              </Card>

              {/*
                The one piece of guidance the drop zone does not already give,
                and the one that actually prevents a failed upload.
              */}
              <Caveat>
                <span className="mt-4 block">
                  A text-based export reads far better than a scan or a photo.
                  If yours is scanned, use <strong>Paste text</strong> instead —
                  it works just as well.
                </span>
              </Caveat>
            </section>
          ) : (
            <section className="mt-8">
              <h1 className="display-lg text-h1 text-ink-strong">
                <TextReveal text="Now, a job you want." />
              </h1>
              <p className="mt-2.5 text-lead leading-relaxed text-ink-muted">
                One specific listing. The analysis is only as good as what the
                listing says it wants, so paste the whole thing — requirements
                included.
              </p>

              {/*
                Proof the CV was read, carried forward.

                Step one showed what was parsed for 900ms and then advanced —
                walked through as a new user, the file was accepted and the
                screen changed, and there was no evidence anywhere that anything
                had been understood. Nine hundred milliseconds is long enough to
                notice a change, not to read three facts you were not yet
                looking for.

                Repeating it here costs one line, removes the dependency on
                catching a transition, and answers the question a person
                actually holds at this point: is it using my CV, and did it get
                it right?
              */}
              {cvSummary ? (
                <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-body text-ink-muted">
                  <Check className="size-3.5 shrink-0 text-positive" strokeWidth={3} />
                  <span>
                    Reading <span className="text-ink">{cvSummary.fileName}</span> —{" "}
                    {cvSummary.totalYears} years of experience detected.
                  </span>
                  <button
                    type="button"
                    onClick={() => setStep("cv")}
                    className="focus-ring rounded text-ink-subtle underline underline-offset-4 transition-colors hover:text-ink"
                  >
                    Use a different file
                  </button>
                </p>
              ) : null}

              <Card tone="filled" className="mt-7 p-5">
                <div className="flex gap-1 rounded-full border border-line bg-raised p-1">
                  {(
                    [
                      { key: "paste", label: "Paste the description", icon: FileText },
                      { key: "url", label: "Use a link", icon: Link2 },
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
                        Many boards block automated requests or render listings
                        with JavaScript we can&rsquo;t run. If the fetch fails,
                        pasting works just as well.
                      </Caveat>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <Textarea
                        rows={11}
                        value={text}
                        onChange={(event) => setText(event.target.value)}
                        placeholder={
                          "Paste the full listing — title, company, requirements and responsibilities.\n\nThe requirements section is what the score is built from."
                        }
                      />
                      <div className="flex items-center justify-between gap-3">
                        <Caveat>Include the requirements section.</Caveat>
                        {/*
                          Progress toward a threshold, not a raw count. "412
                          characters" tells someone nothing about whether they
                          have pasted enough; "enough to analyse" does.
                        */}
                        <span
                          className={cn(
                            "tabular shrink-0 text-caption",
                            text.trim().length >= 240 ? "text-positive" : "text-ink-subtle",
                          )}
                        >
                          {text.trim().length >= 240
                            ? "Enough to analyse"
                            : `${Math.max(0, 240 - text.trim().length)} more characters`}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </Card>

              <WhatYouGet />

              {error ? (
                <Note
                  className="mt-6"
                  tone="negative"
                  icon={<AlertCircle className="size-4" />}
                  title={error.message}
                >
                  {error.hint ? <p className="leading-relaxed">{error.hint}</p> : null}
                  {error.action ? (
                    <Button asChild variant="secondary" size="sm" className="mt-3">
                      <Link href={error.action.href}>{error.action.label}</Link>
                    </Button>
                  ) : null}
                </Note>
              ) : null}

              <div className="mt-7 flex items-center justify-between gap-3">
                <Button variant="ghost" onClick={() => setStep("cv")}>
                  <ArrowLeft />
                  Back
                </Button>
                <Button size="lg" onClick={analyse} disabled={!ready} loading={run.running}>
                  Analyse my fit
                  <ArrowRight />
                </Button>
              </div>
              {!ready ? (
                <p className="mt-2.5 text-right text-caption text-ink-subtle">
                  {mode === "url"
                    ? "Add a link to continue."
                    : "Paste a few more paragraphs to continue."}
                </p>
              ) : null}

              {/*
                A way out that is not a dead end.

                Some people arrive without a listing to hand. Forcing them to
                find one before they can see the product is the kind of gate
                that loses someone who was otherwise sold — and their CV is
                already saved, so there is nothing to lose by letting them in.
              */}
              <form action={completeOnboarding} className="mt-6 text-center">
                <button
                  type="submit"
                  className="focus-ring inline-flex min-h-11 items-center rounded px-3 text-caption text-ink-subtle underline-offset-4 transition-colors hover:text-ink-muted hover:underline"
                >
                  I don&rsquo;t have a listing to hand — take me to the app
                </button>
              </form>
            </section>
          )}
        </motion.div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------- Progress --- */

/*
 * The two steps, and where they lead. "Your X-Ray" is never the current
 * step on this screen — reaching it is leaving this screen — but naming it
 * says what the two minutes buy before they are spent.
 */
const STEPS: { key: Step | "result"; label: string }[] = [
  { key: "cv", label: "Your CV" },
  { key: "job", label: "The job" },
  { key: "result", label: "Your X-Ray" },
];

/**
 * Where you are, and how much is left.
 *
 * Two steps and a stated time. "About 2 minutes" is the single most useful
 * thing on the screen for someone deciding whether to start now or later, and
 * it is honest: an upload and a paste is what it is.
 */
function Progress({ step, reduced }: { step: Step; reduced: boolean }) {
  const index = STEPS.findIndex((entry) => entry.key === step);

  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <p className="eyebrow">Setting up</p>
        <p className="text-caption text-ink-subtle">About 2 minutes</p>
      </div>

      <ol className="mt-3 flex items-center gap-3">
        {STEPS.map((entry, position) => {
          const done = position < index;
          const current = position === index;
          return (
            <li key={entry.key} className="flex flex-1 items-center gap-2.5">
              <span
                className={cn(
                  "grid size-5 shrink-0 place-items-center rounded-full text-meta transition-colors duration-[var(--dur-fast)]",
                  done
                    ? "bg-positive-fill text-ink-inverted"
                    : current
                      ? "bg-accent-fill text-ink-inverted"
                      : "bg-sunken text-ink-subtle",
                )}
              >
                {done ? <Check className="size-3" strokeWidth={3} /> : position + 1}
              </span>
              <span
                className={cn(
                  "text-caption transition-colors duration-[var(--dur-fast)]",
                  current ? "text-ink-strong" : "text-ink-subtle",
                )}
              >
                {entry.label}
              </span>
              {position < STEPS.length - 1 ? (
                <span className="relative h-px flex-1 bg-line">
                  <motion.span
                    className="absolute inset-y-0 left-0 bg-positive-fill"
                    initial={reduced ? false : { width: 0 }}
                    animate={{ width: done ? "100%" : "0%" }}
                    transition={{ duration: 0.4, ease: [0.4, 0, 0.6, 1] }}
                  />
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/* --------------------------------------------------------- Expectations --- */

/**
 * What the next screen contains, named before the wait starts.
 *
 * Deliberately the real contents of the analysis page rather than a list of
 * benefits. Someone who has spent ninety seconds on a form is owed a specific
 * answer to "what does this buy me", and a specific answer is also the one that
 * survives contact with the result.
 */
function WhatYouGet() {
  const items = [
    "A score out of 100, and the seven things it is made of",
    "Every requirement in the listing, checked against a line in your CV",
    "Your three biggest gaps, each quoting the listing and your own wording",
    "What to change first — the biggest gain for the least time",
    "Interview questions drawn from the gaps, not a generic bank",
  ];

  return (
    <div className="mt-7">
      <p className="eyebrow mb-3">What you&rsquo;ll get, in about a minute</p>
      <ul className="overflow-hidden rounded-2xl bg-raised">
        {items.map((item, index) => (
          <li
            key={item}
            className={cn(
              "flex items-start gap-3 px-5 py-3",
              index ? "border-t border-line/60" : "",
            )}
          >
            <Check className="mt-0.5 size-3.5 shrink-0 text-positive" strokeWidth={2.5} />
            <span className="text-body leading-relaxed text-ink-muted">{item}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-caption leading-relaxed text-ink-subtle">
        The score measures how well your CV shows what this job asks for.
        It is not a prediction of whether you will be interviewed or hired.
      </p>
    </div>
  );
}
