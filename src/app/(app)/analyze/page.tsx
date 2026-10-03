import type { Metadata } from "next";
import Link from "next/link";
import { requireUser, toPublicUser } from "@/lib/auth/session";
import {
  countAnalysesThisMonth,
  countWaitingLeads,
  findLead,
} from "@/lib/db/store";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/primitives";
import { PLAN_LIMITS, planFor } from "@/lib/pricing";
import { UpgradePanel } from "@/components/app/upgrade-panel";
import { AnalyzeForm, type LeadPrefill } from "./analyze-form";

export const metadata: Metadata = { title: "Analyze a job" };

export default async function AnalyzePage({
  searchParams,
}: {
  searchParams: Promise<{ welcome?: string; lead?: string }>;
}) {
  const user = await requireUser();
  const { welcome, lead: leadId } = await searchParams;
  const publicUser = toPublicUser(user);

  /*
   * A job opened from the inbox.
   *
   * Scoped to this user by `findLead`, so an id belonging to somebody else
   * simply resolves to nothing and the page renders as an ordinary empty form —
   * which is the right failure: no error to explain, no information disclosed.
   */
  const lead = leadId ? await findLead(leadId, user.id) : null;
  const prefill: LeadPrefill | undefined =
    lead && lead.status !== "analysed"
      ? {
          id: lead.id,
          text: lead.data.text,
          company: lead.company,
          role: lead.role,
          url: lead.url,
        }
      : undefined;

  /*
   * Captures waiting in the inbox.
   *
   * Surfaced here rather than as a sixth item in the top nav, which documents a
   * deliberate five-item limit. This is the better place anyway: the inbox is
   * the front of this flow, not a separate destination, and someone who has
   * come here to analyse something is exactly the person who should be told
   * there are three jobs already waiting.
   */
  const waiting = prefill ? 0 : await countWaitingLeads(user.id);

  const cap = PLAN_LIMITS[user.plan].analysesPerMonth;
  const used = cap === null ? 0 : await countAnalysesThisMonth(user.id);
  const limitReached = cap !== null && used >= cap;
  /*
   * The cap is per calendar month, so the date it lifts is knowable — and
   * "you have used your free analysis" without it leaves the reader unable
   * to tell whether waiting is an option. It always is; say when.
   */
  const resets = (() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth() + 1, 1).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
    });
  })();

  /*
   * A CV can be present and still be unreadable — see the matching guard in
   * `/api/analyze`. That guard is the one that protects the score; this one
   * protects the person's time. Without it the page shows a CV card reading
   * "0 years", accepts a full pasted listing, runs the loading stages, and only
   * then reports that the CV was empty all along. The failure is knowable
   * before any of that work, so it should be stated before any of that work.
   */
  const cvUnusable =
    Boolean(user.cv) && !user.cv!.parsed.roles.length && !user.cv!.parsed.skills.length;

  return (
    <div className="container max-w-3xl py-6 sm:py-12 lg:py-16">
      <PageHeader
        eyebrow="New analysis"
        title={<>Paste a listing. We&rsquo;ll do the rest.</>}
        description={<>{welcome
            ? "Your CV is saved. Now pick a job and see how well you match."
            : "Your CV against one specific listing — the score, the gaps, and what to change."}</>}
      />

      {waiting > 0 ? (
        <Link
          href="/inbox"
          className="group mb-6 flex items-center justify-between gap-4 rounded-xl border border-line bg-raised/70 px-4 py-3.5 transition-colors hover:border-line-strong"
        >
          <span className="min-w-0 text-body text-ink">
            <span className="text-ink-strong">
              {waiting} {waiting === 1 ? "job is" : "jobs are"} waiting
            </span>{" "}
            in your inbox, sent from your browser.
          </span>
          <span className="shrink-0 text-caption text-ink-muted transition-transform duration-300 group-hover:translate-x-0.5">
            Open inbox →
          </span>
        </Link>
      ) : null}

      {prefill ? (
        <div className="mb-6 rounded-xl border border-line bg-raised/70 px-4 py-3.5">
          <p className="text-body text-ink">
            <span className="text-ink-strong">
              {prefill.role?.trim() || "A job"}
            </span>
            {prefill.company?.trim() ? ` at ${prefill.company.trim()}` : ""}, from
            your inbox. The description is already in the box below.
          </p>
        </div>
      ) : null}

      {!publicUser.cv ? (
        <EmptyState
          title="You haven't added a CV yet."
          description="Every analysis compares your CV against a specific listing, so we need one before we can tell you anything useful."
          action={
            <Button asChild>
              <Link href="/profile">Add your CV</Link>
            </Button>
          }
        />
      ) : cvUnusable ? (
        <EmptyState
          title="We can't read anything from your saved CV."
          description="We found no jobs or skills in it, so any score would mean nothing. Uploading it again usually fixes this. If yours is a PDF, save it as a real text PDF — a scan or a photo does not read well."
          action={
            <Button asChild>
              <Link href="/profile">Re-upload your CV</Link>
            </Button>
          }
        />
      ) : limitReached ? (
        <UpgradePanel
          plan={user.plan}
          needs={user.plan === "free" ? "plus" : "pro"}
          title={
            cap === 1
              ? `Your free analysis is used until ${resets}`
              : `All ${cap} ${planFor(user.plan).name} analyses used until ${resets}`
          }
          description={
            user.plan === "free"
              ? `Everything you have already checked stays readable. Nothing expires. Plus gives you ten jobs a month and rewrites your CV for each one. Pro has no limit and adds interview practice. Or wait until ${resets}, when your free one comes back.`
              : `Everything you have already checked stays readable. Pro has no limit and adds interview practice with scored feedback. Or wait until ${resets}.`
          }
        />
      ) : (
        <AnalyzeForm cv={publicUser.cv} lead={prefill} />
      )}
    </div>
  );
}
