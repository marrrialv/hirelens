import { PageHeaderSkeleton, RowsSkeleton } from "@/components/app/skeletons";

export default function AppLoading() {
  return (
    <div className="container py-12 sm:py-16">
      <PageHeaderSkeleton />
      <RowsSkeleton />
    </div>
  );
}
