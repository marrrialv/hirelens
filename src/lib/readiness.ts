import type { AnalysisResult, Application, SimulationSession } from "@/lib/types";
import { triage } from "@/lib/analysis/triage";

/**
 * How ready one application is — four steps, each a real state.
 *
 * The product had the four features and no thread through them: a person
 * could analyse a listing, never open the rewrite, never rehearse, and the
 * dashboard would still say "competitive". Readiness is that thread. Every
 * step is derived from data that already exists — nothing is asked of the
 * user and nothing is guessed:
 *
 *   scored     — an analysis exists for the application
 *   rewritten  — the analysis has no rewrite left worth more than a point
 *                (either it was never needed, or the CV was re-analysed
 *                after the edits and the gain is gone)
 *   rehearsed  — a simulator session exists for the analysis
 *   sent       — the tracker stage is applied or later
 *
 * A step can be *locked* by the plan: the rewrite is Plus, the simulator
 * is Pro. Showing a locked step as a step, with the plan on it, is the
 * honest upgrade prompt — it says exactly what is behind the door.
 *
 * A step can also be *moot*: once the application is sent, tailoring the
 * CV no longer strengthens it, so an untailored-but-sent application shows
 * the step as passed over rather than as work still owed. It is not
 * counted, and it is never "next".
 *
 * "Next" follows the stage, not the list order. At interview stage the
 * rehearsal is what matters, whatever else is undone.
 */
export type ReadinessStep = {
  key: "scored" | "rewritten" | "rehearsed" | "sent";
  label: string;
  done: boolean;
  /** Where to go to do it. */
  href: string;
  /** The plan that unlocks it, when the current one does not. */
  locked?: "plus" | "pro";
  /** Passed over — no longer changes anything, so not counted. */
  moot?: boolean;
  /** A short reason, shown on the expanded list. */
  note?: string;
};

export interface Readiness {
  steps: ReadinessStep[];
  done: number;
  total: number;
  /** The first step not done, or null when all four are. */
  next: ReadinessStep | null;
}

const SENT_STAGES = new Set(["applied", "assessment", "interview", "final", "offer"]);
const IN_THE_ROOM = new Set(["assessment", "interview", "final"]);

export function readinessFor(
  application: Application,
  analysis: AnalysisResult | null,
  sessions: SimulationSession[],
  plan: { cvRewrite: boolean; simulator: boolean },
): Readiness {
  const id = analysis?.id ?? application.analysisId;
  const rewriteLeft = analysis ? triage(analysis).rewrites.filter((fix) => fix.points >= 1).length : 0;
  const rehearsed = analysis ? sessions.some((session) => session.analysisId === analysis.id) : false;
  const sent = SENT_STAGES.has(application.stage);
  const tailored = Boolean(analysis) && rewriteLeft === 0;

  const steps: ReadinessStep[] = [
    { key: "scored", label: "Scored", done: Boolean(analysis), href: id ? `/analysis/${id}` : "/analyze" },
    {
      key: "rewritten",
      label: "CV tailored",
      done: tailored,
      href: id ? `/analysis/${id}/cv` : "/analyze",
      ...(plan.cvRewrite ? {} : { locked: "plus" as const }),
      ...(sent && !tailored ? { moot: true, note: "Sent before it was tailored" } : {}),
    },
    {
      key: "rehearsed",
      label: "Practised",
      done: rehearsed,
      href: id ? `/interview/${id}` : "/interview",
      ...(plan.simulator ? {} : { locked: "pro" as const }),
    },
    { key: "sent", label: "Sent", done: sent, href: `/applications/${application.id}` },
  ];
  const counted = steps.filter((step) => !step.moot);
  const done = counted.filter((step) => step.done).length;
  const open = counted.filter((step) => !step.done);
  const rehearse = open.find((step) => step.key === "rehearsed");
  const next = (IN_THE_ROOM.has(application.stage) && rehearse) || open[0] || null;
  return { steps, done, total: counted.length, next };
}
