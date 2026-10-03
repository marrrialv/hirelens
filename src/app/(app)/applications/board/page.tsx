import type { Metadata } from "next";
import Link from "next/link";
import { List, Plus } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { listApplications } from "@/lib/db/store";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/primitives";
import { ApplicationBoard } from "@/components/app/application-board";
import { moveApplicationStage } from "./actions";

export const metadata: Metadata = { title: "Pipeline" };

export default async function BoardPage() {
  const user = await requireUser();
  const applications = await listApplications(user.id);

  return (
    <div className="container py-6 sm:py-12 lg:py-16">
      <PageHeader
        eyebrow="Your search"
        title={<>Pipeline</>}
        description={<>Drag a card to move it, or use the arrows. Every move is recorded on
            the application&rsquo;s timeline.</>}
        action={
          <div className="flex gap-2">
            <Button asChild variant="outline">
              <Link href="/applications">
                <List />
                List view
              </Link>
            </Button>
            <Button asChild>
              <Link href="/analyze">
                <Plus />
                Analyze a job
              </Link>
            </Button>
          </div>
        }
      />

      {applications.length === 0 ? (
        <EmptyState
          title="Nothing in the pipeline yet."
          description="Analyze your first job — it lands here automatically, and you can move it along as things progress."
          action={
            <Button asChild>
              <Link href="/analyze">Analyze a job</Link>
            </Button>
          }
        />
      ) : (
        <ApplicationBoard
          applications={applications}
          moveAction={moveApplicationStage}
        />
      )}
    </div>
  );
}
