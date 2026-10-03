"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, Plus, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/primitives";
import { formatDate } from "@/lib/utils";
import { cn } from "@/lib/utils";
import type { LinkedInProfile, ProfileDiff } from "@/lib/types";
import {
  applyLinkedInMerge,
  discardLinkedInImport,
} from "@/app/(app)/profile/linkedin-actions";

/**
 * Importing a LinkedIn export, and choosing what to take from it.
 *
 * ## Why this asks for a file instead of offering a button
 *
 * Everyone expects "Connect LinkedIn". It cannot be built: positions and skills
 * need a paid partner tier, and even with it LinkedIn's terms cap storage of
 * member profile data at 24 hours — so a product that needs the profile to
 * persist cannot use the API at any price. The member's own export has no such
 * limit, because it is their data being handed over directly.
 *
 * That is a worse first step and a better product, and the screen says so
 * rather than leaving people wondering why there is no button.
 *
 * ## The comparison is the point
 *
 * Nothing merges on upload. What comes back is the difference between the
 * export and the CV — the roles LinkedIn has that the CV does not, the skills
 * on one and not the other — and each is a checkbox. Silently overwriting a CV
 * with a LinkedIn profile would be the easy build and the wrong one: people
 * keep two documents on purpose, and the disagreement between them is exactly
 * what the analysis engine scores.
 */

interface ImportSummary {
  importedAt: string;
  fileName: string;
  positions: number;
  skills: number;
  skipped: string[];
  warnings: string[];
}

