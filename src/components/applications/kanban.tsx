"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { LayoutGroup, motion } from "motion/react";
import { useReducedMotion } from "@/components/motion/use-reduced-motion";
import { ArrowRight, Ellipsis } from "lucide-react";
import { jobHeading, type Application, type Stage } from "@/lib/types";
import { CompanyMark } from "@/components/ui/company-logo";
import { AnimatedNumber } from "@/components/motion/animated-number";
import type { CompanyLogo } from "@/lib/company-logo";
import { useToast } from "@/components/ui/toast";
import { cn, relativeTime } from "@/lib/utils";
import type { MoveResult } from "@/app/(app)/applications/board/actions";

/**
 * My Applications, as columns — built to Maria's mockup of 2026-11-12.
 *
 * Eight stages are folded into five columns, because nobody files a job
 * under "assessment" in their head: they think applied, interviewing,
 * offer, no. "Saved" holds the ones not sent yet, so nothing tracked ever
 * falls off the board.
 *
 * A card moves by dragging it, or from its menu — dragging is the quick
 * way, never the only way: the menu works with a keyboard and a screen
 * reader. Moves land at once and roll back, with a message, if the server
 * refuses them. A card that changes column slides there rather than
 * vanishing from one and appearing in the other.
 */

const COLUMNS: { key: string; label: string; dot: string; stages: Stage[]; target: Stage }[] = [
  { key: "saved", label: "Not sent yet", dot: "bg-[hsl(230_12%_62%)]", stages: ["saved", "preparing"], target: "saved" },
  { key: "applied", label: "Applied", dot: "bg-[hsl(217_91%_60%)]", stages: ["applied"], target: "applied" },
  {
    key: "interview",
    label: "Interview",
    dot: "bg-[hsl(258_80%_62%)]",
    stages: ["assessment", "interview", "final"],
    target: "interview",
  },
  { key: "offer", label: "Offer", dot: "bg-[hsl(152_65%_42%)]", stages: ["offer"], target: "offer" },
  { key: "rejected", label: "Rejected", dot: "bg-[hsl(0_80%_58%)]", stages: ["rejected"], target: "rejected" },
];

const columnOf = (stage: Stage) => COLUMNS.find((c) => c.stages.includes(stage)) ?? COLUMNS[0];

function status(a: Application): { text: string; tone?: "good" | "quiet" } {
  switch (a.stage) {
    case "saved":
      return { text: `Saved ${relativeTime(a.updatedAt)}` };
    case "preparing":
      return { text: "Getting ready" };
    case "applied":
      return { text: `Applied ${relativeTime(a.appliedAt ?? a.updatedAt)}` };
    case "assessment":
      return { text: "Assessment stage" };
    case "interview":
      return { text: "Interviewing" };
    case "final":
      return { text: "Final interview" };
    case "offer":
      return { text: "Offer received", tone: "good" };
    case "rejected":
      return { text: "Not selected", tone: "quiet" };
  }
}

