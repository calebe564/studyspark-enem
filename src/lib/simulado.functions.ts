import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ensurePremium } from "@/lib/premium-guard.server";
import { SIMULADO_QUESTIONS } from "@/lib/simulado-data.server";
import type { PublicSimQuestion, SimQuestion } from "@/lib/simulado";

/**
 * Returns the full question list WITHOUT the answer key. Premium-gated.
 */
export const getSimuladoQuestions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensurePremium(context.userId, { resource: "simulado:questions" });

    const questions: PublicSimQuestion[] = SIMULADO_QUESTIONS.map((q) => ({
      id: q.id,
      area: q.area,
      subject: q.subject,
      difficulty: q.difficulty,
      statement: q.statement,
      context: q.context,
      alternatives: q.alternatives,
    }));

    return { questions };
  });

const GradeInput = z.object({
  answers: z.record(
    z.string().min(1).max(8),
    z.enum(["A", "B", "C", "D", "E"]),
  ),
});

/**
 * Grades the student's answers and returns the answer key + explanations.
 * Premium-gated - answer keys never reach unauthenticated/free users.
 */
export const gradeSimulado = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => GradeInput.parse(input))
  .handler(async ({ data, context }) => {
    await ensurePremium(context.userId, {
      resource: "simulado:grade",
      metadata: { answerCount: Object.keys(data.answers).length },
    });

    const answers = data.answers;
    const graded = SIMULADO_QUESTIONS.map((q: SimQuestion) => ({
      id: q.id,
      area: q.area,
      subject: q.subject,
      difficulty: q.difficulty,
      correct: q.correct,
      explanation: q.explanation,
      userAnswer: answers[q.id] ?? null,
      isCorrect: answers[q.id] === q.correct,
    }));

    return { graded };
  });
