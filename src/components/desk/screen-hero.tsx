import * as React from "react";
import Link from "next/link";
import { TINT, type TintName } from "@/components/desk/tints";
import { cn } from "@/lib/utils";

/*
 * No "use client" here, on purpose. These have no state and no handlers,
 * and the pages that use them are server components passing an icon — a
 * component, which is a function, and a function cannot be handed across
 * into a client component as a prop.
 */

/**
 * Each word rises in turn. The one large line on a screen.
 *
 * The space goes between the word boxes, never inside them: a space at
 * the end of an inline-block is trailing whitespace on its own line, and
 * the browser removes it — the words then ran together.
 */
export function RiseWords({ text }: { text: string }) {
  return (
    <>
      {text.split(" ").map((word, i) => (
        <React.Fragment key={i}>
          {i > 0 ? " " : null}
          <span
            className="stack-in inline-block"
            style={{ "--stagger-index": i } as React.CSSProperties}
          >
            {word}
          </span>
        </React.Fragment>
      ))}
    </>
  );
}

/**
 * The top of every screen a hub tile opens.
 *
 * It is the tile you tapped, grown to the width of the page: the same
 * colour and the same icon as the tool on the hub. That continuity is the
 * point — you arrive somewhere that is visibly the thing you chose, not a
 * page with a heading on it.
 */
export function ScreenHero({
  tint,
  icon: Icon,
  title,
  line,
  actions,
}: {
  tint: TintName;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  line: React.ReactNode;
  actions?: React.ReactNode;
}) {
  const t = TINT[tint];
  return (
    <section className={cn("relative isolate overflow-hidden rounded-3xl p-6 sm:p-9", t.tile)}>
      {/* Two soft shapes drifting inside the tile. Decorative. */}
      <span aria-hidden className="hub-glow float -right-12 -top-20 size-60 bg-surface/55" />
      <span aria-hidden className="hub-glow float -bottom-24 right-1/4 size-52 bg-surface/40" />

      <div className="relative flex flex-wrap items-end justify-between gap-x-8 gap-y-6">
        <div className={cn("min-w-0 max-w-2xl", t.ink)}>
          <span className="float grid size-12 place-items-center rounded-2xl bg-surface shadow-card">
            <Icon className="size-6" aria-hidden />
          </span>
          <h1 className="display-lg mt-5 text-balance text-h1 leading-[1.08]">
            <RiseWords text={title} />
          </h1>
          <p className="mt-3 max-w-[52ch] text-body leading-relaxed">{line}</p>
        </div>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
    </section>
  );
}

/** A primary and a quiet action, the same two shapes on every screen. */
export function HeroAction({
  href,
  children,
  quiet,
}: {
  href: string;
  children: React.ReactNode;
  quiet?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "focus-ring pressable inline-flex h-11 items-center gap-2 rounded-pill px-5 text-body font-semibold",
        quiet
          ? "bg-surface/85 text-ink-strong ring-1 ring-ink/[0.07]"
          : "bg-accent-fill text-on-accent shadow-float",
      )}
    >
      {children}
    </Link>
  );
}
