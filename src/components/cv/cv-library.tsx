"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { useReducedMotion } from "@/components/motion/use-reduced-motion";
import {
  Archive,
  ArrowRight,
  ArrowUp,
  BarChart3,
  Check,
  Copy,
  Ellipsis,
  Eye,
  FileText,
  PencilLine,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Trash2,
  TriangleAlert,
  Type,
  Upload,
  X,
  Zap,
} from "lucide-react";
import { CvThumb } from "@/components/cv/cv-thumb";
import { Button } from "@/components/ui/button";
import { CompanyMark } from "@/components/ui/company-logo";
import { MatchRing } from "@/components/ui/match-ring";
import { useToast } from "@/components/ui/toast";
import type { CompanyLogo } from "@/lib/company-logo";
import type { CvUploadResponse } from "@/app/api/cv/route";
import {
  archiveCvAction,
  deleteCvAction,
  duplicateCvAction,
  makeMainCvAction,
  renameCvAction,
  restoreCvAction,
  type CvActionResult,
} from "@/app/(app)/cv/actions";
import { cn, relativeTime } from "@/lib/utils";

/**
 * My CVs: the library, built to Maria's reference of 2026-11-12.
 *
 * Every figure on a card is counted from stored checks and applications:
 * the average match of the checks that read this CV, how many there were,
 * and how many of those jobs became applications. A CV no check has read
 * says so instead of showing a number.
 */

export interface LibraryDoc {
  id: string;
  name: string;
  kind: "master" | "tailored";
  archived: boolean;
  main: boolean;
  fileName: string;
  createdAt: string;
  updatedAt: string;
  text: string;
  tailoredFor: { analysisId: string; company: string; role: string } | null;
  sourceName: string | null;
  stats: { average: number | null; checks: number; applications: number; latestId: string | null };
}

export interface LibraryJob {
  id: string;
  company: string;
  role: string;
  score: number;
  logo: CompanyLogo | null;
}

export interface LibraryInsights {
  average: number | null;
  series: number[];
  shift: number | null;
  checks: number;
  strengths: { skill: string; count: number }[];
  improve: { skill: string; count: number; kind: "listed" | "missing" | "similar" }[];
}

type Filter = "all" | "general" | "tailored" | "archived";
type Sort = "updated" | "match" | "name";

