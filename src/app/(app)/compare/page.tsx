import type { Metadata } from "next";
import { Columns2, Plus } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { listAnalyses } from "@/lib/db/store";
import { HeroAction, ScreenHero } from "@/components/desk/screen-hero";
import { CompareBoard } from "@/components/desk/compare-board";

export const metadata: Metadata = { title: "Compare" };

export default async function ComparePage() {
  const user = await requireUser();
  const all = await listAnalyses(user.id);

  /* One tile per job, newest check first — the same job checked twice is
     not two things to compare. */
  const seen = new Set<string>();
  const analyses = [...all]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .filter((a) => {
      const key = `${a.job.company ?? ""}|${a.job.title}`.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

  const enough = analyses.length >= 2;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
      <ScreenHero
        tint="peach"
        icon={Columns2}
        title="Compare your jobs"
        line={
          enough
            ? "Put two or three side by side and see which one your next hour is worth most on, and exactly where they differ."
            : "Check at least two jobs and this is where you see which one deserves your next hour."
        }
        actions={
          enough ? null : (
            <HeroAction href="/analyze">
              <Plus className="size-4" aria-hidden />
              Check a job
            </HeroAction>
          )
        }
      />

      {enough ? <CompareBoard analyses={analyses} /> : null}
    </div>
  );
}
