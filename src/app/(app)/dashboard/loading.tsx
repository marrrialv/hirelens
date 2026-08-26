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
    <div className="container py-12 sm:py-16">
      <PageHeaderSkeleton />
      <div className="mt-10">
        <RowsSkeleton rows={4} />
      </div>
      <div className="mt-16">
        <RowsSkeleton rows={3} />
      </div>
    </div>
  );
}