const EASE = [0.23, 1, 0.32, 1] as const;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function CvLibraryView({
  docs,
  jobs,
  insights,
  improveHref,
}: {
  docs: LibraryDoc[];
  jobs: LibraryJob[];
  insights: LibraryInsights;
  improveHref: string | null;
}) {
  const reduced = useReducedMotion();
  const [filter, setFilter] = React.useState<Filter>("all");
  const [query, setQuery] = React.useState("");
  const [sort, setSort] = React.useState<Sort>("updated");
  const [uploadOpen, setUploadOpen] = React.useState(false);

  const counts: Record<Filter, number> = {
    all: docs.length,
    general: docs.filter((d) => d.kind === "master" && !d.archived).length,
    tailored: docs.filter((d) => d.kind === "tailored" && !d.archived).length,
    archived: docs.filter((d) => d.archived).length,
  };

  const q = query.trim().toLowerCase();
  const visible = docs
    .filter((d) =>
      filter === "all"
        ? true
        : filter === "archived"
          ? d.archived
          : !d.archived && (filter === "tailored" ? d.kind === "tailored" : d.kind === "master"),
    )
    .filter((d) =>
      q
        ? [d.name, d.fileName, d.tailoredFor?.company, d.tailoredFor?.role, d.sourceName]
            .filter(Boolean)
            .some((s) => s!.toLowerCase().includes(q))
        : true,
    )
    .sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "match") return (b.stats.average ?? -1) - (a.stats.average ?? -1);
      /* Main first, then the most recently changed. */
      if (a.main !== b.main) return a.main ? -1 : 1;
      return b.updatedAt.localeCompare(a.updatedAt);
    });

  if (!docs.length) {
    return (
      <>
        <EmptyLibrary onUpload={() => setUploadOpen(true)} />
        <UploadDialog open={uploadOpen} onOpenChange={setUploadOpen} hasMain={false} />
      </>
    );
  }

  const spring = reduced ? { duration: 0 } : ({ type: "spring", duration: 0.38, bounce: 0 } as const);

  return (
    <>
      <UploadBanner onUpload={() => setUploadOpen(true)} />

      <div className="mt-6 grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <section aria-label="Your CVs" className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Show"
              className="flex max-w-full gap-1 overflow-x-auto rounded-2xl bg-surface/70 p-1 ring-1 ring-line [scrollbar-width:none]"
            >
              {(
                [
                  ["all", "All CVs"],
                  ["general", "General"],
                  ["tailored", "Tailored"],
                  ["archived", "Archived"],
                ] as const
              ).map(([key, label]) => {
                const on = filter === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    onClick={() => setFilter(key)}
                    className={cn(
                      "focus-ring relative flex h-10 shrink-0 items-center gap-2 rounded-xl px-4 text-body transition-colors",
                      on ? "font-semibold text-accent" : "text-ink-muted hover:text-ink-strong",
                    )}
                  >
                    {on ? (
                      <motion.span
                        layoutId="cv-filter-pill"
                        className="absolute inset-0 rounded-xl bg-accent-soft ring-1 ring-accent/10"
                        transition={spring}
                      />
                    ) : null}
                    <span className="relative">{label}</span>
                    <span
                      className={cn(
                        "relative rounded-md px-1.5 text-caption tabular",
                        on ? "bg-accent/10" : "bg-ink/[0.05]",
                      )}
                    >
                      {counts[key]}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex min-w-[min(100%,300px)] flex-1 items-center gap-2 sm:max-w-md">
              <label className="relative flex-1">
                <span className="sr-only">Search your CVs</span>
                <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" aria-hidden />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search your CVs…"
                  className="focus-ring h-11 w-full rounded-xl border border-line bg-surface pl-10 pr-3 text-body text-ink-strong placeholder:text-ink-subtle"
                />
              </label>
              <label className="shrink-0">
                <span className="sr-only">Sort by</span>
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as Sort)}
                  className="focus-ring h-11 rounded-xl border border-line bg-surface px-3 text-caption font-semibold text-ink-strong"
                >
                  <option value="updated">Recently updated</option>
                  <option value="match">Best match</option>
                  <option value="name">Name</option>
                </select>
              </label>
            </div>
          </div>

          <LayoutGroup>
            <motion.ul layout={!reduced} className="mt-4 space-y-3">
              <AnimatePresence initial={false} mode="popLayout">
                {visible.map((doc, i) => (
                  <motion.li
                    key={doc.id}
                    layout={!reduced}
                    initial={reduced ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
                    transition={{ ...spring, delay: reduced ? 0 : Math.min(i, 5) * 0.04 }}
                  >
                    <DocRow doc={doc} jobs={jobs} />
                  </motion.li>
                ))}
              </AnimatePresence>
            </motion.ul>
          </LayoutGroup>
          {!visible.length ? (
            <p className="mt-4 rounded-2xl border-2 border-dashed border-line px-6 py-10 text-center text-body text-ink-muted">
              {q ? `No CV matches “${query.trim()}”.` : "Nothing here yet."}
            </p>
          ) : null}
        </section>

        <aside className="grid min-w-0 grid-cols-1 content-start gap-4">
          <InsightsPanel insights={insights} />
          {improveHref ? <TailorCard href={improveHref} /> : null}
        </aside>
      </div>

      <UploadDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        hasMain={docs.some((d) => d.main)}
      />
    </>
  );
}

/* ------------------------------------------------------------- Banner --- */

function UploadBanner({ onUpload }: { onUpload: () => void }) {
  return (
    <section className="relative overflow-hidden rounded-[1.5rem] border border-line bg-[linear-gradient(100deg,hsl(var(--surface))_10%,hsl(214_100%_97%)_60%,hsl(208_100%_95%))] p-5 shadow-card sm:p-7">
      <span aria-hidden className="absolute -right-10 -top-16 size-56 rounded-full bg-[hsl(214_100%_86%/0.6)] blur-3xl" />
      <div className="relative flex flex-wrap items-center gap-5">
        <span className="hidden size-14 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent shadow-card sm:grid">
          <FileText className="size-6" aria-hidden />
        </span>
        {/* A real basis, so on a phone the button wraps below the words
            instead of squeezing them to one word a line. */}
        <div className="min-w-0 flex-1 basis-[16rem]">
          <h2 className="text-[1.25rem] font-semibold tracking-[-0.02em] text-ink-strong">
            Your career, more targeted.
          </h2>
          <p className="mt-1 text-body text-ink-muted">
            Keep a CV for each direction, make versions for single jobs, and see how each one performs.
          </p>
        </div>
        <button
          type="button"
          onClick={onUpload}
          className="app-gradient focus-ring pressable inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl px-5 text-body font-semibold text-on-accent shadow-float sm:w-auto"
        >
          Upload new CV
          <ArrowRight className="size-4" aria-hidden />
        </button>
      </div>
    </section>
  );
}

function EmptyLibrary({ onUpload }: { onUpload: () => void }) {
  return (
    <section className="app-card grid place-items-center px-6 py-16 text-center">
      <span className="grid size-16 place-items-center rounded-2xl bg-accent-soft text-accent">
        <FileText className="size-7" aria-hidden />
      </span>
      <h2 className="mt-5 text-[1.375rem] font-semibold tracking-[-0.02em] text-ink-strong">
        Add your first CV
      </h2>
      <p className="mt-2 max-w-md text-body text-ink-muted">
        Upload a PDF, Word or text file. We read your roles and skills, and every job you check is
        scored against it. You can keep several CVs and make versions for single jobs later.
      </p>
      <button
        type="button"
        onClick={onUpload}
        className="app-gradient focus-ring pressable mt-6 inline-flex h-12 items-center gap-2 rounded-xl px-6 text-body font-semibold text-on-accent shadow-float"
      >
        <Upload className="size-4" aria-hidden />
        Upload your CV
      </button>
    </section>
  );
}

/* ---------------------------------------------------------------- Row --- */

function useCvAction() {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, start] = React.useTransition();
  const run = (action: () => Promise<CvActionResult>, done: string, after?: (r: CvActionResult) => void) =>
    start(async () => {
      const result = await action();
      if (!result.ok) {
        toast({ title: "That didn't work", description: result.error, tone: "error" });
        return;
      }
      toast({ title: done });
      router.refresh();
      after?.(result);
    });
  return { run, pending };
}

