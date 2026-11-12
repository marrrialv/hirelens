"use client";

import { ArrowRight, Building2, MessageSquare, PenLine } from "lucide-react";
import { Tile } from "@/components/desk/tile";
import { TINT, type TintName } from "@/components/desk/tints";
import { cn } from "@/lib/utils";

/**
 * Where a job can go next, as the hub's tool tiles.
 *
 * Icons travel as names, not components: the page that lists these is a
 * server component, and a component is a function, which cannot cross
 * into a client one as a prop.
 */

const ICONS = { pen: PenLine, chat: MessageSquare, building: Building2 } as const;

export interface NextTile {
  href: string;
  tint: TintName;
  icon: keyof typeof ICONS;
  title: string;
  line: string;
}

export function NextTiles({ tiles }: { tiles: NextTile[] }) {
  return (
    <section className="mt-10">
      <h2 className="text-h3 font-semibold text-ink-strong">Take this job further</h2>
      <div className="stagger mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {tiles.map((tile) => {
          const Icon = ICONS[tile.icon];
          const t = TINT[tile.tint];
          return (
            <Tile key={tile.href} href={tile.href} className={cn("p-5 sm:p-6", t.tile)}>
              <div className={cn("relative z-[2] flex h-full flex-col", t.ink)}>
                <span className="hub-icon grid size-11 place-items-center rounded-2xl bg-surface shadow-card">
                  <Icon className="size-5" aria-hidden />
                </span>
                <h3 className="mt-5 text-lead font-semibold">{tile.title}</h3>
                <p className="mt-1 text-caption leading-relaxed">{tile.line}</p>
                <p className="mt-auto flex items-center gap-1.5 pt-5 text-body font-semibold">
                  Open
                  <ArrowRight className="hub-arrow size-4" aria-hidden />
                </p>
              </div>
            </Tile>
          );
        })}
      </div>
    </section>
  );
}
