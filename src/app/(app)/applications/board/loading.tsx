import {
  PageHeaderSkeleton,
  RowsSkeleton,
} from "@/components/app/skeletons";

/**
 * Shown while this route's server read is in flight.
 *
 * Mirrors the page's own layout, so arriving content does not shift anything.
 */
export default function Loading() {
  return (
    <div className="container py-6 sm:py-12 lg:py-16">
      <PageHeaderSkeleton />
      <div className="mt-8">
        <RowsSkeleton rows={6} />
      </div>
    </div>
  );
}
