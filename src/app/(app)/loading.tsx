import { PageHeaderSkeleton, RowsSkeleton } from "@/components/app/skeletons";

export default function AppLoading() {
  return (
    <div className="container py-6 sm:py-12 lg:py-16">
      <PageHeaderSkeleton />
      <RowsSkeleton />
    </div>
  );
}
