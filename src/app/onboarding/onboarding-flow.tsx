"use client";

import * as React from "react";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, Field, Input, Select } from "@/components/ui/primitives";
import { CvUpload, type ExistingCv } from "@/components/app/cv-upload";
import type { OnboardingProfile } from "@/lib/types";
import { saveProfile, completeOnboarding, type OnboardingState } from "./actions";
import { cn } from "@/lib/utils";

const INDUSTRIES = [
  "Fintech / payments",
  "Developer tools / platform",
  "B2B SaaS",
  "Marketplace / commerce",
  "Healthcare",
  "Logistics",
  "Media & entertainment",
  "Security",
];

const YEAR_OPTIONS = [
  "Less than 1",
  "1–2",
  "3–5",
  "6–9",
  "10–14",
  "15+",
];

export function OnboardingFlow({
  name,
  profile,
  cv,
  initialStep,
}: {
  name: string;
  profile: OnboardingProfile | null;
  cv: ExistingCv | null;
  initialStep: "profile" | "cv";
}) {
  const [step, setStep] = React.useState<"profile" | "cv">(initialStep);
  const [hasCv, setHasCv] = React.useState(Boolean(cv));

  const [state, formAction] = useActionState<OnboardingState, FormData>(
    async (previous, formData) => {
      const result = await saveProfile(previous, formData);
      if (!result.error) setStep("cv");
      return result;
    },
    { error: null },
  );

  return (
    <div className="mx-auto w-full max-w-xl">
      <Steps current={step} />

      {step === "profile" ? (
        <div className="mt-8">
          <h1 className="display text-h1 text-ink-strong">
            Welcome, {name.split(/\s+/)[0]}
          </h1>
          <p className="mt-1.5 text-body leading-relaxed text-ink-muted">
            A few details so the analysis knows what you&rsquo;re aiming at. You
            can change all of this later.
          </p>

          <form action={formAction} className="mt-7 space-y-5">
            <Field
              label="What type of role are you targeting?"
              htmlFor="targetRole"
              hint="Be specific — 'Senior Backend Engineer' beats 'Engineering'."
            >
              <Input
                id="targetRole"
                name="targetRole"
                required
                defaultValue={profile?.targetRole}
                placeholder="Senior Backend Engineer"
              />
            </Field>

            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Years of experience" htmlFor="yearsExperience">
                <Select
                  id="yearsExperience"
                  name="yearsExperience"
                  defaultValue={profile?.yearsExperience ?? "3–5"}
                >
                  {YEAR_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field label="Location" htmlFor="location">
                <Input
                  id="location"
                  name="location"
                  required
                  defaultValue={profile?.location}
                  placeholder="New York, NY or Remote"
                />
              </Field>
            </div>

            <div className="space-y-1.5">
              <p className="text-body font-semibold text-ink">
                Preferred industries
              </p>
              <p className="text-body text-ink-muted">
                Optional. Used to judge how transferable your background is.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {INDUSTRIES.map((industry) => (
                  <IndustryChip
                    key={industry}
                    industry={industry}
                    defaultChecked={profile?.industries.includes(industry) ?? false}
                  />
                ))}
              </div>
            </div>

            <Field
              label="Target companies"
              htmlFor="targetCompanies"
              hint="Optional, comma separated. We'll prioritise research on these."
            >
              <Input
                id="targetCompanies"
                name="targetCompanies"
                defaultValue={profile?.targetCompanies.join(", ")}
                placeholder="Stripe, Linear, Ramp"
              />
            </Field>

            {state.error ? (
              <p className="text-body text-negative">{state.error}</p>
            ) : null}

            <ContinueButton />
          </form>
        </div>
      ) : (
        <div className="mt-8">
          <h1 className="display text-h1 text-ink-strong">
            Add your CV
          </h1>
          <p className="mt-1.5 text-body leading-relaxed text-ink-muted">
            This is what every analysis compares against. Nothing else in the
            product works without it.
          </p>

          <Card className="mt-7 p-6">
            <CvUpload
              existing={cv}
              compact
              onUploaded={() => setHasCv(true)}
            />
          </Card>

          <div className="mt-6 flex items-center justify-between gap-3">
            <Button variant="ghost" onClick={() => setStep("profile")}>
              <ArrowLeft />
              Back
            </Button>
            <form action={completeOnboarding}>
              <Button type="submit" size="lg" disabled={!hasCv}>
                Analyze my first job
                <ArrowRight />
              </Button>
            </form>
          </div>

          {!hasCv ? (
            <p className="mt-3 text-right text-caption text-ink-subtle">
              Add a CV to continue.
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}

function ContinueButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" className="w-full" disabled={pending}>
      {pending ? "Saving…" : "Continue"}
      {pending ? null : <ArrowRight />}
    </Button>
  );
}

function IndustryChip({
  industry,
  defaultChecked,
}: {
  industry: string;
  defaultChecked: boolean;
}) {
  const [checked, setChecked] = React.useState(defaultChecked);
  return (
    <label
      className={cn(
        "focus-within:ring-2 focus-within:ring-accent/60 cursor-pointer rounded-full border px-3 py-1.5 text-body transition-colors",
        checked
          ? "border-dark bg-dark text-ink-inverted"
          : "border-line-strong bg-surface text-ink-muted hover:border-ink-subtle hover:text-ink",
      )}
    >
      <input
        type="checkbox"
        name="industries"
        value={industry}
        checked={checked}
        onChange={(event) => setChecked(event.target.checked)}
        className="sr-only"
      />
      {industry}
    </label>
  );
}

function Steps({ current }: { current: "profile" | "cv" }) {
  const steps = [
    { key: "profile", label: "About your search" },
    { key: "cv", label: "Your CV" },
  ] as const;

  return (
    <ol className="flex items-center gap-3">
      {steps.map((step, index) => {
        const isCurrent = step.key === current;
        const isDone = current === "cv" && step.key === "profile";
        return (
          <li key={step.key} className="flex items-center gap-3">
            <span className="flex items-center gap-2">
              <span
                className={cn(
                  "flex size-5 items-center justify-center rounded-full text-meta font-semibold",
                  isDone
                    ? "bg-positive text-ink-inverted"
                    : isCurrent
                      ? "bg-dark text-ink-inverted"
                      : "bg-raised text-ink-subtle",
                )}
              >
                {isDone ? <Check className="size-3" strokeWidth={3} /> : index + 1}
              </span>
              <span
                className={cn(
                  "text-body",
                  isCurrent ? "font-semibold text-ink" : "text-ink-muted",
                )}
              >
                {step.label}
              </span>
            </span>
            {index < steps.length - 1 ? (
              <span className="h-px w-8 bg-line" />
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
