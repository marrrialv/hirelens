import {
  AnalysisHeaderSkeleton,
  ChartSkeleton,
  RowsSkeleton,
} from "@/components/app/skeletons";

export default function AnalysisLoading() {
  return (
    <div>
      <AnalysisHeaderSkeleton />
      <div className="container space-y-8 py-12 sm:py-16">
        <ChartSkeleton className="h-48 w-full rounded-xl" />
        <RowsSkeleton rows={5} />
      </div>
    </div>
  );
}