function Badge({ doc }: { doc: LibraryDoc }) {
  if (doc.archived)
    return <span className="rounded-md bg-ink/[0.06] px-2 py-0.5 text-caption font-medium text-ink-muted">Archived</span>;
  if (doc.main)
    return <span className="rounded-md bg-accent-soft px-2 py-0.5 text-caption font-semibold text-accent">Main CV</span>;
  if (doc.kind === "tailored")
    return (
      <span className="rounded-md bg-[hsl(216_100%_96%)] px-2 py-0.5 text-caption font-semibold text-[hsl(219_90%_40%)]">
        Tailored
      </span>
    );
  return <span className="rounded-md bg-[hsl(152_60%_94%)] px-2 py-0.5 text-caption font-semibold text-[hsl(156_70%_26%)]">Active</span>;
}

function DocRow({ doc, jobs }: { doc: LibraryDoc; jobs: LibraryJob[] }) {
  const { run, pending } = useCvAction();
  const [renaming, setRenaming] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [picking, setPicking] = React.useState(false);

  const meta = doc.main
    ? "Used for new job checks"
    : doc.tailoredFor
      ? `Tailored for ${doc.tailoredFor.company} · ${doc.tailoredFor.role}`
      : doc.sourceName
        ? `Copied from ${doc.sourceName}`
        : doc.fileName;

  return (
    <article
      className={cn(
        "app-card group flex flex-col gap-4 p-4 transition-[box-shadow,transform] duration-300 [@media(hover:hover)]:hover:shadow-float sm:flex-row sm:items-center sm:gap-6 sm:p-5",
        pending && "opacity-70",
      )}
    >
      <Link
        href={`/cv/${doc.id}`}
        aria-label={`Open ${doc.name}`}
        className="focus-ring relative hidden shrink-0 rounded-xl transition-transform duration-300 [@media(hover:hover)]:group-hover:-translate-y-1 [@media(hover:hover)]:group-hover:rotate-[-1.5deg] sm:block"
      >
        <CvThumb text={doc.text} />
        <span
          aria-hidden
          className={cn(
            "absolute right-2 top-2 size-2.5 rounded-full ring-2 ring-white",
            doc.archived ? "bg-ink-subtle" : "bg-[hsl(152_65%_42%)]",
          )}
        />
      </Link>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <h3 className="min-w-0 truncate text-[1.1875rem] font-semibold tracking-[-0.015em] text-ink-strong">
            <Link href={`/cv/${doc.id}`} className="focus-ring rounded hover:underline">
              {doc.name}
            </Link>
          </h3>
          <Badge doc={doc} />
        </div>
        <p className="mt-1 truncate text-caption text-ink-muted">
          Updated {relativeTime(doc.updatedAt)} · {meta}
        </p>

        <dl className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
          <div className="flex items-center gap-3">
            {doc.stats.average !== null ? (
              <MatchRing score={doc.stats.average} size={52} label={`Average match ${doc.stats.average} out of 100`} />
            ) : (
              <span className="grid size-[52px] place-items-center rounded-full border-2 border-dashed border-line text-caption text-ink-subtle">
                —
              </span>
            )}
            <dt className="text-caption leading-tight text-ink-muted">
              Avg
              <br />
              match
            </dt>
          </div>
          <div>
            <dd className="text-[1.25rem] font-bold tabular text-ink-strong">{doc.stats.checks}</dd>
            <dt className="whitespace-nowrap text-caption text-ink-muted">{doc.stats.checks === 1 ? "Job checked" : "Jobs checked"}</dt>
          </div>
          <div>
            <dd className="text-[1.25rem] font-bold tabular text-ink-strong">{doc.stats.applications}</dd>
            <dt className="whitespace-nowrap text-caption text-ink-muted">{doc.stats.applications === 1 ? "Application" : "Applications"}</dt>
          </div>
        </dl>
        {doc.stats.checks === 0 ? (
          <p className="mt-2 text-caption text-ink-subtle">
            {doc.main
              ? "No job checked yet."
              : "No job has been checked with this CV. Make it your main CV to check jobs against it."}
          </p>
        ) : null}
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2 sm:w-[210px] sm:flex-col sm:items-stretch">
        <div className="flex gap-2">
          {doc.stats.latestId ? (
            <Link
              href={`/analysis/${doc.stats.latestId}`}
              className="focus-ring pressable inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-4 text-caption font-semibold text-ink-strong shadow-card"
            >
              View analysis
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          ) : doc.tailoredFor ? (
            <Link
              href={`/analysis/${doc.tailoredFor.analysisId}`}
              className="focus-ring pressable inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-4 text-caption font-semibold text-ink-strong shadow-card"
            >
              Open the job
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          ) : (
            <Link
              href={`/cv/${doc.id}`}
              className="focus-ring pressable inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-4 text-caption font-semibold text-ink-strong shadow-card"
            >
              View CV
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          )}
          <RowMenu
            doc={doc}
            onRename={() => setRenaming(true)}
            onDuplicate={() => run(() => duplicateCvAction(doc.id), `Copied ${doc.name}`)}
            onMakeMain={() => run(() => makeMainCvAction(doc.id), `${doc.name} is now your main CV`)}
            onArchive={() => run(() => archiveCvAction(doc.id), `${doc.name} archived`)}
            onRestore={() => run(() => restoreCvAction(doc.id), `${doc.name} restored`)}
            onDelete={() => setDeleting(true)}
          />
        </div>
        {doc.archived ? (
          <button
            type="button"
            onClick={() => run(() => restoreCvAction(doc.id), `${doc.name} restored`)}
            className="focus-ring pressable inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-line bg-surface px-4 text-caption font-semibold text-ink-strong"
          >
            <RotateCcw className="size-3.5" aria-hidden />
            Restore
          </button>
        ) : jobs.length ? (
          <button
            type="button"
            onClick={() => setPicking(true)}
            className="focus-ring pressable inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-accent-soft px-4 text-caption font-semibold text-accent ring-1 ring-accent/15"
          >
            <Sparkles className="size-3.5" aria-hidden />
            Tailor to a job
          </button>
        ) : null}
      </div>

      <RenameDialog
        open={renaming}
        onOpenChange={setRenaming}
        initial={doc.name}
        onSave={(name) => run(() => renameCvAction(doc.id, name), "Renamed", () => setRenaming(false))}
      />
      <JobPicker open={picking} onOpenChange={setPicking} jobs={jobs} docId={doc.id} docName={doc.name} />
      <DeleteDialog
        open={deleting}
        onOpenChange={setDeleting}
        name={doc.name}
        onDelete={() => run(() => deleteCvAction(doc.id), `${doc.name} deleted`, () => setDeleting(false))}
      />
    </article>
  );
}

