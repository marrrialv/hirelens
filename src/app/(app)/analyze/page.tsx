import type { Metadata } from "next";
import Link from "next/link";
import { requireUser, toPublicUser } from "@/lib/auth/session";
import { countAnalysesThisMonth } from "@/lib/db/store";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, PageHeader } from "@/components/ui/primitives";
import { FREE_ANALYSES_PER_MONTH } from "@/lib/pricing";
import { AnalyzeForm } from "./analyze-form";

export const metadata: Metadata = { title: "Analyze a job" };

export default async function AnalyzePage({
  searchParams,
}: {
  searchParams: Promise<{ welcome?: string }>;
}) {
  const user = await requireUser();
  const { welcome } = await searchParams;
  const publicUser = toPublicUser(user);

  const used = user.plan === "free" ? await countAnalysesThisMonth(user.id) : 0;
  const limitReached = user.plan === "free" && used >= FREE_ANALYSES_PER_MONTH;

  /*
   * A CV can be present and still be unreadable — see the matching guard in
   * `/api/analyze`. That guard is the one that protects the score; this one
   * protects the person's time. Without it the page shows a CV card reading
   * "0 years", accepts a full pasted listing, runs the loading stages, and only
   * then reports that the CV was empty all along. The failure is knowable
   * before any of that work, so it should be stated before any of that work.
   */
  const cvUnusable =
    Boolean(user.cv) && !user.cv!.parsed.roles.length && !user.cv!.parsed.skills.length;

  return (
    <div className="container max-w-3xl py-12 sm:py-16">
      <PageHeader
        title={<>Analyze a job</>}
        description={<>{welcome
            ? "Your CV is in. Now pick a job and find out where you stand."
            : "Your CV against one specific listing — the score, the gaps, and what to change."}</>}
      />

      {!publicUser.cv ? (
        <EmptyState
          title="You haven't added a CV yet."
          description="Every analysis compares your CV against a specific listing, so we need one before we can tell you anything useful."
          action={
            <Button asChild>
              <Link href="/profile">Add your CV</Link>
            </Button>
          }
        />
      ) : cvUnusable ? (
        <EmptyState
          title="We can't read anything from your saved CV."
          description="No roles or skills were found in it, so any score would be built on nothing. Re-uploading usually fixes it — if yours is a PDF, a text-based export reads far better than a scan or a photo."
          action={
            <Button asChild>
              <Link href="/profile">Re-upload your CV</Link>
            </Button>
          }
        />
      ) : limitReached ? (
        <Card className="p-6">
          <p className="display text-h3 text-ink-strong">
            You&rsquo;ve used your free analysis this month.
          </p>
          <p className="mt-1.5 max-w-lg text-body leading-relaxed text-ink-muted">
            The free plan includes {FREE_ANALYSES_PER_MONTH} analysis per month.
            Pro removes the limit and adds CV optimisation, the interview
            simulator and full company research.
          </p>
          <div className="mt-5 flex gap-3">
            <Button asChild>
              <Link href="/settings#plan">Activate Pro</Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href="/applications">Review past analyses</Link>
            </Button>
          </div>
        </Card>
      ) : (
        <AnalyzeForm cv={publicUser.cv} />
      )}
    </div>
  );
}
