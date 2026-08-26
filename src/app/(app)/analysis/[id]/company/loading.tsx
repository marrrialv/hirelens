import { RowsSkeleton } from "@/components/app/skeletons";
import { Skeleton } from "@/components/ui/primitives";

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-[1320px]">
      <Skeleton className="h-7 w-56" />
      <Skeleton className="mt-3 h-4 w-full max-w-xl" />
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,320px)]">
        <RowsSkeleton rows={5} />
        <RowsSkeleton rows={4} />
      </div>
    </div>
  );
}
