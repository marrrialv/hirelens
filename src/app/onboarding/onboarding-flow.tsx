"use client";

import * as React from "react";
import { ArrowRight, FileText, Sparkles, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/primitives";
import { CvUpload, type ExistingCv } from "@/components/app/cv-upload";
import { completeOnboarding } from "./actions";

/**
 * Onboarding: one step, and it is the one that matters.
 *
 * ## What was removed, and why
 *
 * There were two steps. The first asked for target role, years of experience,
 * location, preferred industries and target companies — five fields, two of them
 * mandatory, standing between someone signing up and their first result.
 *
 * **Nothing read any of them.** `runAnalysis` takes a CV, a listing and a source
 * URL; the profile is never passed to it. The scoring engine's industry
 * comparison uses `cv.industries`, parsed from the CV itself, not the boxes
 * ticked here. Two of the labels made promises the product does not keep —
 * "Used to judge how transferable your background is" and "We'll prioritise
 * research on these".
 *
 * So the step cost every new user a form and bought them nothing, while telling
 * them two things that were not true. The fields still exist on the profile page
 * for anyone who wants to fill them in, and for the day something reads them.
 *
 * ## Why the CV step earns its place
 *
 * It is not friction; it is the product. Without a CV there is nothing to
 * compare a listing against, and the analysis route refuses to run. Saying that
 * plainly — and showing what happens next — is the difference between a gate and
 * a first step.
 */
export function OnboardingFlow({ name, cv }: { name: string; cv: ExistingCv | null }) {
  const [hasCv, setHasCv] = React.useState(Boolean(cv));
  const firstName = name.split(/\s+/)[0] ?? name;

  return (
    <div className="mx-auto w-full max-w-xl">
      <p className="eyebrow">One step to set up</p>
      <h1 className="mt-2 display text-h1 text-ink-strong">
        Welcome, {firstName}. Add your CV.
      </h1>
      <p className="mt-2 text-lead leading-relaxed text-ink-muted">
        Every analysis compares your CV against one specific listing, so this is
        the only thing we need before we can tell you anything useful.
      </p>

      <Card className="mt-8 p-6">
        <CvUpload existing={cv} compact onUploaded={() => setHasCv(true)} />
      </Card>

      {/*
        What happens next, before it happens.

        The step used to end with a button and no indication of what pressing it
        led to. Three lines is enough to answer "what am I signing up for" — and
        it sets the expectation that the next screen asks for a job, which is
        the one thing a new user cannot guess.
      */}
      <div className="mt-8">
        <p className="eyebrow mb-3">What happens next</p>
        <ol className="overflow-hidden rounded-xl bg-surface">
          <NextStep
            icon={<Target className="size-4" />}
            title="Pick a job"
            detail="Paste a listing, or give us a link to one."
            first
          />
          <NextStep
            icon={<Sparkles className="size-4" />}
            title="Get your analysis"
            detail="A score, every requirement checked against your CV, and what to change first."
          />
          <NextStep
            icon={<FileText className="size-4" />}
            title="Act on it"
            detail="Rewrite the lines that matter, then track the application."
          />
        </ol>
      </div>

      <form action={completeOnboarding} className="mt-8">
        <Button type="submit" size="lg" className="w-full" disabled={!hasCv}>
          {hasCv ? "Analyze my first job" : "Add a CV to continue"}
          {hasCv ? <ArrowRight /> : null}
        </Button>
      </form>
    </div>
  );
}

function NextStep({
  icon,
  title,
  detail,
  first = false,
}: {
  icon: React.ReactNode;
  title: string;
  detail: string;
  first?: boolean;
}) {
  return (
    <li
      className={[
        "flex items-start gap-3.5 px-5 py-4",
        first ? "" : "border-t border-line/60",
      ].join(" ")}
    >
      <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-sunken text-ink-muted">
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-body text-ink-strong">{title}</span>
        <span className="mt-0.5 block text-caption leading-relaxed text-ink-muted">
          {detail}
        </span>
      </span>
    </li>
  );
}
