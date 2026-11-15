"use client";

import * as React from "react";
import { parseCvBlocks } from "@/lib/lens";
import { BlockText } from "@/components/cv/cv-paper";
import { cn } from "@/lib/utils";

/* The thumbnail, in a page's proportions (1 : 1.414). */
const W = 140;
const H = 198;
/* The widths the CV may be set at before it is scaled down. A long CV set
   narrow is a tall strip; set wider it wraps less and comes out nearer a
   page's shape, so the one that lets it be largest is kept. */
const PAGES = [560, 680, 800, 940, 1100];

/**
 * A CV at thumbnail size, whole.
 *
 * The real text is set at full size and scaled down, so the shape of the
 * page is the shape of the CV. It used to be scaled to the thumbnail's
 * width only, which cut every CV off a third of the way down. Now, once it
 * is on screen, it is measured at a few widths and set at the one where
 * the whole CV fits largest, centred — the whole CV is in the picture, and
 * a long one fills the page rather than standing in it as a thin strip.
 * The server renders the narrowest width (it cannot measure), and the
 * first browser frame corrects it.
 */
export function CvThumb({ text, className }: { text: string; className?: string }) {
  const blocks = parseCvBlocks(text);
  const page = React.useRef<HTMLDivElement>(null);
  const [setting, setSetting] = React.useState({ width: PAGES[0], scale: W / PAGES[0] });

  React.useLayoutEffect(() => {
    const el = page.current;
    if (!el) return;
    let best = { width: PAGES[0], scale: 0 };
    for (const width of PAGES) {
      el.style.width = `${width}px`;
      /* offsetHeight ignores the transform: it is the page's full height. */
      const scale = Math.min(W / width, H / el.offsetHeight);
      if (scale > best.scale) best = { width, scale };
    }
    el.style.width = `${best.width}px`;
    setSetting(best);
  }, [text]);

  const { width, scale } = setting;
  const left = (W - width * scale) / 2;

  return (
    <div
      aria-hidden
      className={cn(
        "relative shrink-0 overflow-hidden rounded-xl bg-white shadow-[0_6px_18px_-8px_hsl(220_30%_30%/0.35)] ring-1 ring-line",
        className,
      )}
      style={{ width: W, height: H }}
    >
      <div
        ref={page}
        className="pointer-events-none absolute left-0 top-0 origin-top-left select-none px-10 py-9"
        style={{ width, transform: `translateX(${left}px) scale(${scale})` }}
      >
        {blocks.map((block) => (
          <div key={block.id}>
            <BlockText block={block} />
          </div>
        ))}
      </div>
    </div>
  );
}
