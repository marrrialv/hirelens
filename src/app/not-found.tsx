import { Door, DoorAction } from "@/components/shell/door";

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
    <Door className="items-center pb-20 pt-10">
      <div className="app-card max-w-xl p-8 sm:p-10">
        <p className="tabular text-caption font-semibold text-accent">404</p>
        <h1 className="mt-3 text-[2rem] font-bold leading-tight tracking-[-0.03em] text-ink-strong">
          That page isn&rsquo;t here.
        </h1>
        <p className="mt-3 text-body leading-relaxed text-ink-muted">
          The link may be out of date, or the analysis it pointed at was deleted. Everything
          you&rsquo;ve checked is still in your applications.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <DoorAction href="/applications">Your applications</DoorAction>
          <DoorAction href="/analyze" quiet>
            Check a job
          </DoorAction>
        </div>
      </div>
    </Door>
  );
}
