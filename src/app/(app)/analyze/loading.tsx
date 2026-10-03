import { PageHeaderSkeleton } from "@/components/app/skeletons";
import { Skeleton } from "@/components/ui/primitives";

/**
 * The analyse page, while its plan check is in flight.
 *
 * Narrower than the others because the page itself is `max-w-3xl`, and the
 * large block is the paste box — the thing the eye goes to.
 */
export default function Loading() {
  return (
    <div className="container max-w-3xl py-6 sm:py-12 lg:py-16">
      <PageHeaderSkeleton />
      <div className="mt-8 space-y-6">
        <div className="rounded-xl bg-surface p-5">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="mt-3 h-10 w-full rounded-full" />
          <Skeleton className="mt-4 h-48 w-full" />
        </div>
        <div className="rounded-xl bg-surface p-5">
          <Skeleton className="h-10 w-full" />
        </div>
      </div>
    </div>
  );
}
