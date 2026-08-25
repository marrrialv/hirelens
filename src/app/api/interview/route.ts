import { NextResponse } from "next/server";
import { currentUser, newId } from "@/lib/auth/session";
import { findAnalysis, findSimulation, upsertSimulation } from "@/lib/db/store";
import { evaluateAnswer } from "@/lib/interview/evaluate";
import { coachAnswer } from "@/lib/ai/provider";
import type { AnswerEvaluation, SimulationSession } from "@/lib/types";
import { consume, retryMessage } from "@/lib/auth/rate-limit";

export const runtime = "nodejs";

export interface EvaluateResponse {
  sessionId: string;
  evaluation: AnswerEvaluation;
  attempt: number;
}

function fail(error: string, status = 400) {
  return NextResponse.json({ error }, { status });
}

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return fail("You need to be signed in.", 401);
  if (user.plan !== "pro") {
    return fail("The interview simulator is a Pro feature.", 402);
  }

  // Every answer scored reaches the model for its coaching line.
  const rate = consume("interviewAnswer", user.id);
  if (!rate.ok) {
    return fail(`Too many answers in a short time. ${retryMessage(rate.retryAfter)}`, 429);
  }

  const body = (await request.json().catch(() => null)) as {
    analysisId?: unknown;
    sessionId?: unknown;
    questionId?: unknown;
    answer?: unknown;
  } | null;

  if (
    typeof body?.analysisId !== "string" ||
    typeof body?.questionId !== "string" ||
    typeof body?.answer !== "string"
  ) {
    return fail("Malformed request.");
  }

  const analysis = await findAnalysis(body.analysisId, user.id);
  if (!analysis) return fail("Analysis not found.", 404);

  const question = analysis.interview.questions.find(
    (entry) => entry.id === body.questionId,
  );
  if (!question) return fail("Question not found.", 404);

  // The rubric is deterministic; the model only phrases the coaching line, so
  // a missing key or a failed call degrades the copy, never the scores.
  const evaluation = evaluateAnswer(question, body.answer);
  const modelNote =
    evaluation.overall > 0
      ? await coachAnswer(question.question, body.answer, evaluation.scores)
      : null;

  const scored: AnswerEvaluation = { ...evaluation, modelNote };

  const existing =
    typeof body.sessionId === "string"
      ? await findSimulation(body.sessionId, user.id)
      : null;

  const session: SimulationSession = existing ?? {
    id: newId("sim"),
    userId: user.id,
    analysisId: analysis.id,
    company: analysis.job.company,
    role: analysis.job.title,
    questionIds: analysis.interview.questions.map((entry) => entry.id),
    turns: [],
    startedAt: new Date().toISOString(),
    completedAt: null,
  };

  const priorAttempts = session.turns.filter(
    (turn) => turn.questionId === question.id,
  ).length;

  session.turns.push({
    questionId: question.id,
    question: question.question,
    answer: body.answer,
    evaluation: scored,
    attempt: priorAttempts + 1,
    at: new Date().toISOString(),
  });

  // A session is complete once every question has at least one answer.
  const answered = new Set(session.turns.map((turn) => turn.questionId));
  if (session.questionIds.every((questionId) => answered.has(questionId))) {
    session.completedAt = new Date().toISOString();
  }

  await upsertSimulation(session);

  const response: EvaluateResponse = {
    sessionId: session.id,
    evaluation: scored,
    attempt: priorAttempts + 1,
  };
  return NextResponse.json(response);
}
