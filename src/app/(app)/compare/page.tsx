import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { listAnalyses } from "@/lib/db/store";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/primitives";
import { CompareView } from "@/components/analysis/compare-view";

export const metadata: Metadata = { title: "Compare" };

export default async function ComparePage() {
  const user = await requireUser();
  const analyses = await listAnalyses(user.id);

  return (
    <div className="container py-12 sm:py-16">
      <PageHeader
        title={<>Compare applications</>}
        description={<>Where your effort is actually worth spending — the same seven
          dimensions across every role you&rsquo;ve analysed.</>}
      />

      {analyses.length < 2 ? (
        <EmptyState
          title="Not enough to compare yet."
          description="Analyse at least two jobs and this page will show you which one deserves your next hour, and exactly where they differ."
          action={
            <Button asChild>
              <Link href="/analyze">Analyze a job</Link>
            </Button>
          }
        />
      ) : (
        <CompareView analyses={analyses} />
      )}
    </div>
  );
}
