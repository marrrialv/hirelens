import { Skeleton } from "@/components/ui/primitives";

/**
 * Route-level loading skeletons.
 *
 * Every navigation in this app does database work on the server, and until now
 * none of them acknowledged the click — the browser held the previous page
 * until the new one was ready, so a slow read was indistinguishable from a
 * dead link.
 *
 * These mirror the real layout rather than showing a spinner, so the page does
 * not reflow when content arrives and the eye already knows where to look. They
 * deliberately show *shape*, never fake numbers: a skeleton that renders a
 * plausible score would be inventing data.
 */

export function PageHeaderSkeleton() {
  return (
    <div className="mb-8">
      <Skeleton className="h-9 w-56" />
      <Skeleton className="mt-3 h-4 w-full max-w-72" />
    </div>
  );
}

/** The persistent analysis header: identity, score, tabs. */
export function AnalysisHeaderSkeleton() {
  return (
    <div className="bg-surface">
      <div className="container pt-7">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="min-w-0 flex-1">
            <Skeleton className="h-7 w-64" />
            <Skeleton className="mt-3 h-4 w-full max-w-80" />
          </div>
          <div className="flex items-end gap-4">
            <Skeleton className="h-12 w-20" />
          </div>
        </div>
        <div className="mt-6 flex gap-6 pb-3">
          {[64, 92, 78, 86, 70].map((width) => (
            <Skeleton key={width} className="h-4" style={{ width }} />
          ))}
        </div>
      </div>
    </div>
  );
}

/** A block of stacked rows — used for lists, tables and requirement sets. */
export function RowsSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="overflow-hidden rounded-xl border border-line">
      {Array.from({ length: rows }).map((_, index) => (
        <div
          key={index}
          className="flex items-center gap-4 border-b border-line px-5 py-4 last:border-0"
        >
          <Skeleton className="h-4 flex-1" style={{ maxWidth: 180 }} />
          <Skeleton className="h-4 flex-1" />
          <Skeleton className="h-5 w-20 shrink-0 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function ChartSkeleton({ className }: { className?: string }) {
  return <Skeleton className={className ?? "h-64 w-full rounded-xl"} />;
}