export function Kanban({
  applications,
  logos,
  moveAction,
}: {
  applications: Application[];
  /** Each application's company logo, looked up on the server; null when unknown. */
  logos: Record<string, CompanyLogo | null>;
  moveAction: (id: string, stage: Stage) => Promise<MoveResult>;
}) {
  const [items, setItems] = React.useState(applications);
  const [over, setOver] = React.useState<string | null>(null);
  const [, startTransition] = React.useTransition();
  const { toast } = useToast();
  const reduced = useReducedMotion();
  const router = useRouter();

  /* Fresh data from the server wins — adjusted during render rather than
     in an effect, so the board never paints one frame of stale cards. */
  const [source, setSource] = React.useState(applications);
  if (source !== applications) {
    setSource(applications);
    setItems(applications);
  }

  const move = (id: string, column: (typeof COLUMNS)[number]) => {
    const card = items.find((a) => a.id === id);
    if (!card || column.stages.includes(card.stage)) return;
    const previous = items;
    setItems((current) =>
      current.map((a) =>
        a.id === id ? { ...a, stage: column.target, updatedAt: new Date().toISOString() } : a,
      ),
    );
    startTransition(async () => {
      const result = await moveAction(id, column.target);
      if (!result.ok) {
        setItems(previous);
        toast({
          title: "That move didn't stick",
          description: result.error ?? "Try again in a moment.",
          tone: "error",
        });
        return;
      }
      toast({ title: `${card.company} moved to ${column.label}` });
      router.refresh();
    });
  };

  const spring = reduced
    ? { duration: 0 }
    : ({ type: "spring", duration: 0.4, bounce: 0 } as const);

  const dropProps = (column: (typeof COLUMNS)[number]) => ({
    onDragOver: (event: React.DragEvent) => {
      event.preventDefault();
      setOver(column.key);
    },
    onDragLeave: () => setOver((current) => (current === column.key ? null : current)),
    onDrop: (event: React.DragEvent) => {
      event.preventDefault();
      setOver(null);
      const id = event.dataTransfer.getData("text/plain");
      if (id) move(id, column);
    },
  });

  const cardsIn = (column: (typeof COLUMNS)[number]) =>
    items
      .filter((a) => column.stages.includes(a.stage))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const saved = COLUMNS[0];
  const savedCards = cardsIn(saved);

  const renderCards = (cards: Application[]) =>
    cards.map((card, i) => (
      <motion.li
        key={card.id}
        layout={!reduced}
        layoutId={reduced ? undefined : `card-${card.id}`}
        initial={reduced ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...spring, delay: reduced ? 0 : Math.min(i, 6) * 0.04 }}
        className="min-w-0"
      >
        <Card application={card} logo={logos[card.id] ?? null} onMove={(c) => move(card.id, c)} />
      </motion.li>
    ));

  return (
    <LayoutGroup>
      {/*
        Not sent yet. The mockup's board has four columns, and a fifth
        squeezed every card to a sliver; the jobs you have saved but not
        sent sit above it instead, as a strip you can drag from and drop
        back onto.
      */}
      {savedCards.length ? (
        <section
          aria-label={`Not sent yet: ${savedCards.length}`}
          {...dropProps(saved)}
          className={cn(
            "mb-4 rounded-2xl border p-3 transition-[background-color,border-color] duration-200",
            over === saved.key ? "border-accent/40 bg-accent-soft" : "border-line bg-[hsl(240_33%_97%)]/80 dark:bg-surface/40",
          )}
        >
          <h2 className="flex items-center gap-2 px-1.5 pb-3 pt-1 text-body font-semibold text-ink-strong">
            <span aria-hidden className={cn("size-2.5 rounded-full", saved.dot)} />
            Not sent yet
            <span className="font-normal tabular-nums text-ink-muted">
              (<AnimatedNumber value={savedCards.length} />)
            </span>
          </h2>
          <ul className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">{renderCards(savedCards)}</ul>
        </section>
      ) : null}

      <div className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 [scrollbar-width:thin] sm:-mx-6 sm:px-6 xl:mx-0 xl:grid xl:grid-cols-4 xl:overflow-visible xl:px-0">
        {COLUMNS.slice(1).map((column) => {
          const cards = cardsIn(column);
          const isOver = over === column.key;
          return (
            <section
              key={column.key}
              aria-label={`${column.label}: ${cards.length}`}
              {...dropProps(column)}
              className={cn(
                "flex min-h-[460px] w-[272px] shrink-0 snap-start flex-col rounded-2xl border p-3 transition-[background-color,border-color] duration-200 xl:w-auto xl:min-w-0",
                isOver
                  ? "border-accent/40 bg-accent-soft"
                  : "border-line bg-[hsl(240_33%_97%)]/80 dark:bg-surface/40",
              )}
            >
              <h2 className="flex items-center gap-2 px-1.5 pb-3 pt-1 text-body font-semibold text-ink-strong">
                <span aria-hidden className={cn("size-2.5 rounded-full", column.dot)} />
                {column.label}
                {/* The count ticks to its new value when a card moves in or out. */}
                <span className="font-normal tabular-nums text-ink-muted">
                  (<AnimatedNumber value={cards.length} />)
                </span>
              </h2>

              <ul className="flex flex-1 flex-col gap-2.5">
                {renderCards(cards)}
                {cards.length === 0 ? (
                  <li
                    className={cn(
                      "grid flex-1 place-items-center rounded-xl border-2 border-dashed px-4 py-8 text-center text-caption transition-colors",
                      isOver ? "border-accent/50 text-accent" : "border-line text-ink-subtle",
                    )}
                  >
                    Drop a job here
                  </li>
                ) : null}
              </ul>
            </section>
          );
        })}
      </div>
    </LayoutGroup>
  );
}