function RowMenu({
  doc,
  onRename,
  onDuplicate,
  onMakeMain,
  onArchive,
  onRestore,
  onDelete,
}: {
  doc: LibraryDoc;
  onRename: () => void;
  onDuplicate: () => void;
  onMakeMain: () => void;
  onArchive: () => void;
  onRestore: () => void;
  onDelete: () => void;
}) {
  const item =
    "flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-caption text-ink outline-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50 data-[highlighted]:bg-accent-soft data-[highlighted]:text-ink-strong";
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label={`More for ${doc.name}`}
          className="focus-ring grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-surface text-ink-muted transition-colors hover:text-ink-strong"
        >
          <Ellipsis className="size-4" aria-hidden />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          className="z-50 min-w-52 rounded-xl border border-line bg-surface p-1 shadow-pop data-[state=open]:animate-fade-in"
        >
          <DropdownMenu.Item asChild>
            <Link href={`/cv/${doc.id}`} className={item}>
              <Eye className="size-4" aria-hidden /> View CV
            </Link>
          </DropdownMenu.Item>
          <DropdownMenu.Item asChild>
            <Link href={`/cv/${doc.id}?edit=1`} className={item}>
              <PencilLine className="size-4" aria-hidden /> Edit text
            </Link>
          </DropdownMenu.Item>
          <DropdownMenu.Item onSelect={onRename} className={item}>
            <Type className="size-4" aria-hidden /> Rename
          </DropdownMenu.Item>
          <DropdownMenu.Item onSelect={onDuplicate} className={item}>
            <Copy className="size-4" aria-hidden /> Duplicate
          </DropdownMenu.Item>
          {!doc.main ? (
            <DropdownMenu.Item onSelect={onMakeMain} className={item}>
              <Star className="size-4" aria-hidden /> Make this my main CV
            </DropdownMenu.Item>
          ) : null}
          <DropdownMenu.Separator className="my-1 h-px bg-line" />
          {doc.archived ? (
            <>
              <DropdownMenu.Item onSelect={onRestore} className={item}>
                <RotateCcw className="size-4" aria-hidden /> Restore
              </DropdownMenu.Item>
              <DropdownMenu.Item onSelect={onDelete} className={cn(item, "text-negative data-[highlighted]:bg-negative-soft data-[highlighted]:text-negative")}>
                <Trash2 className="size-4" aria-hidden /> Delete permanently
              </DropdownMenu.Item>
            </>
          ) : (
            <DropdownMenu.Item onSelect={onArchive} disabled={doc.main} className={item}>
              <Archive className="size-4" aria-hidden />
              {doc.main ? "Archive (make another CV main first)" : "Archive"}
            </DropdownMenu.Item>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

/* ------------------------------------------------------------ Dialogs --- */

function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  wide,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="app-overlay fixed inset-0 z-50 bg-[hsl(232_47%_12%/0.35)] backdrop-blur-sm" />
        <Dialog.Content
          className={cn(
            "app-palette fixed left-1/2 top-1/2 z-50 max-h-[88vh] w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[1.5rem] bg-surface p-6 shadow-pop data-[state=open]:animate-fade-in sm:p-7",
            wide ? "max-w-xl" : "max-w-md",
          )}
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-[1.25rem] font-semibold tracking-[-0.02em] text-ink-strong">
                {title}
              </Dialog.Title>
              {description ? (
                <Dialog.Description className="mt-1 text-caption text-ink-muted">{description}</Dialog.Description>
              ) : null}
            </div>
            <Dialog.Close
              aria-label="Close"
              className="focus-ring grid size-9 shrink-0 place-items-center rounded-full text-ink-muted hover:bg-ink/[0.05]"
            >
              <X className="size-4" aria-hidden />
            </Dialog.Close>
          </div>
          <div className="mt-5">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function DeleteDialog({
  open,
  onOpenChange,
  name,
  onDelete,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  name: string;
  onDelete: () => void;
}) {
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={`Delete ${name}?`}
      description="Its text is removed from HireLens for good. Job checks already run with it keep the lines they quoted."
    >
      <div className="flex justify-end gap-2">
        <Dialog.Close className="focus-ring h-10 rounded-xl px-4 text-caption font-semibold text-ink-muted">
          Keep it
        </Dialog.Close>
        <Button type="button" variant="danger" onClick={onDelete}>
          Delete permanently
        </Button>
      </div>
    </Sheet>
  );
}

function RenameDialog({
  open,
  onOpenChange,
  initial,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial: string;
  onSave: (name: string) => void;
}) {
  const [name, setName] = React.useState(initial);
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Rename this CV">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) onSave(name.trim());
        }}
      >
        <label className="block text-caption font-semibold text-ink-strong" htmlFor="cv-name">
          Name
        </label>
        <input
          id="cv-name"
          value={name}
          maxLength={80}
          onChange={(e) => setName(e.target.value)}
          className="focus-ring mt-1.5 h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-body text-ink-strong"
          autoFocus
        />
        <div className="mt-5 flex justify-end gap-2">
          <Dialog.Close className="focus-ring h-10 rounded-xl px-4 text-caption font-semibold text-ink-muted">
            Cancel
          </Dialog.Close>
          <button
            type="submit"
            className="app-gradient focus-ring pressable h-10 rounded-xl px-5 text-caption font-semibold text-on-accent"
          >
            Save
          </button>
        </div>
      </form>
    </Sheet>
  );
}

