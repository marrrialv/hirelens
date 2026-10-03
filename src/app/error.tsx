"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { MinimalHeader } from "@/components/marketing/chrome";

/**
 * The error boundary.
 *
 * Previously any thrown server error rendered Next's default page — no
 * navigation, no brand, no route home. This product asks people to upload a CV
 * and read a verdict about their career; dropping them onto a bare stack trace
 * at the moment something breaks costs more trust here than it would in most
 * software.
 *
 * `reset()` is offered first because most failures in this app are transient
 * (a store read racing a write, a research fetch timing out) and retrying in
 * place is genuinely likely to work. The digest is shown because it is the only
 * thing that makes a support conversation possible, and hiding it helps nobody.
 */
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    console.error("[hirelens] unhandled error:", error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col">
      <MinimalHeader />

      <main id="main" className="container flex flex-1 items-center pb-20 pt-28">
        <div className="max-w-lg">
          <h1 className="display text-section text-ink-strong">
            Something broke on our side.
          </h1>
          <p className="mt-4 text-lead leading-relaxed text-ink-muted">
            Your CV and your analyses are safe — nothing was lost. This screen
            failed to build, which is usually temporary.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Button onClick={reset}>Try again</Button>
            <Button asChild variant="outline">
              <Link href="/dashboard">Back to your dashboard</Link>
            </Button>
          </div>

          {error.digest ? (
            <p className="tabular mt-8 pt-4 text-caption text-ink-subtle">
              Reference {error.digest}
            </p>
          ) : null}
        </div>
      </main>
    </div>
  );
}
