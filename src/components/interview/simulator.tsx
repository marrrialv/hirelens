"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Mic,
  MicOff,
  RotateCcw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Card, Caveat, Segments, Textarea } from "@/components/ui/primitives";
import { hasNamedCompany } from "@/lib/types";
import type { AnswerEvaluation, InterviewQuestion } from "@/lib/types";
import type { EvaluateResponse } from "@/app/api/interview/route";
import { Meter } from "@/components/ui/meter";
import { cn } from "@/lib/utils";
import { useSpeechInput } from "./use-speech-input";
import { useAudioLevel } from "./use-audio-level";
import { Orb, OrbStatus, type OrbState } from "./orb";

/**
 * The interview simulator.
 *
 * Framed as an interview, not a chat: one question at a time, an interviewer
 * panel rather than a message bubble, and no free-form conversation box. The
 * candidate answers, gets scored against a fixed rubric, and can retry — which
 * is what actually builds the skill.
 */

const RUBRIC: { key: keyof AnswerEvaluation["scores"]; label: string }[] = [
  { key: "technicalDepth", label: "Technical depth" },
  { key: "specificity", label: "Specificity" },
  { key: "structure", label: "Structure" },
  { key: "impact", label: "Impact" },
  { key: "communication", label: "Communication" },
];

export function InterviewSimulator({
  analysisId,
  company,
  role,
  questions,
}: {
  analysisId: string;
  company: string;
  role: string;
  questions: InterviewQuestion[];
}) {
  const [index, setIndex] = React.useState(0);
  const [answer, setAnswer] = React.useState("");
  const [sessionId, setSessionId] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<EvaluateResponse | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [history, setHistory] = React.useState<Record<string, number>>({});
  const [typing, setTyping] = React.useState(false);
  const audio = useAudioLevel();

  const question = questions[index];
  const speech = useSpeechInput((transcript) =>
    setAnswer((current) => (current ? `${current} ${transcript}` : transcript)),
  );

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/interview", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          analysisId,
          sessionId,
          questionId: question.id,
          answer,
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error ?? "Something went wrong.");
        return;
      }
      const evaluated = payload as EvaluateResponse;
      setSessionId(evaluated.sessionId);
      setResult(evaluated);
      setHistory((current) => ({
        ...current,
        [question.id]: Math.max(current[question.id] ?? 0, evaluated.evaluation.overall),
      }));
    } catch {
      setError("Your answer didn't reach us. Check your connection and retry.");
    } finally {
      setBusy(false);
    }
  }

  /**
   * Keeps the answer.
   *
   * This used to clear it. The feedback panel tells you precisely which
   * sentence was vague and which number was missing, and then "Try again"
   * deleted the text you were about to edit — so the only way to act on the
   * critique was to retype the whole answer from memory. Iteration is the
   * entire reason a practice mode exists.
   */
  function retry() {
    setResult(null);
  }

  function next() {
    setResult(null);
    setAnswer("");
    setIndex((current) => Math.min(current + 1, questions.length - 1));
  }

  const finished = index === questions.length - 1 && result;
  const answeredCount = Object.keys(history).length;

  /*
   * The orb's state is derived, never set by hand.
   *
   * Every value below is something the session already knows: `busy` is the
   * live evaluation request, `speech.listening` is the recogniser actually
   * running. Nothing here is a timer pretending to be a state, which is the
   * failure mode the brief called out — an orb that pulses identically whether
   * anything is happening or not.
   *
   * There is no `speaking` case yet because nothing speaks: no TTS is wired.
   * The state exists in the orb and stays unreachable until a voice provider
   * is connected, rather than being faked from a duration.
   */
  const orbState: OrbState = busy
    ? "thinking"
    : speech.listening
      ? "listening"
      : "idle";

  /** Voice starts the recogniser and the meter together; stopping ends both. */
  async function toggleVoice() {
    if (speech.listening) {
      speech.stop();
      audio.stop();
      return;
    }
    setTyping(false);
    speech.start();
    await audio.start();
  }

  return (
    <div className="space-y-5">
      {/*
        The room.

        The old screen led with a card, a label, a textarea and a "Speak"
        button — a form with a microphone bolted on, where the least important
        element was the largest. The hierarchy is now orb, question, state, and
        everything else is secondary chrome. Voice is the default interaction;
        typing is a named fallback rather than the main event.
      */}
      {!result ? (
        /*
          The room is dark, in either theme.

          `dark` here is not a preference — it is a scope. Every colour in this
          system comes from a custom property, so putting the class on this
          section flips the whole subtree to the dark palette and the text,
          borders and muted tiers all follow without a single override. What
          would otherwise be a pile of `text-white` exceptions is one class.

          It is dark because the object at the centre is an eclipse, and a
          corona on a white page is just a grey ring. This is the one screen in
          the product that is a *place* rather than a document, and it should
          feel like the lights went down.
        */
        <section className="dark relative overflow-hidden rounded-2xl border border-line bg-canvas px-5 py-10 sm:px-10 sm:py-12">
          {/* A pool of light behind the sphere, so the room has a centre. */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 size-[560px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
            style={{
              background:
                "radial-gradient(circle, hsl(210 40% 70% / 0.10) 0%, transparent 62%)",
            }}
          />
          {/*
            The room reads across, not down.

            Everything used to stack in one centred column — identity, progress,
            a 248px sphere, status, the question, then the controls — which put
            the question roughly 700px down the page. On a laptop you scrolled to
            read what you were being asked, in a screen whose entire job is to
            show you one question.

            Side by side, the sphere holds the left and the question sits at
            reading height beside it. The room is now about half as tall and the
            question is the first thing at eye level.
          */}
          <div className="relative mx-auto grid max-w-4xl grid-cols-1 items-center gap-10 lg:grid-cols-[auto_minmax(0,1fr)] lg:gap-14">
            <div className="flex flex-col items-center gap-5">
              <Orb state={orbState} levelRef={audio.levelRef} size={208} />
              <OrbStatus state={orbState} />
            </div>

            <div className="min-w-0 text-center lg:text-left">
              {/*
                Who you are interviewing with.

                `company` and `role` were accepted as props and never rendered —
                the room asked eight questions without once saying what the job
                was. That is the whole difference between a practice session and
                a form: an interview is *for* something, and the screen should
                not make you remember which tab you came from.
              */}
              <p className="microlabel">Interview preparation</p>
              <p className="mt-1.5 text-body text-ink-muted">
                {role}
                {hasNamedCompany(company) ? (
                  <>
                    <span className="text-ink-subtle"> · </span>
                    {company}
                  </>
                ) : null}
              </p>

              {/*
                The question re-enters when it changes. `key` on the id is what
                makes that happen — without it React updates the text in place
                and the reader never registers that anything moved on.
              */}
              <h2
                key={question.id}
                /*
                  `h3`, not `h2`.

                  At 44px a real question — "Walk me through where you have
                  demonstrated data modelling. What were the hard parts?" — ran
                  to five lines in this column, which is a wall rather than a
                  question. At 22px it lands in two, and it is still by far the
                  largest thing in a room where everything else is 13–15px, so
                  it reads as the focus without shouting.
                */
                className="display mt-5 text-balance text-h3 leading-snug text-ink-strong"
                style={{ animation: "question-in 520ms var(--ease-out) both" }}
              >
                {question.question}
              </h2>

              {/*
                Progress sits under the question rather than above the sphere:
                it is a footnote about the session, and it was previously the
                third thing read on a screen that asks one thing.
              */}
              <div className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 lg:justify-start">
                <Segments
                  className="w-32"
                  total={questions.length}
                  current={index}
                  label="Question progress"
                />
                <p className="tabular text-caption text-ink-muted">
                  Question {String(index + 1).padStart(2, "0")}
                  <span className="text-ink-subtle/60"> / </span>
                  {String(questions.length).padStart(2, "0")}
                </p>
              </div>

              <div className="mt-7 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
                {speech.supported ? (
                  <Button
                    size="lg"
                    variant={speech.listening ? "danger" : "primary"}
                    onClick={toggleVoice}
                  >
                    {speech.listening ? <MicOff /> : <Mic />}
                    {speech.listening ? "Stop answering" : "Answer out loud"}
                  </Button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setTyping((value) => !value)}
                  className="focus-ring rounded-full px-3 py-2 text-body text-ink-muted transition-colors hover:text-ink"
                >
                  {typing ? "Hide the text box" : "Prefer to type?"}
                </button>
              </div>

              {audio.state === "denied" ? (
                <p className="mt-4 text-caption text-caution">
                  Microphone access was declined, so the orb cannot follow your
                  voice. Typing scores exactly the same.
                </p>
              ) : null}
            </div>
          </div>
        </section>
      ) : null}

      {/* Answer or result */}
      {result ? (
        <ResultPanel
          evaluation={result.evaluation}
          attempt={result.attempt}
          answer={answer}
          onRetry={retry}
          onNext={next}
          isLast={index === questions.length - 1}
        />
      ) : (
        <Card className={cn("p-6", !typing && !answer && "hidden")}>
          <div className="flex items-center justify-between">
            <p className="text-body font-semibold text-ink">Your answer</p>
            <p className="text-caption text-ink-subtle">
              {answer.trim() ? `${answer.trim().split(/\s+/).length} words` : "Voice is transcribed here"}
            </p>
          </div>

          <Textarea
            rows={9}
            className="mt-3"
            value={answer}
            onChange={(event) => setAnswer(event.target.value)}
            placeholder="Answer as you would out loud — roughly 90 seconds. Context, what you decided, what changed as a result."
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="text-caption text-ink-subtle">
              {speech.listening ? (
                <span className="inline-flex items-center gap-1.5 text-negative">
                  <span className="size-1.5 animate-pulse rounded-full bg-negative" />
                  Listening…
                </span>
              ) : (
                <span className="tabular">
                  {answer.trim().split(/\s+/).filter(Boolean).length} words
                </span>
              )}
            </div>

            <Button
              onClick={submit}
              loading={busy}
              disabled={answer.trim().length < 20}
            >
              Submit answer
            </Button>
          </div>

          {!speech.supported ? (
            <Caveat>
              <span className="mt-3 block">
                Voice input isn&rsquo;t available in this browser. Typing your
                answer scores identically.
              </span>
            </Caveat>
          ) : null}

          {error ? (
            <p className="mt-3 text-body text-negative">{error}</p>
          ) : null}
        </Card>
      )}

      {finished ? (
        <Card className="p-6">
          <p className="display text-h3 text-ink-strong">
            You&rsquo;ve worked through all {questions.length} questions.
          </p>
          <p className="mt-1.5 text-body leading-relaxed text-ink-muted">
            You answered {answeredCount} of {questions.length}. Retrying the ones
            that scored lowest is where the improvement actually comes from.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button asChild variant="secondary">
              <Link href={`/analysis/${analysisId}/interview`}>
                Back to interview prep
              </Link>
            </Button>
            <Button variant="ghost" onClick={() => setIndex(0)}>
              <RotateCcw />
              Start again
            </Button>
          </div>
        </Card>
      ) : null}
    </div>
  );
}

function ResultPanel({
  evaluation,
  attempt,
  answer,
  onRetry,
  onNext,
  isLast,
}: {
  evaluation: AnswerEvaluation;
  attempt: number;
  answer: string;
  onRetry: () => void;
  onNext: () => void;
  isLast: boolean;
}) {
  /*
   * One debrief, not three cards.
   *
   * The feedback was an overall card, a "what worked" card and a "what to
   * change" card, stacked — which is the dashboard shape this screen is
   * specifically not supposed to have. After an interview answer nobody wants
   * three containers; they want to be told how it went, in order. One surface,
   * sections separated by space and by row dividers.
   */
  return (
    <div className="animate-fade-up">
      <div className="panel divide-y divide-line/60 overflow-hidden">
        <div className="p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="microlabel">Your answer, scored</p>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span
                  className={cn(
                    "tabular display text-figure-sm leading-none",
                    evaluation.overall >= 75
                      ? "text-positive"
                      : evaluation.overall >= 55
                        ? "text-ink"
                        : "text-caution",
                  )}
                >
                  {evaluation.overall}
                </span>
                <span className="tabular text-lead text-ink-subtle">/100</span>
              </div>
            </div>
            {attempt > 1 ? <Badge tone="neutral">Attempt {attempt}</Badge> : null}
          </div>

          <div className="mt-5 space-y-2">
            {RUBRIC.map((row) => {
              const value = evaluation.scores[row.key];
              return (
                <div key={row.key} className="flex items-center gap-3">
                  <span className="w-32 shrink-0 text-caption text-ink-muted">
                    {row.label}
                  </span>
                  <Meter
                    className="flex-1"
                    size="sm"
                    label={`${row.label} score`}
                    valueText={`${value} out of 100`}
                    segments={[
                      {
                        value,
                        className:
                          value >= 70
                            ? "bg-positive"
                            : value >= 55
                              ? "bg-caution"
                              : "bg-negative",
                      },
                    ]}
                  />
                  <span className="tabular w-7 shrink-0 text-right text-caption font-semibold text-ink">
                    {value}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {evaluation.strengths.length ? (
          <div className="p-6">
            <p className="microlabel mb-2.5">What worked</p>
            <ul className="space-y-2">
              {evaluation.strengths.map((strength) => (
                <li key={strength} className="flex gap-2.5">
                  <Check
                    className="mt-0.5 size-3.5 shrink-0 text-positive"
                    strokeWidth={2.5}
                  />
                  <span className="text-body leading-relaxed text-ink-muted">
                    {strength}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="p-6">
          <p className="microlabel mb-2.5">What was missing</p>
          <ul className="space-y-2.5">
            {evaluation.improvements.map((improvement) => (
              <li key={improvement} className="text-body leading-relaxed text-ink">
                {improvement}
              </li>
            ))}
          </ul>

          {evaluation.modelNote ? (
            <p className="mt-4 text-caption leading-relaxed text-ink-subtle">
              {evaluation.modelNote}
            </p>
          ) : null}
        </div>
      </div>

      <details className="group mt-5">
        <summary className="focus-ring cursor-pointer list-none rounded text-body text-ink-muted underline-offset-4 hover:underline">
          Show the answer you gave
        </summary>
        {/* A quotation of your own words, marked the way the rest of the product
            marks one — a quiet surface, not a box inside a box. */}
        <p className="quiet mt-3 whitespace-pre-wrap text-body leading-relaxed text-ink-muted">
          {answer}
        </p>
      </details>

      <div className="mt-6 flex flex-wrap gap-3">
        <Button variant="secondary" onClick={onRetry}>
          <RotateCcw />
          Try again
        </Button>
        {!isLast ? (
          <Button onClick={onNext}>
            Next question
            <ArrowRight />
          </Button>
        ) : null}
      </div>
    </div>
  );
}