function JobPicker({
  open,
  onOpenChange,
  jobs,
  docId,
  docName,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  jobs: LibraryJob[];
  docId: string;
  docName: string;
}) {
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Which job is this version for?"
      description={`You review each suggested change to ${docName} for that job, then save the result as its own CV. Your original stays as it is.`}
      wide
    >
      <ul className="space-y-2">
        {jobs.map((job) => (
          <li key={job.id}>
            <Link
              href={`/analysis/${job.id}?cv=${docId}#improve`}
              className="focus-ring group flex items-center gap-3.5 rounded-2xl border border-line p-3 transition-colors hover:border-accent/30 hover:bg-accent-soft"
            >
              <CompanyMark name={job.company} logo={job.logo} size={40} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-body font-semibold text-ink-strong">{job.company}</span>
                <span className="block truncate text-caption text-ink-muted">{job.role}</span>
              </span>
              <MatchRing score={job.score} size={44} stroke={5} />
              <ArrowRight className="size-4 text-ink-subtle transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

function UploadDialog({
  open,
  onOpenChange,
  hasMain,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  hasMain: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [file, setFile] = React.useState<File | null>(null);
  const [name, setName] = React.useState("");
  const [makeMain, setMakeMain] = React.useState(!hasMain);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<{ error: string; hint: string | null } | null>(null);
  const [dragging, setDragging] = React.useState(false);
  const input = React.useRef<HTMLInputElement>(null);

  const reset = () => {
    setFile(null);
    setName("");
    setError(null);
    setBusy(false);
    setMakeMain(!hasMain);
  };

  const submit = async () => {
    if (!file) return;
    setBusy(true);
    setError(null);
    const body = new FormData();
    body.set("file", file);
    if (name.trim()) body.set("name", name.trim());
    if (!makeMain) body.set("target", "library");
    try {
      const response = await fetch("/api/cv", { method: "POST", body });
      const data = (await response.json()) as CvUploadResponse & { error?: string; hint?: string | null };
      if (!response.ok) {
        setError({ error: data.error ?? "That upload did not work.", hint: data.hint ?? null });
        setBusy(false);
        return;
      }
      toast({
        title: data.main ? "Uploaded, and set as your main CV" : "Added to your library",
        description: `${data.roleCount} roles and ${data.skillCount} skills read.`,
      });
      onOpenChange(false);
      reset();
      router.refresh();
    } catch {
      setError({ error: "That upload did not reach us.", hint: "Check your connection and try again." });
      setBusy(false);
    }
  };

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) reset();
      }}
      title="Upload a CV"
      description="PDF, Word (.docx) or text, up to 8 MB. We read your roles and skills from it."
      wide
    >
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const dropped = e.dataTransfer.files?.[0];
          if (dropped) setFile(dropped);
        }}
        className={cn(
          "grid place-items-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors",
          dragging ? "border-accent bg-accent-soft" : "border-line bg-[hsl(220_33%_98%)] dark:bg-surface",
        )}
      >
        <span className="grid size-12 place-items-center rounded-2xl bg-accent-soft text-accent">
          <Upload className="size-5" aria-hidden />
        </span>
        {file ? (
          <p className="mt-3 flex items-center gap-2 text-body font-semibold text-ink-strong">
            <Check className="size-4 text-[hsl(152_65%_38%)]" aria-hidden />
            {file.name}
          </p>
        ) : (
          <p className="mt-3 text-body font-semibold text-ink-strong">Drop your CV here</p>
        )}
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="focus-ring mt-2 rounded text-caption font-semibold text-accent underline-offset-4 hover:underline"
        >
          {file ? "Choose a different file" : "or choose a file"}
        </button>
        <input
          ref={input}
          type="file"
          accept=".pdf,.docx,.txt,.md"
          className="sr-only"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
      </div>

      <label className="mt-5 block text-caption font-semibold text-ink-strong" htmlFor="upload-name">
        Name it <span className="font-normal text-ink-subtle">(optional)</span>
      </label>
      <input
        id="upload-name"
        value={name}
        maxLength={80}
        onChange={(e) => setName(e.target.value)}
        placeholder="e.g. Product CV"
        className="focus-ring mt-1.5 h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-body text-ink-strong placeholder:text-ink-subtle"
      />

      {hasMain ? (
        <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl p-1">
          <input
            type="checkbox"
            checked={makeMain}
            onChange={(e) => setMakeMain(e.target.checked)}
            className="mt-1 size-4 accent-[hsl(var(--accent))]"
          />
          <span>
            <span className="block text-caption font-semibold text-ink-strong">Make it my main CV</span>
            <span className="block text-caption text-ink-muted">
              New job checks read your main CV. Your current main CV stays in the library.
            </span>
          </span>
        </label>
      ) : null}

      {error ? (
        <p role="alert" className="mt-4 rounded-xl bg-[hsl(4_90%_96%)] px-4 py-3 text-caption text-[hsl(4_70%_38%)]">
          <span className="font-semibold">{error.error}</span> {error.hint}
        </p>
      ) : null}

      <div className="mt-6 flex justify-end gap-2">
        <Dialog.Close className="focus-ring h-11 rounded-xl px-4 text-caption font-semibold text-ink-muted">
          Cancel
        </Dialog.Close>
        <button
          type="button"
          disabled={!file || busy}
          onClick={submit}
          className="app-gradient focus-ring pressable inline-flex h-11 items-center gap-2 rounded-xl px-5 text-caption font-semibold text-on-accent disabled:bg-none disabled:bg-sunken disabled:text-ink-muted disabled:shadow-none"
        >
          {busy ? "Reading your CV…" : "Upload"}
        </button>
      </div>
    </Sheet>
  );
}

