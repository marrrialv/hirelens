"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useReducedMotion } from "@/components/motion/use-reduced-motion";
import {
  ArrowRight,
  BarChart3,
  Briefcase,
  CornerDownLeft,
  FileText,
  LayoutGrid,
  Mic,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
  User as UserIcon,
} from "lucide-react";
import { useTheme } from "@/components/theme/theme-provider";
import type { SearchHit } from "@/app/api/search/route";
import { DURATION, EASE_OUT } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * Command palette.
 *
 * Opens on ⌘K / Ctrl-K. Two kinds of result share one list: static commands
 * (navigation and actions, matched locally) and live records fetched from the
 * search endpoint as you type.
 *
 * Keyboard is the point, so the whole surface is keyboard-complete: arrows to
 * move, enter to run, escape to close, and focus is trapped and restored.
 */

interface Command {
  id: string;
  label: string;
  hint?: string;
  group: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  run: () => void;
  keywords?: string;
}

export function CommandPalette() {
  const router = useRouter();
  const { resolved, setPreference } = useTheme();

  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [hits, setHits] = React.useState<SearchHit[]>([]);
  const [active, setActive] = React.useState(0);
  const [loading, setLoading] = React.useState(false);

  const reduced = useReducedMotion();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const listRef = React.useRef<HTMLDivElement>(null);
  const restoreFocus = React.useRef<HTMLElement | null>(null);

  const close = React.useCallback(() => {
    setOpen(false);
    setQuery("");
    setActive(0);
    restoreFocus.current?.focus?.();
  }, []);

  const go = React.useCallback(
    (href: string) => {
      close();
      router.push(href);
    },
    [close, router],
  );

  const commands = React.useMemo<Command[]>(
    () => [
      { id: "analyze", label: "Analyze a job", group: "Actions", icon: Plus, run: () => go("/analyze"), keywords: "new score listing" },
      { id: "compare", label: "Compare applications", group: "Actions", icon: BarChart3, run: () => go("/compare"), keywords: "versus side by side" },
      { id: "board", label: "Application board", group: "Go to", icon: LayoutGrid, run: () => go("/applications/board"), keywords: "kanban pipeline stages" },
      { id: "overview", label: "Overview", group: "Go to", icon: BarChart3, run: () => go("/dashboard"), keywords: "home dashboard" },
      { id: "applications", label: "Applications", group: "Go to", icon: Briefcase, run: () => go("/applications"), keywords: "tracker list" },
      { id: "interview", label: "Interview prep", group: "Go to", icon: Mic, run: () => go("/interview"), keywords: "questions simulator practice" },
      { id: "profile", label: "My profile", group: "Go to", icon: UserIcon, run: () => go("/profile"), keywords: "cv resume skills" },
      { id: "settings", label: "Settings", group: "Go to", icon: Settings, run: () => go("/settings"), keywords: "account privacy delete" },
      {
        id: "theme",
        label: resolved === "dark" ? "Switch to light theme" : "Switch to dark theme",
        group: "Preferences",
        icon: resolved === "dark" ? Sun : Moon,
        run: () => {
          setPreference(resolved === "dark" ? "light" : "dark");
          close();
        },
        keywords: "dark light appearance colour color",
      },
    ],
    [go, resolved, setPreference, close],
  );

  /* ----------------------------------------------------------- Shortcut --- */

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        restoreFocus.current = document.activeElement as HTMLElement;
        setOpen((current) => {
          // Reopening should always start from a clean search — a stale query
          // from last time is confusing and hides the command list.
          if (!current) setQuery("");
          return !current;
        });
      }
      // Full close, not just `setOpen(false)`, so the query resets here too.
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [close]);

  // Focus after the enter animation has committed. rAF alone can fire before
  // AnimatePresence has mounted the input, leaving focus on the body.
  React.useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => inputRef.current?.focus(), 40);
    return () => clearTimeout(timer);
  }, [open]);

  /* -------------------------------------------------------- Live search --- */

  React.useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const response = await fetch(
          `/api/search?q=${encodeURIComponent(query)}`,
          { signal: controller.signal },
        );
        const payload = await response.json();
        setHits(payload.hits ?? []);
      } catch {
        // Aborted or offline — keep whatever is on screen.
      } finally {
        setLoading(false);
      }
      // Debounce only while typing; the first open should feel instant.
    }, query ? 140 : 0);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [query, open]);

  const filteredCommands = React.useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return commands;
    return commands.filter((command) =>
      `${command.label} ${command.keywords ?? ""}`.toLowerCase().includes(needle),
    );
  }, [commands, query]);

  type Row =
    | { type: "command"; command: Command }
    | { type: "hit"; hit: SearchHit };

  const rows = React.useMemo<Row[]>(
    () => [
      ...hits.map((hit) => ({ type: "hit" as const, hit })),
      ...filteredCommands.map((command) => ({ type: "command" as const, command })),
    ],
    [hits, filteredCommands],
  );

  React.useEffect(() => setActive(0), [query, hits.length]);

  // Keep the highlighted row inside the scroll viewport.
  React.useEffect(() => {
    const node = listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    node?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((current) => (current + 1) % Math.max(rows.length, 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((current) => (current - 1 + rows.length) % Math.max(rows.length, 1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const row = rows[active];
      if (!row) return;
      if (row.type === "command") row.command.run();
      else go(row.hit.href);
    }
  }

  let lastGroup = "";

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-[90] flex items-start justify-center px-4 pt-[12vh]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: DURATION.fast }}
        >
          <button
            type="button"
            aria-label="Close command palette"
            onClick={close}
            className="absolute inset-0 cursor-default bg-dark/25 backdrop-blur-[2px]"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.985 }}
            transition={{ duration: DURATION.base, ease: EASE_OUT }}
            onKeyDown={onKeyDown}
            className="panel relative w-full max-w-xl overflow-hidden bg-surface shadow-pop"
          >
            <div className="flex items-center gap-3 border-b border-line px-4">
              <Search className="size-4 shrink-0 text-ink-subtle" />
              <input
                ref={inputRef}
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search applications, or jump to…"
                aria-label="Search"
                className="h-12 w-full bg-transparent text-lead text-ink outline-none placeholder:text-ink-subtle"
              />
              {loading ? (
                <span className="size-1.5 animate-pulse rounded-full bg-accent" />
              ) : null}
              <kbd className="hidden shrink-0 rounded border border-line px-1.5 py-0.5 font-mono text-meta text-ink-subtle sm:block">
                esc
              </kbd>
            </div>

            <div ref={listRef} className="max-h-[min(24rem,55vh)] overflow-y-auto p-1.5">
              {rows.length === 0 ? (
                /*
                  "Nothing matches" is a result, not a waiting state.

                  It used to show the moment the list was empty, which included
                  the window while the search request was still in flight — so
                  a slow response reported a conclusion the server had not
                  reached yet, then replaced it with the hits it had found.
                */
                <p className="px-3 py-8 text-center text-body text-ink-muted">
                  {loading
                    ? "Searching your applications…"
                    : `Nothing matches “${query}”.`}
                </p>
              ) : (
                rows.map((row, index) => {
                  const group = row.type === "hit" ? "Your applications" : row.command.group;
                  const showGroup = group !== lastGroup;
                  lastGroup = group;
                  const selected = index === active;

                  return (
                    <React.Fragment key={row.type === "hit" ? row.hit.id : row.command.id}>
                      {showGroup ? (
                        <p className="px-3 pb-1 pt-3 text-caption text-ink-subtle">
                          {group}
                        </p>
                      ) : null}
                      <button
                        type="button"
                        data-index={index}
                        onMouseMove={() => setActive(index)}
                        onClick={() =>
                          row.type === "command" ? row.command.run() : go(row.hit.href)
                        }
                        className={cn(
                          "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors",
                          selected ? "bg-raised" : "hover:bg-raised/60",
                        )}
                      >
                        {row.type === "command" ? (
                          <row.command.icon
                            className="size-4 shrink-0 text-ink-subtle"
                            strokeWidth={1.75}
                          />
                        ) : (
                          <FileText className="size-4 shrink-0 text-ink-subtle" strokeWidth={1.75} />
                        )}

                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-body text-ink-strong">
                            {row.type === "command" ? row.command.label : row.hit.title}
                          </span>
                          {row.type === "hit" ? (
                            <span className="block truncate text-caption text-ink-muted">
                              {row.hit.subtitle}
                            </span>
                          ) : null}
                        </span>

                        {row.type === "hit" && row.hit.score !== null ? (
                          <span className="tabular shrink-0 text-body font-semibold text-ink-strong">
                            {row.hit.score}
                          </span>
                        ) : null}
                        {row.type === "hit" && row.hit.meta ? (
                          <span className="shrink-0 text-caption text-ink-subtle">
                            {row.hit.meta}
                          </span>
                        ) : null}

                        {selected ? (
                          <CornerDownLeft className="size-3.5 shrink-0 text-ink-subtle" />
                        ) : (
                          <ArrowRight className="size-3.5 shrink-0 text-transparent" />
                        )}
                      </button>
                    </React.Fragment>
                  );
                })
              )}
            </div>

            <div className="flex items-center gap-4 bg-raised px-4 py-2 text-caption text-ink-subtle">
              <span className="flex items-center gap-1.5">
                <kbd className="rounded border border-line-strong bg-surface px-1 font-mono">↑↓</kbd>
                navigate
              </span>
              <span className="flex items-center gap-1.5">
                <kbd className="rounded border border-line-strong bg-surface px-1 font-mono">↵</kbd>
                open
              </span>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

/** The nav affordance that tells people the palette exists. */
export function CommandTrigger({ className }: { className?: string }) {
  const [mac, setMac] = React.useState(false);
  React.useEffect(() => {
    setMac(/Mac|iPhone|iPad/.test(navigator.platform ?? ""));
  }, []);

  return (
    <button
      type="button"
      onClick={() =>
        window.dispatchEvent(
          new KeyboardEvent("keydown", { key: "k", metaKey: true, bubbles: true }),
        )
      }
      className={cn(
        "focus-ring group hidden items-center gap-2 rounded-full border border-line bg-raised py-1.5 pl-3 pr-1.5 text-body text-ink-subtle transition-colors hover:border-line-strong hover:text-ink lg:flex",
        className,
      )}
    >
      <Search className="size-3.5" strokeWidth={1.75} />
      Search
      <kbd className="rounded border border-line-strong bg-surface px-1.5 py-0.5 font-mono text-meta">
        {mac ? "⌘" : "Ctrl"}K
      </kbd>
    </button>
  );
}
