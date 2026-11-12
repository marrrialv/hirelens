import * as React from "react";
import { parseCvBlocks, type CvBlock } from "@/lib/lens";
import { cn } from "@/lib/utils";

/**
 * A CV, set as a page: the name like a name, a role like a role, bullets
 * as bullets. Read from the CV's own text with the same block reader the
 * marked-up CV uses, so a CV looks the same wherever it is shown.
 */

function BlockText({ block }: { block: CvBlock }) {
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

/**
 * The first page of a CV at thumbnail size: the real text, set at full
 * size and scaled down, so the shape of the page is the shape of the CV.
 */
export function CvThumb({ text, className }: { text: string; className?: string }) {
  const blocks = parseCvBlocks(text).slice(0, 26);
  return (
    <div
      aria-hidden
      className={cn(
        "relative h-[150px] w-[116px] shrink-0 overflow-hidden rounded-xl bg-white shadow-[0_6px_18px_-8px_hsl(240_30%_30%/0.35)] ring-1 ring-line",
        className,
      )}
    >
      <div className="pointer-events-none absolute left-0 top-0 w-[560px] origin-top-left scale-[0.207] select-none px-10 py-9">
        {blocks.map((block) => (
          <div key={block.id}>
            <BlockText block={block} />
          </div>
        ))}
      </div>
    </div>
  );
}
