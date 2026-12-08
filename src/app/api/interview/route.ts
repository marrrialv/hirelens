import { NextResponse } from "next/server";
import { currentUser, newId } from "@/lib/auth/session";
import { findAnalysis, findSimulation, upsertSimulation } from "@/lib/db/store";
import { evaluateAnswer } from "@/lib/interview/evaluate";
import { buildDebrief, type SessionDebrief } from "@/lib/interview/debrief";
import { coachAnswer } from "@/lib/ai/provider";
import type { AnswerEvaluation, SimulationSession } from "@/lib/types";
import { PLAN_LIMITS } from "@/lib/pricing";
import { consume, retryMessage } from "@/lib/auth/rate-limit";

export const runtime = "nodejs";

export interface EvaluateResponse {
  sessionId: string;
  evaluation: AnswerEvaluation;
  attempt: number;
  /**
   * Present only on the turn that completes the session.
   *
   * Built server-side from the stored turns rather than from whatever the
   * client happens to have accumulated, so a debrief is the same whether the
   * candidate answered in one sitting or came back to finish.
   */
  debrief?: SessionDebrief | null;
}

function fail(error: string, status = 400) {
  return NextResponse.json({ error }, { status });
}

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return fail("You need to be signed in.", 401);
  if (!PLAN_LIMITS[user.plan].simulator) {
    return fail("The interview simulator is a Pro feature.", 402);
  }

  // Every answer scored reaches the model for its coaching line.
  const rate = await consume("interviewAnswer", user.id);
  if (!rate.ok) {
    return fail(`Too many answers in a short time. ${retryMessage(rate.retryAfter)}`, 429);
  }

  const body = (await request.json().catch(() => null)) as {
    analysisId?: unknown;
    sessionId?: unknown;
    questionId?: unknown;
    answer?: unknown;
    followUp?: unknown;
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

  /*
   * A follow-up is scored as the question it actually is.
   *
   * The candidate is answering "What would you do differently if you rebuilt it
   * today?", not the original question, so relevance has to be measured against
   * the follow-up's wording or a perfectly good answer reads as off-topic. The
   * rest of the context — category, the CV evidence this thread was built from —
   * carries over, because it is the same thread.
   *
   * The text must be one the server authored. Taking it from the request body
   * unchecked would let a client score itself against a question of its own
   * invention, and that text is stored on the session and shown back later.
   */
  const followUp =
    typeof body.followUp === "string" && question.followUps.includes(body.followUp)
      ? body.followUp
      : null;

  const asked = followUp ? { ...question, question: followUp } : question;

  // The rubric is deterministic; the model only phrases the coaching line, so
  // a missing key or a failed call degrades the copy, never the scores.
  const evaluation = evaluateAnswer(asked, body.answer);
  const modelNote =
    evaluation.overall > 0
      ? await coachAnswer(asked.question, body.answer, evaluation.scores)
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

  // Follow-ups are excluded: answering the probe is not a second attempt at
  // the original question, and counting it as one would tell the candidate
  // they had retried something they answered once.
  const priorAttempts = session.turns.filter(
    (turn) => turn.questionId === question.id && !turn.isFollowUp,
  ).length;

  session.turns.push({
    questionId: question.id,
    question: asked.question,
    answer: body.answer,
    evaluation: scored,
    attempt: priorAttempts + 1,
    at: new Date().toISOString(),
    ...(followUp ? { isFollowUp: true } : {}),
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
    ...(session.completedAt ? { debrief: buildDebrief(session) } : {}),
  };
  return NextResponse.json(response);
}