function Card({
  application,
  logo,
  onMove,
}: {
  application: Application;
  logo: CompanyLogo | null;
  onMove: (column: (typeof COLUMNS)[number]) => void;
}) {
  const heading = jobHeading(application.company, application.role);
  const s = status(application);
  const here = columnOf(application.stage);
  const [dragging, setDragging] = React.useState(false);

  return (
    <div
      draggable
      onDragStart={(event) => {
        event.dataTransfer.setData("text/plain", application.id);
        event.dataTransfer.effectAllowed = "move";
        setDragging(true);
      }}
      onDragEnd={() => setDragging(false)}
      className={cn(
        "group relative cursor-grab rounded-xl border border-line bg-surface p-3.5 shadow-[0_1px_2px_hsl(240_30%_20%/0.04)] transition-[box-shadow,transform,opacity] duration-200 active:cursor-grabbing [@media(hover:hover)]:hover:-translate-y-0.5 [@media(hover:hover)]:hover:shadow-card",
        dragging && "opacity-50 outline-dashed outline-2 outline-offset-2 outline-accent/40",
      )}
    >
      <div className="flex items-start gap-3">
        <CompanyMark name={heading.title} logo={logo} size={36} />
        <div className="min-w-0 flex-1">
          <Link
            href={`/applications/${application.id}`}
            draggable={false}
            className="focus-ring block truncate rounded text-body font-semibold text-ink-strong after:absolute after:inset-0 after:content-['']"
          >
            {heading.title}
          </Link>
          <p className="truncate text-caption text-ink-muted">{heading.subtitle}</p>
          <p
            className={cn(
              "mt-1.5 text-[0.8125rem]",
              s.tone === "good"
                ? "font-semibold text-[hsl(152_65%_30%)]"
                : "text-ink-subtle",
            )}
          >
            {s.text}
          </p>
        </div>

        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              aria-label={`Options for ${heading.title}`}
              className="focus-ring relative z-[1] -mr-1 -mt-1 grid size-8 shrink-0 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-ink/[0.05] hover:text-ink-strong"
            >
              <Ellipsis className="size-4" aria-hidden />
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={6}
              className="z-50 min-w-48 rounded-xl border border-line bg-surface p-1 shadow-pop data-[state=open]:animate-fade-in"
            >
              <DropdownMenu.Item asChild>
                <Link
                  href={`/applications/${application.id}`}
                  className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-caption font-semibold text-ink-strong outline-none data-[highlighted]:bg-accent-soft"
                >
                  Open
                  <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              </DropdownMenu.Item>
              <DropdownMenu.Separator className="my-1 h-px bg-line" />
              <DropdownMenu.Label className="px-2.5 pb-1 pt-1.5 text-[0.75rem] text-ink-subtle">
                Move to
              </DropdownMenu.Label>
              {COLUMNS.filter((c) => c.key !== here.key).map((column) => (
                <DropdownMenu.Item
                  key={column.key}
                  onSelect={() => onMove(column)}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-caption text-ink outline-none data-[highlighted]:bg-accent-soft data-[highlighted]:text-ink-strong"
                >
                  <span aria-hidden className={cn("size-2 rounded-full", column.dot)} />
                  {column.label}
                </DropdownMenu.Item>
              ))}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
    </div>
  );
}