/* ----------------------------------------------------------- Insights --- */

function Sparkline({ values }: { values: number[] }) {
  const reduced = useReducedMotion();
  if (values.length < 2) return null;
  const W = 260;
  const H = 64;
  const min = Math.min(...values) - 4;
  const max = Math.max(...values) + 4;
  const xy = values.map((v, i) => [(i / (values.length - 1)) * (W - 8) + 4, H - 6 - ((v - min) / (max - min)) * (H - 12)]);
  let d = `M${xy[0][0]},${xy[0][1]}`;
  for (let i = 0; i < xy.length - 1; i++) {
    const p0 = xy[i - 1] ?? xy[i];
    const p1 = xy[i];
    const p2 = xy[i + 1];
    const p3 = xy[i + 2] ?? p2;
    d += ` C${p1[0] + (p2[0] - p0[0]) / 6},${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6},${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]},${p2[1]}`;
  }
  const last = xy[xy.length - 1];
  return (
    <svg aria-hidden viewBox={`0 0 ${W} ${H}`} className="mt-3 h-16 w-full overflow-visible">
      <defs>
        <linearGradient id="insight-line" x1="0" x2="1">
          <stop offset="0" stopColor="hsl(212 95% 72%)" />
          <stop offset="1" stopColor="hsl(219 97% 47%)" />
        </linearGradient>
        <linearGradient id="insight-fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="hsl(219 97% 47% / 0.18)" />
          <stop offset="1" stopColor="hsl(219 97% 47% / 0)" />
        </linearGradient>
      </defs>
      <path d={`${d} L${last[0]},${H} L${xy[0][0]},${H} Z`} fill="url(#insight-fill)" />
      <motion.path
        d={d}
        fill="none"
        stroke="url(#insight-line)"
        strokeWidth={2.5}
        strokeLinecap="round"
        initial={reduced ? false : { pathLength: 0 }}
        whileInView={{ pathLength: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 1.2, ease: EASE }}
      />
      <circle cx={last[0]} cy={last[1]} r={4} fill="hsl(219 97% 47%)" stroke="white" strokeWidth={2} />
    </svg>
  );
}

