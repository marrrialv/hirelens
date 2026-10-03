"use client";

import * as React from "react";
import { ChevronDown, MessageCircleQuestion } from "lucide-react";
import {
  QUESTION_CATEGORY_LABEL,
  type InterviewQuestion,
  type QuestionCategory,
} from "@/lib/types";
import { Badge, FilterPill, Note } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

const RELEVANCE_TONE = {
  high: "accent",
  medium: "neutral",
  low: "outline",
} as const;

const RELEVANCE_LABEL = {
  high: "High relevance",
  medium: "Medium relevance",
  low: "Lower relevance",
} as const;

type Filter = QuestionCategory | "all" | "ask-them";

export function QuestionBrowser({
  questions,
  questionsToAsk,
}: {
  questions: InterviewQuestion[];
  questionsToAsk: string[];
}) {
  const [filter, setFilter] = React.useState<Filter>("all");

  const categories = React.useMemo(() => {
    const present = new Set(questions.map((question) => question.category));
    return (Object.keys(QUESTION_CATEGORY_LABEL) as QuestionCategory[]).filter(
      (category) => present.has(category),
    );
  }, [questions]);

  const visible =
    filter === "all" || filter === "ask-them"
      ? questions
      : questions.filter((question) => question.category === filter);

  return (
    <div className="space-y-5">
      {/*
        The last chip is a different *kind* of list — questions the candidate
        asks, not ones they answer — so it is not part of "All" and its count
        doesn't add into the others. Naming the first chip after its direction
        and setting the last one apart makes that legible without a footnote.
      */}
      <div className="flex flex-wrap items-center gap-1.5">
        <FilterPill
          active={filter === "all"}
          count={questions.length}
          onClick={() => setFilter("all")}
        >
          All questions
        </FilterPill>
        {categories.map((category) => (
          <FilterPill
            key={category}
            active={filter === category}
            count={questions.filter((question) => question.category === category).length}
            onClick={() => setFilter(category)}
          >
            {QUESTION_CATEGORY_LABEL[category]}
          </FilterPill>
        ))}
        <span aria-hidden className="mx-1 h-5 w-px bg-line-strong" />
        <FilterPill
          active={filter === "ask-them"}
          count={questionsToAsk.length}
          onClick={() => setFilter("ask-them")}
        >
          Questions <em className="not-italic font-semibold">you</em> ask
        </FilterPill>
      </div>

      {filter === "ask-them" ? (
        <div className="tile overflow-hidden">
          <div className="px-5 pb-1 pt-5">
            <p className="text-body font-semibold text-ink-strong">
              Questions to ask them
            </p>
            <p className="mt-0.5 text-body text-ink-muted">
              Taken from this specific job, not generic ones — asking them shows
              you read the listing properly.
            </p>
          </div>
          <ul className="divide-y divide-line">
            {questionsToAsk.map((question) => (
              <li key={question} className="flex gap-3 px-5 py-3.5">
                <MessageCircleQuestion className="mt-0.5 size-4 shrink-0 text-ink-subtle" />
                <p className="text-body leading-relaxed text-ink">
                  {question}
                </p>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <ul className="grid gap-2">
          {visible.map((question) => (
            <QuestionCard key={question.id} question={question} />
          ))}
        </ul>
      )}
    </div>
  );
}

function QuestionCard({ question }: { question: InterviewQuestion }) {
  const [open, setOpen] = React.useState(false);

  return (
    <li>
      <div className="tile overflow-hidden">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className="focus-ring flex w-full items-start gap-4 px-5 py-4 text-left transition-colors hover:bg-raised"
        >
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={RELEVANCE_TONE[question.relevance]}>
                {RELEVANCE_LABEL[question.relevance]}
              </Badge>
              <Badge tone="outline">
                {QUESTION_CATEGORY_LABEL[question.category]}
              </Badge>
            </div>
            <p className="mt-2.5 text-lead font-semibold text-ink">
              &ldquo;{question.question}&rdquo;
            </p>
          </div>
          <ChevronDown
            className={cn(
              "mt-1 size-4 shrink-0 text-ink-subtle transition-transform duration-200",
              open && "rotate-180",
            )}
          />
        </button>

        {open ? (
          <div className="animate-fade-in space-y-4 bg-raised px-5 py-4">
            <div>
              <p className="eyebrow mb-1.5">Why you&rsquo;re likely to be asked</p>
              <p className="max-w-3xl text-body leading-relaxed text-ink-muted">
                {question.why}
              </p>
            </div>

            {question.yourEvidence ? (
              <div>
                <p className="eyebrow mb-1.5">Your strongest evidence</p>
                <p className="max-w-3xl text-body leading-relaxed text-ink">
                  {question.yourEvidence}
                </p>
              </div>
            ) : null}

            {question.prepareWith ? (
              <div>
                <p className="eyebrow mb-1.5">Prepare with</p>
                <p className="max-w-3xl text-body leading-relaxed text-ink">
                  {question.prepareWith}
                </p>
              </div>
            ) : null}

            {question.watchOut ? (
              <Note tone="caution" title="Weakness to watch">
                <p className="max-w-3xl leading-relaxed text-ink">
                  {question.watchOut}
                </p>
              </Note>
            ) : null}

            {question.followUps.length ? (
              <div>
                <p className="eyebrow mb-1.5">Likely follow-ups</p>
                <ul className="space-y-1">
                  {question.followUps.map((followUp) => (
                    <li
                      key={followUp}
                      className="text-body leading-relaxed text-ink-muted"
                    >
                      &ldquo;{followUp}&rdquo;
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </li>
  );
}

