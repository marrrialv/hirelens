"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowRight, GripVertical } from "lucide-react";
import { STAGES, STAGE_LABEL, jobHeading, type Application, type Stage } from "@/lib/types";
import { useToast } from "@/components/ui/toast";
import { DURATION, EASE_OUT } from "@/lib/motion";
import { scoreTextClass } from "@/lib/scoring/tone";
import { cn, relativeTime } from "@/lib/utils";
import type { MoveResult } from "@/app/(app)/applications/board/actions";

/**
 * The pipeline board.
 *
 * Drag-and-drop is the fast path, but it is never the *only* path: every card
 * also carries back/forward controls that work with a keyboard and a screen
 * reader. A board you can only operate with a mouse is a board a lot of people
 * simply cannot use.
 *
 * Moves are optimistic — the card lands where you dropped it immediately — and
 * roll back with an explanation if the server rejects them.
 */

const STAGE_ACCENT: Record<Stage, string> = {
  saved: "bg-ink-subtle",
  preparing: "bg-ink-subtle",
  applied: "bg-accent",
  assessment: "bg-accent",
  interview: "bg-accent",
  final: "bg-accent",
  offer: "bg-positive-fill",
  rejected: "bg-negative-fill",
};

export function ApplicationBoard({
  applications,
  moveAction,
}: {
  applications: Application[];
  moveAction: (id: string, stage: Stage) => Promise<MoveResult>;
}) {
  const [items, setItems] = React.useState(applications);
  const [dragging, setDragging] = React.useState<string | null>(null);
  const [over, setOver] = React.useState<Stage | null>(null);
  const [pending, startTransition] = React.useTransition();
  const { toast } = useToast();
  const reduced = useReducedMotion();

  // Server data wins whenever it changes underneath us.
  React.useEffect(() => setItems(applications), [applications]);

  const move = React.useCallback(
    (id: string, stage: Stage) => {
      const application = items.find((entry) => entry.id === id);
      if (!application || application.stage === stage) return;

      const previous = items;
      setItems((current) =>
        current.map((entry) =>
          entry.id === id
            ? { ...entry, stage, updatedAt: new Date().toISOString() }
            : entry,
        ),
      );

      startTransition(async () => {
        const result = await moveAction(id, stage);
        if (!result.ok) {
          setItems(previous);
          toast({
            title: "That move didn't stick",
            description: result.error ?? "Try again in a moment.",
            tone: "error",
          });
          return;
        }
        toast({
          title: `${application.company} → ${STAGE_LABEL[stage]}`,
          description: "Stage updated and added to the timeline.",
        });
      });
    },
    [items, moveAction, toast],
  );

  const byStage = React.useMemo(() => {
    const map = new Map<Stage, Application[]>();
    for (const stage of STAGES) map.set(stage, []);
    for (const application of items) map.get(application.stage)?.push(application);
    return map;
  }, [items]);

  return (
    <div
      className={cn(
        "flex gap-3 overflow-x-auto pb-4",
        pending && "cursor-progress",
      )}
    >
      {STAGES.map((stage) => {
        const column = byStage.get(stage) ?? [];
        const isOver = over === stage;

        return (
          <section
            key={stage}
            aria-label={`${STAGE_LABEL[stage]} — ${column.length} applications`}
            onDragOver={(event) => {
              event.preventDefault();
              setOver(stage);
            }}
            onDragLeave={() => setOver((current) => (current === stage ? null : current))}
            onDrop={(event) => {
              event.preventDefault();
              const id = event.dataTransfer.getData("text/plain");
              setOver(null);
              setDragging(null);
              if (id) move(id, stage);
            }}
            className={cn(
              "flex w-[268px] shrink-0 flex-col rounded-xl border transition-colors duration-200",
              isOver
                ? "border-accent/60 bg-accent-soft"
                : "border-line bg-raised",
            )}
          >
            <header className="flex items-center gap-2 px-3.5 pb-2 pt-3">
              <span className={cn("size-1.5 rounded-full", STAGE_ACCENT[stage])} />
              <h2 className="text-body font-semibold text-ink-strong">
                {STAGE_LABEL[stage]}
              </h2>
              <span className="tabular ml-auto text-caption text-ink-muted">
                {column.length}
              </span>
            </header>

            <div className="flex min-h-[88px] flex-1 flex-col gap-2 p-2">
              <AnimatePresence initial={false} mode="popLayout">
                {column.map((application) => (
                  <BoardCard
                    key={application.id}
                    application={application}
                    dragging={dragging === application.id}
                    reduced={Boolean(reduced)}
                    onDragStart={(event) => {
                      event.dataTransfer.setData("text/plain", application.id);
                      event.dataTransfer.effectAllowed = "move";
                      setDragging(application.id);
                    }}
                    onDragEnd={() => {
                      setDragging(null);
                      setOver(null);
                    }}
                    onMove={(direction) => {
                      const index = STAGES.indexOf(application.stage);
                      const next = STAGES[index + direction];
                      if (next) move(application.id, next);
                    }}
                  />
                ))}
              </AnimatePresence>

              {column.length === 0 ? (
                <p className="grid flex-1 place-items-center px-2 text-center text-caption text-ink-muted">
                  {isOver ? "Drop here" : "Nothing here"}
                </p>
              ) : null}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function BoardCard({
  application,
  dragging,
  reduced,
  onDragStart,
  onDragEnd,
  onMove,
}: {
  application: Application;
  dragging: boolean;
  reduced: boolean;
  onDragStart: (event: React.DragEvent) => void;
  onDragEnd: () => void;
  onMove: (direction: -1 | 1) => void;
}) {
  const index = STAGES.indexOf(application.stage);

  return (
    // Two layers on purpose: motion owns layout/enter/exit, and the inner
    // element owns native HTML5 drag. Motion reserves `onDragStart` for its own
    // pointer-gesture system, so the two cannot live on the same node.
    <motion.div
      layout={!reduced}
      initial={reduced ? false : { opacity: 0, scale: 0.97 }}
      animate={{ opacity: dragging ? 0.4 : 1, scale: 1 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
      transition={{ duration: DURATION.fast, ease: EASE_OUT }}
    >
      <article
        draggable
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        className="panel panel-interactive group cursor-grab p-3 active:cursor-grabbing"
      >
        <div className="flex items-start gap-2">
          <GripVertical
            className="mt-0.5 size-3.5 shrink-0 text-ink-subtle/60 transition-colors group-hover:text-ink-subtle"
            aria-hidden
          />
          <div className="min-w-0 flex-1">
            <Link
              href={`/applications/${application.id}`}
              className="focus-ring block rounded text-body font-semibold text-ink-strong hover:underline"
            >
              {jobHeading(application.company, application.role).title}
            </Link>
            <p className="mt-0.5 truncate text-caption text-ink-muted">
              {jobHeading(application.company, application.role).subtitle}
            </p>
          </div>
          {application.score !== null ? (
            <span
              className={cn(
                "tabular shrink-0 text-body font-semibold",
                scoreTextClass(application.score),
              )}
            >
              {application.score}
            </span>
          ) : null}
        </div>

        {application.nextAction ? (
          <p className="mt-2 line-clamp-2 rounded border border-line bg-raised px-2 py-1.5 text-caption leading-snug text-ink-muted">
            {application.nextAction}
          </p>
        ) : null}

        <div className="mt-2.5 flex items-center justify-between">
          <span className="text-caption text-ink-subtle">
            {relativeTime(application.updatedAt)}
          </span>

          {/* Keyboard-accessible equivalent of dragging. */}
          <span className="flex gap-0.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
            <button
              type="button"
              onClick={() => onMove(-1)}
              disabled={index === 0}
              aria-label={`Move ${application.company} to ${STAGE_LABEL[STAGES[index - 1] ?? application.stage]}`}
              className="focus-ring flex size-7 items-center justify-center rounded text-ink-subtle transition-colors hover:bg-raised hover:text-ink-strong disabled:opacity-30"
            >
              <ArrowLeft className="size-3" />
            </button>
            <button
              type="button"
              onClick={() => onMove(1)}
              disabled={index === STAGES.length - 1}
              aria-label={`Move ${application.company} to ${STAGE_LABEL[STAGES[index + 1] ?? application.stage]}`}
              className="focus-ring flex size-7 items-center justify-center rounded text-ink-subtle transition-colors hover:bg-raised hover:text-ink-strong disabled:opacity-30"
            >
              <ArrowRight className="size-3" />
            </button>
          </span>
        </div>
      </article>
    </motion.div>
  );
}
