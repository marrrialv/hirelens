import { RowsSkeleton } from "@/components/app/skeletons";
import { Skeleton } from "@/components/ui/primitives";

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-[1320px]">
      <Skeleton className="h-7 w-full max-w-72" />
      <Skeleton className="mt-3 h-4 w-full max-w-96" />
      <div className="mt-8">
        <RowsSkeleton rows={6} />
      </div>
    </div>
  );
}
