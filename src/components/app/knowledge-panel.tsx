import { AlertCircle, Check, HelpCircle } from "lucide-react";
import { AppCard } from "@/components/ui/app-card";
import type { Knowledge } from "@/lib/knowledge";
import { cn } from "@/lib/utils";

/**
 * What we know, and — the useful half — what we do not.
 *
 * A score is only as good as what it was computed from, and until now
 * that was invisible: a person who thought a score was wrong had nowhere
 * to look. "Still missing" is deliberately given the same weight as what
 * we know, because every item in it is costing points on *every* job,
 * which is more valuable than anything a single analysis can say.
 */

const CONFIDENCE: Record<string, { label: string; chip: string }> = {
  high: { label: "Sure", chip: "bg-positive-soft text-positive" },
  medium: { label: "Fairly sure", chip: "bg-raised text-ink-muted" },
  low: { label: "Not sure", chip: "bg-caution-soft text-caution" },
};

export function KnowledgePanel({ knowledge }: { knowledge: Knowledge }) {
  const { known, unknown, shaky } = knowledge;

  return (
    <>
      <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-3">
        <Figure
          value={String(known.length)}
          label={known.length === 1 ? "thing we know" : "things we know"}
          note="All of it read from your CV"
        />
        <Figure
          value={String(shaky)}
          label={shaky === 1 ? "worth checking" : "worth checking"}
          note="We are not certain we read these right"
          tone={shaky ? "caution" : undefined}
        />
        <Figure
          value={String(unknown.length)}
          label="still missing"
          note="Each one costs you on every job"
          tone={unknown.length ? "negative" : undefined}
        />
      </div>

      <AppCard
        icon={Check}
        title="What we know about you"
        description="Everything we use to score you, and where each piece came from. If something here is wrong, every score is too."
        className="mt-5"
      >
        <ul className="grid gap-2">
          {known.map((fact) => {
            const c = CONFIDENCE[fact.confidence];
            return (
              <li key={fact.key} className="tile flex flex-wrap items-baseline gap-x-3 gap-y-1 px-4 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block text-body font-semibold text-ink-strong">{fact.value}</span>
                  <span className="block text-caption text-ink-subtle">
                    {fact.label} · {fact.source}
                  </span>
                </span>
                <span className={cn("shrink-0 rounded-pill px-2 py-0.5 text-meta font-medium", c.chip)}>
                  {c.label}
                </span>
              </li>
            );
          })}
        </ul>
      </AppCard>

      {unknown.length ? (
        <AppCard
          tint="peach"
          icon={HelpCircle}
          title="What we still don't know"
          description="This is the part worth your time. Each one costs you points on every job you apply for — not just one."
          className="mt-5"
        >
          <ul className="grid gap-2">
            {unknown.map((item) => (
              <li key={item.key} className="tile px-4 py-3.5">
                <p className="flex items-start gap-2 text-body font-semibold text-ink-strong">
                  <AlertCircle className="mt-0.5 size-4 shrink-0 text-caution" aria-hidden />
                  {item.label}
                </p>
                <p className="mt-1 pl-6 text-body leading-relaxed text-ink-muted">{item.cost}</p>
                {item.fix ? (
                  <p className="mt-1.5 pl-6 text-caption leading-relaxed text-ink">
                    <span className="font-medium">Fix it: </span>
                    {item.fix}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </AppCard>
      ) : null}
    </>
  );
}

function Figure({
  value,
  label,
  note,
  tone,
}: {
  value: string;
  label: string;
  note: string;
  tone?: "caution" | "negative";
}) {
  return (
    <div className="tile px-4 py-4">
      <p
        className={cn(
          "tabular display text-h1 leading-none",
          tone === "negative" ? "text-negative" : tone === "caution" ? "text-caution" : "text-ink-strong",
        )}
      >
        {value}
      </p>
      <p className="mt-1.5 text-body font-medium text-ink">{label}</p>
      <p className="mt-0.5 text-caption leading-snug text-ink-subtle">{note}</p>
    </div>
  );
}
