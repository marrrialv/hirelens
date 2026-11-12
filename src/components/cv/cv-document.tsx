"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Archive, Copy, PencilLine, RotateCcw, Star } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import {
  archiveCvAction,
  duplicateCvAction,
  makeMainCvAction,
  restoreCvAction,
  saveCvTextAction,
  type CvActionResult,
} from "@/app/(desk)/cv/actions";
import { cn } from "@/lib/utils";

/** The actions on one CV's own page. Each one is a real write. */
export function CvActions({
  id,
  name,
  main,
  archived,
}: {
  id: string;
  name: string;
  main: boolean;
  archived: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, start] = React.useTransition();
  const run = (action: () => Promise<CvActionResult>, done: string, go?: (r: CvActionResult) => string) =>
    start(async () => {
      const result = await action();
      if (!result.ok) {
        toast({ title: "That didn't work", description: result.error, tone: "error" });
        return;
      }
      toast({ title: done });
      if (go) router.push(go(result));
      else router.refresh();
    });

  const button =
    "focus-ring pressable inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-surface px-4 text-caption font-semibold text-ink-strong shadow-card disabled:opacity-50";

  return (
    <div className={cn("flex flex-wrap gap-2", pending && "opacity-70")}>
      <Link href={`/cv/${id}?edit=1`} className={button}>
        <PencilLine className="size-4" aria-hidden />
        Edit text
      </Link>
      {!main ? (
        <button type="button" className={button} onClick={() => run(() => makeMainCvAction(id), `${name} is now your main CV`)}>
          <Star className="size-4" aria-hidden />
          Make main
        </button>
      ) : null}
      <button
        type="button"
        className={button}
        onClick={() => run(() => duplicateCvAction(id), "Copied", (r) => `/cv/${r.id}`)}
      >
        <Copy className="size-4" aria-hidden />
        Duplicate
      </button>
      {archived ? (
        <button type="button" className={button} onClick={() => run(() => restoreCvAction(id), "Restored")}>
          <RotateCcw className="size-4" aria-hidden />
          Restore
        </button>
      ) : (
        <button
          type="button"
          className={button}
          disabled={main}
          title={main ? "Make another CV your main one first" : undefined}
          onClick={() => run(() => archiveCvAction(id), "Archived")}
        >
          <Archive className="size-4" aria-hidden />
          Archive
        </button>
      )}
    </div>
  );
}

/**
 * Edit a CV's text.
 *
 * Plain text, because that is what every check reads: what is saved here
 * is exactly what the next check sees. It is re-read on save, and refused
 * if it no longer has any roles or skills in it.
 */
export function CvEditor({ id, text, main }: { id: string; text: string; main: boolean }) {
  const router = useRouter();
  const { toast } = useToast();
  const [value, setValue] = React.useState(text);
  const [error, setError] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();
  const changed = value.trim() !== text.trim();

  const save = () =>
    start(async () => {
      setError(null);
      const result = await saveCvTextAction(id, value);
      if (!result.ok) {
        setError(result.error ?? "That did not save.");
        return;
      }
      toast({ title: "Saved", description: main ? "Your next job check reads this version." : undefined });
      router.push(`/cv/${id}`);
    });

  return (
    <div className="app-card p-4 sm:p-6">
      <label htmlFor="cv-text" className="text-body font-semibold text-ink-strong">
        Your CV, as text
      </label>
      <p className="mt-1 text-caption text-ink-muted">
        Keep one role or bullet per line. Headings in capitals (EXPERIENCE, SKILLS) help us read it.
        {main ? " This is your main CV, so your next job check reads what you save here." : ""}
      </p>
      <textarea
        id="cv-text"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        spellCheck
        className="focus-ring mt-4 min-h-[60vh] w-full resize-y rounded-xl border border-line bg-[hsl(240_33%_99%)] p-4 font-[inherit] text-body leading-relaxed text-ink-strong dark:bg-surface"
      />
      {error ? (
        <p role="alert" className="mt-3 rounded-xl bg-[hsl(4_90%_96%)] px-4 py-3 text-caption font-semibold text-[hsl(4_70%_38%)]">
          {error}
        </p>
      ) : null}
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <Link
          href={`/cv/${id}`}
          className="focus-ring inline-flex h-11 items-center rounded-xl px-4 text-caption font-semibold text-ink-muted"
        >
          Cancel
        </Link>
        <button
          type="button"
          disabled={!changed || pending}
          onClick={save}
          className="app-gradient focus-ring pressable inline-flex h-11 items-center rounded-xl px-5 text-caption font-semibold text-on-accent disabled:bg-none disabled:bg-sunken disabled:text-ink-muted disabled:shadow-none"
        >
          {pending ? "Saving…" : "Save changes"}
        </button>
      </div>
    </div>
  );
}
