"use client";

import * as React from "react";
import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * The error boundary *inside* the app.
 *
 * The root boundary already handled thrown errors well — brand, an explanation,
 * a retry — but it sits above the `(app)` layout, so any failure on a signed-in
 * page replaced the entire shell. The navigation vanished, and the only way out
 * of a broken settings page was the browser's back button.
 *
 * A boundary at the group level renders *below* the layout, so the bar stays,
 * every other route stays one click away, and a failure reads as one screen
 * having a problem rather than the product having fallen over. That distinction
 * matters most on the pages where it is most likely to happen — an analysis that
 * fails to build should not make someone doubt whether their CV is still there.
 *
 * `reset()` leads because most failures here are transient: a store read racing
 * a write, a research fetch timing out. The digest is shown because it is the
 * only thing that makes a support conversation possible.
 */
export default function AppSectionError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    console.error("[hirelens] error in app route:", error);
  }, [error]);

  return (
    <div className="container py-6 sm:py-12 lg:py-16">
      <div className="panel max-w-xl px-6 py-8 sm:px-8">
        <h1 className="display text-h2 text-ink-strong">
          This screen didn&rsquo;t load.
        </h1>
        <p className="mt-3 text-lead leading-relaxed text-ink-muted">
          Your CV, your applications and every analysis you have run are
          untouched — this is a rendering failure, not data loss.
        </p>

        <div className="mt-7 flex flex-wrap gap-3">
          <Button onClick={reset}>
            <RotateCcw />
            Try again
          </Button>
          <Button asChild variant="secondary">
            <Link href="/dashboard">Go to your overview</Link>
          </Button>
        </div>

        {error.digest ? (
          <p className="tabular mt-7 pt-4 text-caption text-ink-subtle">
            Reference {error.digest}
          </p>
        ) : null}
      </div>
    </div>
  );
}
