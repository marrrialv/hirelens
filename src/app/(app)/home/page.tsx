import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { countWaitingLeads, listAnalyses, listApplications, listLeads, listSimulations } from "@/lib/db/store";
import { cvLibraryOf } from "@/lib/cv-library";
import { journeyFor } from "@/lib/journey";
import { dashboardAction } from "@/lib/next-action";
import { triage } from "@/lib/analysis/triage";
import { logoFor } from "@/lib/company-logo";
import { jobHeading } from "@/lib/types";
import {
  Dashboard,
  type DashRecent,
  type DashStat,
} from "@/components/dashboard/dashboard";
import type { LensJob } from "@/components/dashboard/lens";

export const metadata: Metadata = { title: "Dashboard" };

const WEEK = 7 * 24 * 60 * 60 * 1000;
const WEEKS = 8;

/** How many of these existed at the end of each of the last eight weeks. */
function cumulative(dates: string[], now: number): number[] {
  const times = dates.map((d) => Date.parse(d)).filter((t) => !Number.isNaN(t));
  return Array.from({ length: WEEKS }, (_, i) => {
    const end = now - (WEEKS - 1 - i) * WEEK;
    return times.filter((t) => t <= end).length;
  });
}

function thisMonth(dates: string[], now: Date): number {
  return dates.filter((d) => {
    const t = new Date(d);
    return t.getFullYear() === now.getFullYear() && t.getMonth() === now.getMonth();
  }).length;
}

const plus = (n: number) =>
  n ? `+${n} this month` : "None new this month";

/**
 * The dashboard.
 *
 * Every figure is read from the account and is the same figure the rest
 * of the product shows: the score on the recent check is the score on its
 * breakdown, the count of applications is the count on the board.
 */
export default async function HomePage() {
  const user = await requireUser();
  const [analyses, applications, leads, simulations, waitingLeads] = await Promise.all([
    listAnalyses(user.id),
    listApplications(user.id),
    listLeads(user.id, ["new", "analysed", "dismissed"]),
    listSimulations(user.id),
    countWaitingLeads(user.id),
  ]);
  const now = new Date();
  const ms = now.getTime();

  const byDate = [...analyses].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const latest = byDate[byDate.length - 1];

  /* Sent applications: anything past "saved" and "preparing". */
  const sent = applications.filter((a) => a.stage !== "saved" && a.stage !== "preparing");
  const sentDates = sent.map((a) => a.appliedAt ?? a.updatedAt);

  const average = analyses.length
    ? Math.round(analyses.reduce((sum, a) => sum + a.score, 0) / analyses.length)
    : 0;
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const before = analyses.filter((a) => a.createdAt < monthStart);
  const during = analyses.filter((a) => a.createdAt >= monthStart);
  const avgOf = (list: typeof analyses) =>
    Math.round(list.reduce((sum, a) => sum + a.score, 0) / list.length);
  const avgShift = before.length && during.length ? avgOf(analyses) - avgOf(before) : null;

  const stats: DashStat[] = [
    {
      key: "checked",
      label: "Jobs checked",
      value: analyses.length,
      series: cumulative(analyses.map((a) => a.createdAt), ms),
      trend: plus(thisMonth(analyses.map((a) => a.createdAt), now)),
      up: thisMonth(analyses.map((a) => a.createdAt), now) > 0,
    },
    {
      key: "matches",
      label: "Job matches",
      value: leads.length,
      series: cumulative(leads.map((l) => l.capturedAt), ms),
      trend: plus(thisMonth(leads.map((l) => l.capturedAt), now)),
      up: thisMonth(leads.map((l) => l.capturedAt), now) > 0,
    },
    {
      key: "average",
      label: "Average match",
      value: average,
      suffix: "%",
      /* The last eight scores in the order they were checked. */
      series: byDate.slice(-WEEKS).map((a) => a.score),
      trend:
        avgShift === null
          ? analyses.length
            ? `Across ${analyses.length} ${analyses.length === 1 ? "job" : "jobs"}`
            : "No jobs checked yet"
          : avgShift > 0
            ? `+${avgShift}% this month`
            : avgShift < 0
              ? `${avgShift}% this month`
              : "Level this month",
      up: avgShift !== null ? avgShift > 0 : null,
    },
    {
      key: "applications",
      label: "Applications",
      value: sent.length,
      series: cumulative(sentDates, ms),
      trend: plus(thisMonth(sentDates, now)),
      up: thisMonth(sentDates, now) > 0,
    },
  ];

  let recent: DashRecent | null = null;
  if (latest) {
    const heading = jobHeading(latest.job.company, latest.job.title);
    const t = triage(latest);
    const workMode = latest.job.workMode
      ? { onsite: "On-site", hybrid: "Hybrid", remote: "Remote" }[latest.job.workMode]
      : null;
    const insights: DashRecent["insights"] = [
      ...t.strengths.slice(0, 2).map((s) => ({
        kind: "good" as const,
        text: `${s.name}: proven in a job you listed`,
      })),
    ];
    if (t.rewrites[0]) {
      insights.push({ kind: "warn", text: `Consider rewording how your CV shows ${t.rewrites[0].title}` });
    } else if (t.gaps[0]) {
      insights.push({ kind: "warn", text: `Not on your CV yet: ${t.gaps[0].title}` });
    }
    recent = {
      id: latest.id,
      company: heading.title,
      logo: logoFor(latest.job.company),
      title: latest.job.title,
      /* The location often carries the work mode already: "Austin, TX (Hybrid)". */
      meta: [
        latest.job.company,
        latest.job.location,
        workMode && !(latest.job.location ?? "").toLowerCase().includes(workMode.toLowerCase())
          ? workMode
          : null,
      ]
        .filter(Boolean)
        .join(" · "),
      score: latest.score,
      insights,
    };
  }

  const action = dashboardAction(user, analyses, applications);
  /* The lens: the latest checks, newest first, each at its own score. */
  const jobs: LensJob[] = [...byDate]
    .reverse()
    .slice(0, 8)
    .map((a) => ({
      id: a.id,
      company: jobHeading(a.job.company, a.job.title).title,
      logo: logoFor(a.job.company),
      title: a.job.title,
      score: a.score,
    }));
  const firstName = user.name?.trim().split(/\s+/)[0] || null;

  return (
    <Dashboard
      stats={stats}
      recent={recent}
      /* One sentence of the reason: the card is a pointer, the reasoning
         lives where it leads. */
      next={{
        title: action.label,
        line: action.because.split(/(?<=\.)\s/)[0],
        href: action.href,
        lift: action.lift,
      }}
      jobs={jobs}
      firstName={firstName}
      journey={journeyFor({
        analyses,
        applications,
        simulations,
        cvDocuments: cvLibraryOf(user).documents,
        waitingLeads,
      })}
      improveHref={latest ? `/analysis/${latest.id}/cv` : "/profile"}
    />
  );
}
