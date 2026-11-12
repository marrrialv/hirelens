"use client";

import * as React from "react";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/primitives";
import type { OnboardingProfile } from "@/lib/types";
import type { ProfileState } from "@/app/(app)/profile/actions";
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

const YEAR_OPTIONS = ["Less than 1", "1–2", "3–5", "6–9", "10–14", "15+"];

export function ProfileForm({
  profile,
  action,
}: {
  profile: OnboardingProfile | null;
  action: (state: ProfileState, formData: FormData) => Promise<ProfileState>;
}) {
  const [state, formAction] = useActionState<ProfileState, FormData>(action, {
    error: null,
    saved: false,
  });

  return (
    <form action={formAction} className="space-y-5">
      <Field label="Target role" htmlFor="targetRole">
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

      <div className="space-y-2">
        <p className="text-body font-semibold text-ink">Preferred industries</p>
        <div className="flex flex-wrap gap-2">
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
        hint="Comma separated. We prioritise research on these."
      >
        <Input
          id="targetCompanies"
          name="targetCompanies"
          defaultValue={profile?.targetCompanies.join(", ")}
          placeholder="Stripe, Linear, Figma"
        />
      </Field>

      {state.error ? (
        <p className="text-body text-negative">{state.error}</p>
      ) : null}

      <div className="flex items-center gap-3">
        <SaveButton />
        {state.saved && !state.error ? (
          <span className="inline-flex items-center gap-1.5 text-body text-positive">
            <Check className="size-3.5" strokeWidth={2.5} />
            Saved
          </span>
        ) : null}
      </div>
    </form>
  );
}

function SaveButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? "Saving…" : "Save profile"}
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
        "cursor-pointer rounded-full border px-3 py-1.5 text-body transition-colors focus-within:ring-2 focus-within:ring-accent/60",
        checked
          ? "border-accent/30 bg-accent-soft font-semibold text-accent"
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
