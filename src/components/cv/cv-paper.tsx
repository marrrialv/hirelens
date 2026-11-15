import * as React from "react";
import { parseCvBlocks, type CvBlock } from "@/lib/lens";
import { cn } from "@/lib/utils";

/**
 * A CV, set as a page: the name like a name, a role like a role, bullets
 * as bullets. Read from the CV's own text with the same block reader the
 * marked-up CV uses, so a CV looks the same wherever it is shown.
 */

export function BlockText({ block }: { block: CvBlock }) {
  switch (block.kind) {
    case "name":
      return <p className="text-[1.75rem] font-bold tracking-[-0.03em] text-ink-strong">{block.text}</p>;
    case "title":
      return <p className="mt-1 text-lead text-ink-muted">{block.text}</p>;
    case "contact":
      return <p className="mt-1.5 text-caption text-ink-subtle">{block.text}</p>;
    case "heading":
      return <h3 className="microlabel mb-3 mt-8 border-b border-line pb-2">{block.text}</h3>;
    case "role":
      return <p className="mt-5 text-body font-semibold text-ink-strong">{block.text}</p>;
    case "dates":
      return <p className="mt-0.5 text-caption text-ink-subtle">{block.text}</p>;
    case "bullet":
      return (
        <div className="mt-2.5 flex gap-3 text-body leading-relaxed text-ink">
          <span aria-hidden className="mt-[0.7em] size-1 shrink-0 rounded-full bg-ink-subtle" />
          <div className="min-w-0">{block.text}</div>
        </div>
      );
    default:
      return <p className="mt-2 text-body leading-[1.8] text-ink">{block.text}</p>;
  }
}

export function CvPaper({ text, className }: { text: string; className?: string }) {
  const blocks = parseCvBlocks(text);
  return (
    <article className={cn("rounded-2xl bg-white px-6 py-8 shadow-card ring-1 ring-line sm:px-12 sm:py-12", className)}>
      {blocks.map((block) => (
        <div key={block.id}>
          <BlockText block={block} />
        </div>
      ))}
    </article>
  );
}

/* The thumbnail is in cv-thumb.tsx: it measures the page in the browser. */