function InsightsPanel({ insights }: { insights: LibraryInsights }) {
  const improveText = (item: LibraryInsights["improve"][number]) =>
    item.kind === "listed"
      ? `Show ${item.skill} in a role, not only in your skills list`
      : item.kind === "similar"
        ? `Name ${item.skill} directly`
        : `${cap(item.skill)}: not in your CV`;
  return (
    <section className="app-card p-5">
      <h2 className="flex items-center gap-2.5 text-lead font-semibold tracking-[-0.015em] text-ink-strong">
        <span className="grid size-9 place-items-center rounded-xl bg-accent-soft text-accent">
          <BarChart3 className="size-[18px]" aria-hidden />
        </span>
        CV insights
      </h2>
      {insights.average !== null ? (
        <>
          <p className="mt-4 text-[2.5rem] font-bold leading-none tracking-[-0.04em] text-ink-strong">
            {insights.average}%
          </p>
          <p className="mt-1.5 text-caption text-ink-muted">
            Your average match, across {insights.checks} checked {insights.checks === 1 ? "job" : "jobs"}
          </p>
          {insights.shift !== null && insights.shift !== 0 ? (
            <p
              className={cn(
                "mt-2 inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-caption font-semibold",
                insights.shift > 0
                  ? "bg-[hsl(152_60%_94%)] text-[hsl(156_70%_26%)]"
                  : "bg-[hsl(4_90%_96%)] text-[hsl(4_70%_40%)]",
              )}
            >
              <ArrowUp className={cn("size-3.5", insights.shift < 0 && "rotate-180")} aria-hidden />
              {insights.shift > 0 ? "+" : ""}
              {insights.shift} on your earlier checks
            </p>
          ) : null}
          <Sparkline values={insights.series} />
        </>
      ) : (
        <p className="mt-3 text-caption text-ink-muted">
          Check a job and this shows how well your CV fits, and what keeps coming up.
        </p>
      )}

      {insights.strengths.length ? (
        <div className="mt-5">
          <h3 className="text-body font-semibold text-ink-strong">Top strengths</h3>
          <ul className="mt-2.5 space-y-2">
            {insights.strengths.map((s) => (
              <li key={s.skill} className="flex items-start gap-2.5 text-caption text-ink">
                <Check className="mt-0.5 size-4 shrink-0 text-[hsl(152_65%_38%)]" aria-hidden />
                <span>
                  {cap(s.skill)}
                  <span className="text-ink-subtle">
                    {" "}
                    · proven for {s.count} {s.count === 1 ? "job" : "jobs"}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {insights.improve.length ? (
        <div className="mt-5 border-t border-line pt-4">
          <h3 className="text-body font-semibold text-ink-strong">Areas to improve</h3>
          <ul className="mt-2.5 space-y-2">
            {insights.improve.map((item) => (
              <li key={item.skill} className="flex items-start gap-2.5 text-caption text-ink">
                <TriangleAlert className="mt-0.5 size-4 shrink-0 text-[hsl(36_95%_46%)]" aria-hidden />
                <span>
                  {improveText(item)}
                  <span className="text-ink-subtle">
                    {" "}
                    · asked for by {item.count} {item.count === 1 ? "job" : "jobs"}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

function TailorCard({ href }: { href: string }) {
  return (
    <section className="relative overflow-hidden rounded-[1.25rem] border border-line bg-[linear-gradient(135deg,hsl(214_100%_97%),hsl(206_100%_95%))] p-5 shadow-card">
      <span aria-hidden className="absolute -bottom-10 -right-8 size-36 rounded-full bg-[hsl(212_100%_86%/0.6)] blur-2xl" />
      <div className="relative">
        <h2 className="flex items-center gap-2 text-lead font-semibold text-ink-strong">
          <Zap className="size-5 text-accent" aria-hidden />
          Tailor your CV
        </h2>
        <p className="mt-1.5 text-caption text-ink-muted">
          Go through the suggested changes for your latest job, accept the ones that are true, and
          save the result as its own version.
        </p>
        <Link
          href={href}
          className="focus-ring pressable mt-4 inline-flex h-10 items-center gap-2 rounded-xl bg-surface px-4 text-caption font-semibold text-accent shadow-card"
        >
          Improve CV
          <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </div>
    </section>
  );
}
