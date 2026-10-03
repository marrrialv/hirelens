import Link from "next/link";
import { Button } from "@/components/ui/button";
import { MinimalHeader } from "@/components/marketing/chrome";

/**
 * The 404 page.
 *
 * `notFound()` is called from six routes — every analysis surface and the
 * application detail page — and without this file all of them landed on Next's
 * unstyled default: no navigation, no brand, no way back. A dead end reached by
 * a mistyped or stale URL is the cheapest possible place to lose someone.
 *
 * The recovery links are the two things a lost user actually wants: the list of
 * everything they have, and the action that creates a new one.
 */
export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col">
      <MinimalHeader />

      <main className="container flex flex-1 items-center pb-20 pt-28">
        <div className="max-w-lg">
          <p className="tabular text-body font-semibold text-ink-subtle">404</p>
          <h1 className="mt-3 display text-section text-ink-strong">
            That page isn&rsquo;t here.
          </h1>
          <p className="mt-4 text-lead leading-relaxed text-ink-muted">
            The link may be out of date, or the analysis it pointed at was
            deleted. Everything you&rsquo;ve analysed is still in your
            applications.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild>
              <Link href="/applications">Your applications</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/analyze">Analyze a job</Link>
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}
