import type { Metadata } from "next";
import { Columns2, Plus } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { listApplications } from "@/lib/db/store";
import { HeaderAction, PageHeader } from "@/components/shell/page-header";
import { Kanban } from "@/components/applications/kanban";
import { logoFor } from "@/lib/company-logo";
import { moveApplicationStage } from "./board/actions";

export const metadata: Metadata = { title: "My Applications" };

/**
 * My Applications: every tracked job as a card on a board of stages.
 * See `Kanban` for how the eight stages fold into five columns.
 */
export default async function ApplicationsPage() {
  const user = await requireUser();
  const applications = await listApplications(user.id);

  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8">
      <PageHeader
        title="My Applications"
        line="Track your applications and stay organised."
        actions={
          <>
            <HeaderAction href="/compare" quiet>
              <Columns2 className="size-4" aria-hidden />
              Compare
            </HeaderAction>
            <HeaderAction href="/analyze">
              <Plus className="size-4" aria-hidden />
              Add application
            </HeaderAction>
          </>
        }
      />
      <Kanban
        applications={applications}
        logos={Object.fromEntries(applications.map((a) => [a.id, logoFor(a.company)]))}
        moveAction={moveApplicationStage}
      />
    </div>
  );
}
