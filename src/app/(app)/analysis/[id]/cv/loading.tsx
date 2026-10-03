import { RowsSkeleton } from "@/components/app/skeletons";
import { Skeleton } from "@/components/ui/primitives";

export default function Loading() {
  return (
    <div className="w-full">
      <Skeleton className="h-7 w-64" />
      <Skeleton className="mt-3 h-4 w-full max-w-96" />
      <div className="mt-8">
        <RowsSkeleton rows={5} />
      </div>
    </div>
  );
}