export function LinkedInImport({
  summary,
  diff,
  hasCv,
}: {
  summary: ImportSummary | null;
  diff: ProfileDiff | null;
  hasCv: boolean;
}) {
  const router = useRouter();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<{ message: string; hint: string | null } | null>(
    null,
  );

  async function upload(file: File) {
    setBusy(true);
    setError(null);

    const body = new FormData();
    body.append("archive", file);

    try {
      const response = await fetch("/api/linkedin", { method: "POST", body });
      const payload = (await response.json()) as { error?: string; hint?: string | null };
      if (!response.ok) {
        setError({ message: payload.error ?? "That didn't work.", hint: payload.hint ?? null });
        return;
      }
      router.refresh();
    } catch {
      setError({
        message: "We couldn't reach the server.",
        hint: "Check your connection and try again.",
      });
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  /* ------------------------------------------------------------ no import --- */

  if (!summary || !diff) {
    return (
      <div className="tile p-6">
        <p className="display text-h3 text-ink-strong">
          Bring in what LinkedIn already knows
        </p>
        <p className="mt-1.5 max-w-xl text-body leading-relaxed text-ink-muted">
          Your profile usually holds roles and dates your CV leaves out. Import
          it and we&rsquo;ll show you the difference — you pick what to keep.
        </p>

        {/*
          The instructions matter more than the button.

          LinkedIn's default option takes up to 24 hours; the one that asks for
          specific files usually arrives in minutes. Telling people which to
          pick is the difference between finishing this today and abandoning it.
        */}
        <ol className="mt-5 space-y-2.5">
          <Step n={1}>
            On LinkedIn, open{" "}
            <span className="text-ink-strong">
              Settings &amp; Privacy → Data privacy → Get a copy of your data
            </span>
            .
          </Step>
          <Step n={2}>
            Choose{" "}
            <span className="text-ink-strong">
              &ldquo;Want something in particular?&rdquo;
            </span>{" "}
            and tick <span className="text-ink-strong">Positions</span>,{" "}
            <span className="text-ink-strong">Skills</span>,{" "}
            <span className="text-ink-strong">Education</span> and{" "}
            <span className="text-ink-strong">Profile</span>. That version usually
            arrives in minutes; the full archive can take a day.
          </Step>
          <Step n={3}>Upload the .zip here, without unzipping it.</Step>
        </ol>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <input
            ref={inputRef}
            type="file"
            accept=".zip,application/zip"
            className="sr-only"
            id="linkedin-archive"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void upload(file);
            }}
          />
          <Button
            type="button"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
          >
            <Upload className="size-4" aria-hidden />
            {busy ? "Reading…" : "Upload LinkedIn archive"}
          </Button>
          {!hasCv ? (
            <span className="text-caption text-ink-subtle">
              Add a CV first and we can compare the two.
            </span>
          ) : null}
        </div>

        <p className="mt-4 max-w-xl text-caption leading-relaxed text-ink-subtle">
          We read four files from the archive — your positions, skills, education
          and profile. Your connections and messages are never opened, and the
          archive itself is not stored.
        </p>

        {error ? <Problem {...error} /> : null}
      </div>
    );
  }

  /* --------------------------------------------------------- the comparison --- */

  const nothingNew = diff.newRoles.length === 0 && diff.newSkills.length === 0;

  return (
    <div className="space-y-4">
      <div className="tile p-6">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div className="min-w-0">
            <p className="display text-h3 text-ink-strong">
              {nothingNew
                ? "Your CV already covers your profile"
                : "What LinkedIn has that your CV doesn't"}
            </p>
            <p className="mt-1 text-caption text-ink-subtle">
              Imported {formatDate(summary.importedAt)} · {summary.positions}{" "}
              {summary.positions === 1 ? "position" : "positions"}, {summary.skills}{" "}
              skills
            </p>
          </div>
          <form action={discardLinkedInImport}>
            <Button type="submit" size="sm" variant="ghost">
              Remove import
            </Button>
          </form>
        </div>

        {/*
          Two totals side by side.

          This is usually the line that makes someone act: a CV showing six
          years against a profile showing nine means the CV is leaving three
          years of evidence on the table, and every analysis has been scored
          against the smaller number.
        */}
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <Figure label="Your CV" value={`${diff.cvYears} years`} />
          <Figure
            label="Your LinkedIn profile"
            value={`${diff.linkedInYears} years`}
            lifted={diff.linkedInYears > diff.cvYears}
          />
        </div>
      </div>

      {nothingNew ? (
        <div className="tile p-6">
          <p className="text-body leading-relaxed text-ink-muted">
            Every role and skill on your profile is already in your CV. Nothing
            to add — which is a good sign.
          </p>
        </div>
      ) : (
        <form action={applyLinkedInMerge}>
          <div className="tile p-6">
            {diff.newRoles.length ? (
              <fieldset>
                <legend className="eyebrow mb-3">
                  Roles to add ({diff.newRoles.length})
                </legend>
                <ul className="space-y-2.5">
                  {diff.newRoles.map((role, index) => (
                    <li key={`${role.company}-${role.title}-${index}`}>
                      <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line px-4 py-3.5 transition-colors hover:border-line-strong">
                        <input
                          type="checkbox"
                          name="role"
                          value={index}
                          defaultChecked
                          className="mt-1 size-4 shrink-0 accent-accent"
                        />
                        <span className="min-w-0">
                          <span className="block text-body text-ink-strong">
                            {role.title}
                          </span>
                          <span className="block text-caption text-ink-muted">
                            {role.company}
                            {role.startedOn
                              ? ` · ${role.startedOn} – ${role.finishedOn ?? "present"}`
                              : ""}
                          </span>
                          {role.description ? (
                            <span className="mt-1 block line-clamp-2 text-caption leading-relaxed text-ink-subtle">
                              {role.description}
                            </span>
                          ) : (
                            <span className="mt-1 block text-caption text-ink-subtle">
                              No description on LinkedIn — it will be added as a
                              role with dates, but nothing to evidence it.
                            </span>
                          )}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </fieldset>
            ) : null}

            {diff.newSkills.length ? (
              <fieldset className={cn(diff.newRoles.length && "mt-6")}>
                <legend className="eyebrow mb-3">
                  Skills to add ({diff.newSkills.length})
                </legend>
                <div className="flex flex-wrap gap-2">
                  {diff.newSkills.map((skill) => (
                    <label
                      key={skill}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-pill border border-line px-3 py-1.5 text-caption text-ink transition-colors hover:border-line-strong"
                    >
                      <input
                        type="checkbox"
                        name="skill"
                        value={skill}
                        defaultChecked
                        className="size-3.5 accent-accent"
                      />
                      {skill}
                    </label>
                  ))}
                </div>
                <p className="mt-3 max-w-xl text-caption leading-relaxed text-ink-subtle">
                  A skill added this way is a claim, not evidence — it lands in
                  your skills list, not inside a role. Analyses count the two
                  differently, and that is deliberate.
                </p>
              </fieldset>
            ) : null}

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Button type="submit">
                <Plus className="size-4" aria-hidden />
                Add to my CV
              </Button>
              <span className="text-caption text-ink-subtle">
                Your CV text is updated, so future analyses use it.
              </span>
            </div>
          </div>
        </form>
      )}

      {diff.cvOnlyRoles.length || diff.cvOnlySkills.length ? (
        <div className="tile p-6">
          <p className="eyebrow mb-3">Only in your CV</p>
          <p className="max-w-xl text-caption leading-relaxed text-ink-muted">
            {diff.cvOnlyRoles.length
              ? `${diff.cvOnlyRoles.map((role) => `${role.title} at ${role.company}`).join(", ")}. `
              : ""}
            {diff.cvOnlySkills.length
              ? `${diff.cvOnlySkills.slice(0, 12).join(", ")}${diff.cvOnlySkills.length > 12 ? "…" : ""}. `
              : ""}
            Nothing to do here — it is listed so you can see the comparison runs
            both ways. Your CV is never edited down.
          </p>
        </div>
      ) : null}

      {summary.skipped.length ? (
        <details className="rounded-xl border border-line px-4 py-3">
          <summary className="cursor-pointer text-caption text-ink-muted">
            {summary.skipped.length} files in the archive were not opened
          </summary>
          <p className="mt-2.5 text-caption leading-relaxed text-ink-subtle">
            {summary.skipped.join(", ")}
          </p>
        </details>
      ) : null}
    </div>
  );
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-sunken text-meta text-ink-muted">
        {n}
      </span>
      <span className="text-body leading-relaxed text-ink-muted">{children}</span>
    </li>
  );
}

function Figure({
  label,
  value,
  lifted = false,
}: {
  label: string;
  value: string;
  lifted?: boolean;
}) {
  return (
    <div className="rounded-xl bg-raised/70 px-4 py-3.5">
      <p className="text-caption text-ink-subtle">{label}</p>
      <p className="mt-0.5 flex items-center gap-2 text-h3 text-ink-strong">
        {value}
        {lifted ? (
          <Badge tone="positive">
            <Check className="size-3" aria-hidden />
            more
          </Badge>
        ) : null}
      </p>
    </div>
  );
}

function Problem({ message, hint }: { message: string; hint: string | null }) {
  return (
    <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-caution-soft px-4 py-3.5">
      <AlertCircle className="mt-0.5 size-4 shrink-0 text-caution" aria-hidden />
      <div className="min-w-0">
        <p className="text-body text-ink-strong">{message}</p>
        {hint ? (
          <p className="mt-1 text-caption leading-relaxed text-ink-muted">{hint}</p>
        ) : null}
      </div>
    </div>
  );
}

export type { LinkedInProfile };
