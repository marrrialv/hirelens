"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Loader2,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Caveat, Note, Textarea } from "@/components/ui/primitives";
import type { CvUploadResponse } from "@/app/api/cv/route";
import { cn, formatDate } from "@/lib/utils";

/**
 * CV upload.
 *
 * Two paths, both first-class: drop a file, or paste text. The paste path is
 * not a fallback for the user's benefit alone — scanned PDFs genuinely cannot
 * be read, and offering a working alternative beats failing politely.
 */

export interface ExistingCv {
  fileName: string;
  uploadedAt: string;
  totalYears: number;
  skills: string[];
}

export function CvUpload({
  existing,
  onUploaded,
  compact = false,
}: {
  existing: ExistingCv | null;
  onUploaded?: (result: CvUploadResponse) => void;
  compact?: boolean;
}) {
  const router = useRouter();
  const inputRef = React.useRef<HTMLInputElement>(null);

  const [mode, setMode] = React.useState<"file" | "paste">("file");
  const [dragging, setDragging] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<{ message: string; hint: string | null } | null>(
    null,
  );
  const [result, setResult] = React.useState<CvUploadResponse | null>(null);
  const [pasted, setPasted] = React.useState("");

  async function send(body: FormData | string) {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/cv", {
        method: "POST",
        ...(typeof body === "string"
          ? {
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ text: body }),
            }
          : { body }),
      });

      const payload = await response.json();
      if (!response.ok) {
        setError({ message: payload.error ?? "Upload failed.", hint: payload.hint ?? null });
        return;
      }

      setResult(payload as CvUploadResponse);
      onUploaded?.(payload as CvUploadResponse);
      router.refresh();
    } catch {
      setError({
        message: "The upload didn't reach us.",
        hint: "Check your connection and try again.",
      });
    } finally {
      setBusy(false);
    }
  }

  function handleFile(file: File | undefined | null) {
    if (!file) return;
    const formData = new FormData();
    formData.append("file", file);
    void send(formData);
  }

  async function remove() {
    setBusy(true);
    await fetch("/api/cv", { method: "DELETE" });
    setResult(null);
    setBusy(false);
    router.refresh();
  }

  const current = result
    ? {
        fileName: result.fileName,
        uploadedAt: result.uploadedAt,
        totalYears: result.totalYears,
        detail: `${result.skillCount} skills · ${result.roleCount} roles`,
      }
    : existing
      ? {
          fileName: existing.fileName,
          uploadedAt: existing.uploadedAt,
          totalYears: existing.totalYears,
          detail: existing.skills.slice(0, 4).join(", "),
        }
      : null;

  /* ------------------------------------------------- Already uploaded --- */

  if (current && !busy) {
    return (
      <div className="space-y-3">
        <div className="flex items-start gap-3 rounded-lg border border-line bg-surface p-4">
          <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded bg-raised">
            <FileText className="size-4 text-ink-muted" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="truncate text-body font-semibold text-ink">
                {current.fileName}
              </p>
              <CheckCircle2 className="size-3.5 shrink-0 text-positive" />
            </div>
            <p className="mt-0.5 text-caption text-ink-muted">
              {current.totalYears} years detected · {current.detail}
            </p>
            <p className="mt-0.5 text-caption text-ink-subtle">
              Uploaded {formatDate(current.uploadedAt)}
            </p>
          </div>
          <div className="flex shrink-0 gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => inputRef.current?.click()}
            >
              Replace
            </Button>
            <Button variant="ghost" size="icon" onClick={remove} aria-label="Remove CV">
              <Trash2 className="text-ink-subtle" />
            </Button>
          </div>
        </div>

        {result?.warnings.length ? (
          <Note tone="caution" title="Parsed with caveats">
            <ul className="space-y-1">
              {result.warnings.map((warning) => (
                <li key={warning} className="text-caption leading-relaxed">
                  {warning}
                </li>
              ))}
            </ul>
          </Note>
        ) : null}

        <input
          ref={inputRef}
          type="file"
          aria-label="Choose a CV file"
          accept=".pdf,.docx,.txt,.md"
          className="hidden"
          onChange={(event) => handleFile(event.target.files?.[0])}
        />
      </div>
    );
  }

  /* --------------------------------------------------------- Uploading --- */

  return (
    <div className="space-y-3">
      <div className="flex gap-1 rounded-full border border-line bg-raised p-1">
        {(["file", "paste"] as const).map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => setMode(option)}
            /*
              44px on a phone, the original height above it.

              This segmented control is the first decision in the product —
              file or paste — and it measured 37px tall, under the touch floor,
              on the screen a new account lands on. `min-h-11` raises the row
              without changing the desktop proportions, where `py-1.5` was
              never the problem.
            */
            className={cn(
              "focus-ring min-h-11 flex-1 rounded-full px-3 text-body transition-colors sm:min-h-0 sm:py-1.5",
              mode === option
                ? "bg-surface font-semibold text-ink shadow-card"
                : "text-ink-muted hover:text-ink",
            )}
          >
            {option === "file" ? "Upload a file" : "Paste text"}
          </button>
        ))}
      </div>

      {mode === "file" ? (
        <div
          /*
           * The whole area is the target, not just the button inside it.
           *
           * A dashed rectangle saying "Drop your CV here" reads as clickable,
           * and it was not — only the small secondary button was, so a click
           * anywhere else did nothing at all. `role`/`tabIndex`/`onKeyDown`
           * come with making a div behave like a control: the keyboard has to
           * reach it too.
           */
          role="button"
          tabIndex={busy ? -1 : 0}
          aria-label="Upload your CV. Drop a file here, or activate to browse."
          onClick={() => {
            if (!busy) inputRef.current?.click();
          }}
          onKeyDown={(event) => {
            if (busy) return;
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          /*
           * `relatedTarget` is what stops the highlight flickering.
           *
           * `dragleave` fires every time the cursor crosses into a child
           * element — the icon, the text, the button — so the plain handler
           * turned the drop state on and off repeatedly while the user was
           * still over the zone. Ignoring leaves whose destination is inside
           * the zone leaves only the real exit.
           */
          onDragLeave={(event) => {
            if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
            setDragging(false);
          }}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            handleFile(event.dataTransfer.files?.[0]);
          }}
          className={cn(
            "focus-ring rounded-lg border border-dashed px-6 text-center",
            "transition-[background-color,border-color,transform] duration-[var(--dur-react)] ease-[var(--ease-out)]",
            compact ? "py-8" : "py-12",
            busy ? "cursor-default" : "cursor-pointer",
            dragging
              ? "scale-[1.01] border-accent bg-accent-soft"
              : "border-line-strong bg-surface hover:border-ink-subtle hover:bg-raised",
          )}
        >
          {busy ? (
            <div className="flex flex-col items-center gap-2">
              <Loader2 className="size-5 animate-spin text-ink-subtle" />
              <p className="text-body text-ink-muted">Reading your CV…</p>
            </div>
          ) : (
            <>
              <Upload className="mx-auto size-5 text-ink-subtle" />
              <p className="mt-3 text-body font-semibold text-ink">
                Drop your CV here
              </p>
              <p className="mt-1 text-caption text-ink-muted">
                PDF, DOCX, TXT or Markdown · up to 8 MB
              </p>
              {/*
                The parent handles the click now, so this must not fire a
                second one — two `input.click()` calls open the picker twice on
                some browsers.
              */}
              {/*
                The zone around this is already a 44px+ target, so this button
                is a label more than a control — but it still looks pressable,
                and something that looks pressable on a phone should be big
                enough to press.
              */}
              <Button
                variant="secondary"
                size="sm"
                className="mt-4 min-h-11 sm:min-h-0"
                onClick={(event) => event.stopPropagation()}
                tabIndex={-1}
              >
                Choose a file
              </Button>
            </>
          )}
          <input
            ref={inputRef}
            type="file"
            aria-label="Choose a CV file"
            accept=".pdf,.docx,.txt,.md"
            className="hidden"
            onChange={(event) => handleFile(event.target.files?.[0])}
          />
        </div>
      ) : (
        <div className="space-y-2">
          <Textarea
            rows={compact ? 8 : 12}
            value={pasted}
            onChange={(event) => setPasted(event.target.value)}
            placeholder="Paste the full text of your CV, including your roles, dates and skills…"
          />
          <Button
            onClick={() => void send(pasted)}
            loading={busy}
            disabled={pasted.trim().length < 200}
          >
            Use this text
          </Button>
        </div>
      )}

      {error ? (
        <Note
          tone="negative"
          icon={<AlertCircle className="size-4" />}
          title={error.message}
        >
          {error.hint ? (
            <p className="text-caption leading-relaxed">{error.hint}</p>
          ) : null}
        </Note>
      ) : null}

      <Caveat>
        Your CV is stored so we can analyse the jobs you choose. It is never sent
        to an employer, and you can delete it from Settings at any time.
      </Caveat>
    </div>
  );
}
