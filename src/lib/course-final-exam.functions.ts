// Prova final por curso + avaliação por IA + certificado após aprovação.
//
// Fluxo do aluno: compra o curso -> estuda as aulas (vídeo ou PDF) ->
// conclui 100% das aulas -> faz a prova final (questões de múltipla
// escolha do banco do professor, via teacher_exams) -> a IA avalia
// (feedback por questão e por tema) -> se aprovado (nota >= nota de
// corte), o certificado em PDF é emitido. Sem aprovação, sem certificado.
//
// A nota é objetiva (gabarito de teacher_questions.correct_answer); a IA
// NÃO pode reprovar quem passou nem aprovar quem não passou — o veredicto
// dela é registrado e, se divergir da nota, vale a nota (ai_status =
// 'divergent'). Se a IA estiver indisponível, o feedback é gerado de
// forma determinística a partir do gabarito (ai_status = 'fallback') e a
// nota continua valendo: o aluno nunca fica travado por falha da IA.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isCourseComplete, newCertificateCode } from "./course-progress.functions";

/** Nota de corte padrão da prova final (quando o professor não define). */
export const DEFAULT_PASSING_SCORE = 70;

export type FinalExamChoice = { key: string; text: string };

export type FinalExamQuestion = {
  id: string;
  statement: string;
  topic: string | null;
  subject: string | null;
  difficulty: string;
  choices: FinalExamChoice[];
  points: number;
};

export type AiPerQuestionFeedback = {
  question_id: string;
  topic: string | null;
  correct: boolean;
  feedback: string;
};

export type AiPerTopicFeedback = {
  topic: string;
  correct: number;
  total: number;
  feedback: string;
};

export type AiFeedback = {
  summary: string;
  per_question: AiPerQuestionFeedback[];
  per_topic: AiPerTopicFeedback[];
  study_recommendations: string[];
  ai_verdict: boolean;
};

export type FinalExamAttempt = {
  id: string;
  scorePercent: number;
  passed: boolean;
  aiStatus: string;
  aiFeedback: AiFeedback | null;
  createdAt: string;
};

/** O aluno só pode fazer a prova final com 100% das aulas concluídas. */
export function canTakeFinalExam(totalLessons: number, completedCount: number): boolean {
  return isCourseComplete(totalLessons, completedCount);
}

/** Aula em PDF (novo modelo) vs. aula em vídeo (modelo antigo). */
export function isPdfLesson(lesson: { content_type?: string | null }): boolean {
  return lesson.content_type === "pdf";
}

/** Próxima aula na ordem do player (navegação "Próxima aula"). */
export function getNextLessonId(
  lessons: { id: string }[],
  currentId: string | null,
): string | null {
  if (!currentId) return lessons[0]?.id ?? null;
  const idx = lessons.findIndex((l) => l.id === currentId);
  if (idx < 0) return lessons[0]?.id ?? null;
  return lessons[idx + 1]?.id ?? null;
}

type GradeableQuestion = {
  id: string;
  points: number;
  correct_answer: string | null;
  topic?: string | null;
  explanation?: string | null;
};

export type ExamScore = {
  totalPoints: number;
  earnedPoints: number;
  scorePercent: number;
  correctCount: number;
  totalCount: number;
  perQuestion: { questionId: string; correct: boolean; earned: number; points: number }[];
};

/** Correção objetiva da prova final a partir do gabarito. */
export function computeExamScore(
  questions: GradeableQuestion[],
  answers: Record<string, string>,
): ExamScore {
  let totalPoints = 0;
  let earnedPoints = 0;
  let correctCount = 0;
  const perQuestion = questions.map((q) => {
    const points = Number(q.points) || 0;
    const correct = answers[q.id] === q.correct_answer;
    totalPoints += points;
    if (correct) {
      earnedPoints += points;
      correctCount += 1;
    }
    return { questionId: q.id, correct, earned: correct ? points : 0, points };
  });
  return {
    totalPoints,
    earnedPoints,
    scorePercent: totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 10000) / 100 : 0,
    correctCount,
    totalCount: questions.length,
    perQuestion,
  };
}

export function isPassing(scorePercent: number, passingScore: number): boolean {
  return scorePercent >= passingScore;
}

/** Valida as respostas antes de corrigir; devolve a mensagem de erro ou null. */
export function validateAnswers(
  questions: { id: string; choices: FinalExamChoice[] }[],
  answers: Record<string, string>,
): string | null {
  for (const q of questions) {
    const a = answers[q.id];
    if (typeof a !== "string" || !a.trim()) return "Responda todas as questões antes de enviar.";
    if (!q.choices.some((c) => c.key === a)) return "Resposta inválida em uma das questões.";
  }
  return null;
}

/**
 * Feedback determinístico (sem IA): usa o gabarito e a explicação do
 * professor. É o fallback quando o gateway de IA falha — o aluno recebe
 * feedback útil e a nota continua valendo.
 */
export function buildFallbackFeedback(
  questions: GradeableQuestion[],
  answers: Record<string, string>,
  score: ExamScore,
  passingScore: number,
): AiFeedback {
  const perQuestion: AiPerQuestionFeedback[] = questions.map((q) => {
    const correct = answers[q.id] === q.correct_answer;
    return {
      question_id: q.id,
      topic: q.topic ?? null,
      correct,
      feedback: correct
        ? "Resposta correta. Continue revisando o tema para fixar o conteúdo."
        : q.explanation
          ? `Resposta incorreta. ${q.explanation}`
          : "Resposta incorreta. Revise este tema no material do curso antes de tentar novamente.",
    };
  });
  const byTopic = new Map<string, { correct: number; total: number }>();
  for (const q of questions) {
    const topic = q.topic?.trim() || "Geral";
    const entry = byTopic.get(topic) ?? { correct: 0, total: 0 };
    entry.total += 1;
    if (answers[q.id] === q.correct_answer) entry.correct += 1;
    byTopic.set(topic, entry);
  }
  const perTopic: AiPerTopicFeedback[] = [...byTopic.entries()].map(([topic, v]) => ({
    topic,
    correct: v.correct,
    total: v.total,
    feedback:
      v.correct === v.total
        ? `Domínio total de ${topic} (${v.correct}/${v.total}).`
        : v.correct === 0
          ? `Atenção a ${topic}: nenhuma questão certa (${v.correct}/${v.total}). Reestude o material deste tema.`
          : `${topic}: ${v.correct} de ${v.total} certas. Revise os pontos que errou.`,
  }));
  const weak = perTopic.filter((t) => t.correct < t.total).map((t) => t.topic);
  return {
    summary:
      score.scorePercent >= passingScore
        ? `Aprovado com ${score.scorePercent}% (${score.correctCount} de ${score.totalCount} questões certas). Parabéns — seu certificado foi emitido!`
        : `Você fez ${score.scorePercent}% (${score.correctCount} de ${score.totalCount} questões certas) e a nota de corte é ${passingScore}%. Revise os temas abaixo e tente novamente.`,
    per_question: perQuestion,
    per_topic: perTopic,
    study_recommendations:
      weak.length > 0
        ? weak.map((t) => `Reestude ${t} no material do curso e refaça as questões do tema.`)
        : ["Mantenha a revisão espaçada dos temas do curso para fixar o conteúdo."],
    ai_verdict: score.scorePercent >= passingScore,
  };
}

async function getAdmin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

type CourseAccess = { course: { id: string; title: string; slug: string; teacher_id: string } };
async function loadCourseWithAccess(
  supabaseAdmin: Awaited<ReturnType<typeof getAdmin>>,
  courseId: string,
  userId: string,
): Promise<CourseAccess | { error: string }> {
  const { data: course } = await supabaseAdmin
    .from("courses")
    .select("id, title, slug, teacher_id")
    .eq("id", courseId)
    .maybeSingle();
  if (!course) return { error: "Curso não encontrado." };
  if (course.teacher_id === userId) return { course };
  const { data: sale } = await supabaseAdmin
    .from("teacher_sales")
    .select("id")
    .eq("course_id", course.id)
    .eq("student_id", userId)
    .eq("status", "paid")
    .limit(1)
    .maybeSingle();
  if (!sale) return { error: "Você ainda não comprou este curso." };
  return { course };
}

async function loadFinalExam(
  supabaseAdmin: Awaited<ReturnType<typeof getAdmin>>,
  courseId: string,
) {
  const { data: exam } = await supabaseAdmin
    .from("teacher_exams")
    .select("id, title, description, duration_minutes, passing_score, status")
    .eq("course_id", courseId)
    .eq("is_final_exam", true)
    .maybeSingle();
  if (!exam || exam.status !== "published") return null;
  return exam;
}

type ExamQuestionRow = {
  id: string;
  statement: string;
  topic: string | null;
  subject: string | null;
  difficulty: string;
  type: string;
  choices: FinalExamChoice[];
  correct_answer: string | null;
  explanation: string | null;
  status: string;
  linkPoints: number;
};

async function loadFinalExamQuestions(
  supabaseAdmin: Awaited<ReturnType<typeof getAdmin>>,
  examId: string,
): Promise<ExamQuestionRow[]> {
  const { data: links } = await supabaseAdmin
    .from("teacher_exam_questions")
    .select(
      "order_index, points, teacher_questions(id, statement, topic, subject, difficulty, type, choices, correct_answer, explanation, status)",
    )
    .eq("exam_id", examId)
    .order("order_index", { ascending: true });
  return (links ?? [])
    .map((l) => {
      const q = l.teacher_questions as unknown as Omit<ExamQuestionRow, "linkPoints"> | null;
      if (!q) return null;
      return { ...q, linkPoints: Number(l.points ?? 1) };
    })
    .filter((q): q is ExamQuestionRow => !!q && q.status === "published");
}

async function loadLessonCounts(
  supabaseAdmin: Awaited<ReturnType<typeof getAdmin>>,
  courseId: string,
  userId: string,
) {
  const [{ data: lessons }, { data: progress }] = await Promise.all([
    supabaseAdmin
      .from("course_lessons")
      .select("id")
      .eq("course_id", courseId)
      .eq("is_published", true),
    supabaseAdmin
      .from("course_lesson_progress")
      .select("lesson_id")
      .eq("course_id", courseId)
      .eq("user_id", userId)
      .eq("completed", true),
  ]);
  const lessonIds = new Set((lessons ?? []).map((l) => l.id as string));
  const completed = (progress ?? []).filter((p) => lessonIds.has(p.lesson_id as string)).length;
  return { totalLessons: lessonIds.size, completedCount: completed };
}

async function loadAttempts(
  supabaseAdmin: Awaited<ReturnType<typeof getAdmin>>,
  courseId: string,
  userId: string,
): Promise<FinalExamAttempt[]> {
  const { data } = await supabaseAdmin
    .from("course_final_attempts")
    .select("id, score_percent, passed, ai_status, ai_feedback, created_at")
    .eq("course_id", courseId)
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  return (data ?? []).map((a) => ({
    id: a.id as string,
    scorePercent: Number(a.score_percent ?? 0),
    passed: Boolean(a.passed),
    aiStatus: a.ai_status as string,
    aiFeedback: (a.ai_feedback as AiFeedback | null) ?? null,
    createdAt: a.created_at as string,
  }));
}

/** Chama a Zuri (gateway Lovable, mesmo modelo do study-ai) para avaliar a prova. */
async function evaluateWithAi(input: {
  courseTitle: string;
  studentName: string;
  scorePercent: number;
  passingScore: number;
  questions: {
    id: string;
    statement: string;
    topic: string | null;
    choices: FinalExamChoice[];
    studentAnswer: string;
    correctAnswer: string;
    explanation: string | null;
  }[];
}): Promise<AiFeedback | null> {
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) return null;
  const detail = input.questions
    .map((q, i) => {
      const studentChoice =
        q.choices.find((c) => c.key === q.studentAnswer)?.text ?? q.studentAnswer;
      const correctChoice =
        q.choices.find((c) => c.key === q.correctAnswer)?.text ?? q.correctAnswer;
      return [
        `Questão ${i + 1} (tema: ${q.topic ?? "Geral"}): ${q.statement}`,
        `Alternativas: ${q.choices.map((c) => `${c.key}) ${c.text}`).join(" | ")}`,
        `Resposta do aluno: ${q.studentAnswer}) ${studentChoice}`,
        `Gabarito: ${q.correctAnswer}) ${correctChoice}`,
        q.explanation ? `Explicação do professor: ${q.explanation}` : "",
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n\n");
  const system = [
    "Você é a Zuri, mentora oficial de aprovação do ENEM da plataforma PROVAZ.",
    "Avalie a prova final de um aluno e responda SOMENTE com JSON válido, sem markdown, neste formato exato:",
    '{"summary": "texto curto em pt-BR", "per_question": [{"question_id": "id", "topic": "tema ou null", "correct": true, "feedback": "explique em 1-2 frases por que a resposta está certa ou errada e o que revisar"}], "per_topic": [{"topic": "tema", "correct": 0, "total": 0, "feedback": "diagnóstico do tema em 1-2 frases"}], "study_recommendations": ["próximo passo concreto"], "ai_verdict": true}',
    `Regra da nota de corte: aprovado se a nota for >= ${input.passingScore}%. A nota do aluno foi ${input.scorePercent}%. O campo ai_verdict DEVE ser ${input.scorePercent >= input.passingScore ? "true" : "false"} (não invente outro veredicto).`,
    "Tom: direto, acolhedor, em pt-BR. Nunca invente dados além dos fornecidos.",
  ].join("\n");
  try {
    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: system },
          {
            role: "user",
            content: `Curso: ${input.courseTitle}\nAluno: ${input.studentName}\nNota: ${input.scorePercent}% (corte: ${input.passingScore}%)\n\n${detail}`,
          },
        ],
        response_format: { type: "json_object" },
      }),
      signal: AbortSignal.timeout(25000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = json.choices?.[0]?.message?.content;
    if (!content) return null;
    const parsed = JSON.parse(content) as Partial<AiFeedback>;
    if (
      typeof parsed.summary !== "string" ||
      !Array.isArray(parsed.per_question) ||
      !Array.isArray(parsed.per_topic) ||
      !Array.isArray(parsed.study_recommendations)
    ) {
      return null;
    }
    return {
      summary: parsed.summary,
      per_question: parsed.per_question as AiPerQuestionFeedback[],
      per_topic: parsed.per_topic as AiPerTopicFeedback[],
      study_recommendations: parsed.study_recommendations as string[],
      ai_verdict: Boolean(parsed.ai_verdict),
    };
  } catch {
    return null;
  }
}

export type FinalExamPayload = {
  exam: {
    id: string;
    title: string;
    description: string | null;
    durationMinutes: number;
    passingScore: number;
    questionCount: number;
  } | null;
  /** Questões SEM gabarito — só quando o aluno pode fazer a prova. */
  questions: FinalExamQuestion[];
  canTake: boolean;
  totalLessons: number;
  completedCount: number;
  alreadyPassed: boolean;
  attempts: FinalExamAttempt[];
};

/** Prova final do curso + questões (sem gabarito) + tentativas do aluno. */
export const getFinalExam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ courseId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<FinalExamPayload | { error: string }> => {
    const supabaseAdmin = await getAdmin();
    const access = await loadCourseWithAccess(supabaseAdmin, data.courseId, context.userId);
    if ("error" in access) return { error: access.error };
    const exam = await loadFinalExam(supabaseAdmin, data.courseId);
    const counts = await loadLessonCounts(supabaseAdmin, data.courseId, context.userId);
    const attempts = await loadAttempts(supabaseAdmin, data.courseId, context.userId);
    const alreadyPassed = attempts.some((a) => a.passed);
    const base = {
      exam: null as FinalExamPayload["exam"],
      questions: [] as FinalExamQuestion[],
      canTake: false,
      totalLessons: counts.totalLessons,
      completedCount: counts.completedCount,
      alreadyPassed,
      attempts,
    };
    if (!exam) return base;
    const passingScore =
      typeof exam.passing_score === "number" ? exam.passing_score : DEFAULT_PASSING_SCORE;
    const rows = await loadFinalExamQuestions(supabaseAdmin, exam.id as string);
    const canTake = canTakeFinalExam(counts.totalLessons, counts.completedCount) && !alreadyPassed;
    return {
      ...base,
      exam: {
        id: exam.id as string,
        title: exam.title as string,
        description: (exam.description as string | null) ?? null,
        durationMinutes: (exam.duration_minutes as number) ?? 60,
        passingScore,
        questionCount: rows.length,
      },
      // Sem gabarito e sem explicação: o aluno só vê o enunciado e as alternativas.
      questions: canTake
        ? rows.map((q) => ({
            id: q.id as string,
            statement: q.statement as string,
            topic: (q.topic as string | null) ?? null,
            subject: (q.subject as string | null) ?? null,
            difficulty: (q.difficulty as string) ?? "media",
            choices: (q.choices as FinalExamChoice[]) ?? [],
            points: Number(q.linkPoints ?? 1),
          }))
        : [],
      canTake,
    };
  });

export const submitFinalExam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        courseId: z.string().uuid(),
        answers: z.record(z.string(), z.string().trim().min(1).max(10)),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const supabaseAdmin = await getAdmin();
    const access = await loadCourseWithAccess(supabaseAdmin, data.courseId, context.userId);
    if ("error" in access) return { error: access.error };
    const exam = await loadFinalExam(supabaseAdmin, data.courseId);
    if (!exam) return { error: "Este curso ainda não tem prova final." };
    const passingScore =
      typeof exam.passing_score === "number" ? exam.passing_score : DEFAULT_PASSING_SCORE;

    const counts = await loadLessonCounts(supabaseAdmin, data.courseId, context.userId);
    if (!canTakeFinalExam(counts.totalLessons, counts.completedCount)) {
      return { error: "Conclua todas as aulas do curso antes de fazer a prova final." };
    }
    const previous = await loadAttempts(supabaseAdmin, data.courseId, context.userId);
    if (previous.some((a) => a.passed)) {
      // Já aprovado: garante que o certificado exista (recuperação para
      // tentativas cuja emissão falhou ou certificados da regra antiga) e
      // informa — a tela da prova já mostra o estado de aprovado.
      const passedAttempt = previous.find((a) => a.passed)!;
      await supabaseAdmin.from("course_certificates").upsert(
        {
          user_id: context.userId,
          course_id: data.courseId,
          certificate_code: newCertificateCode(),
          final_attempt_id: passedAttempt.id,
          score_percent: passedAttempt.scorePercent,
        },
        { onConflict: "user_id,course_id", ignoreDuplicates: true },
      );
      return { error: "Você já foi aprovado nesta prova final." };
    }

    const rows = await loadFinalExamQuestions(supabaseAdmin, exam.id as string);
    if (rows.length === 0) {
      return { error: "A prova final ainda não tem questões publicadas." };
    }
    // Só múltipla escolha com gabarito pode ser corrigida objetivamente.
    const ungradeable = rows.filter((q) => q.type !== "multiple_choice" || !q.correct_answer);
    if (ungradeable.length > 0) {
      return {
        error:
          "A prova final precisa ser revisada pelo professor: há questões sem gabarito ou que não são de múltipla escolha.",
      };
    }
    const publicQuestions: FinalExamQuestion[] = rows.map((q) => ({
      id: q.id as string,
      statement: q.statement as string,
      topic: (q.topic as string | null) ?? null,
      subject: (q.subject as string | null) ?? null,
      difficulty: (q.difficulty as string) ?? "media",
      choices: (q.choices as FinalExamChoice[]) ?? [],
      points: Number(q.linkPoints ?? 1),
    }));
    const validationError = validateAnswers(publicQuestions, data.answers);
    if (validationError) return { error: validationError };

    const gradeable: GradeableQuestion[] = rows.map((q) => ({
      id: q.id as string,
      points: Number(q.linkPoints ?? 1),
      correct_answer: q.correct_answer as string,
      topic: (q.topic as string | null) ?? null,
      explanation: (q.explanation as string | null) ?? null,
    }));
    const score = computeExamScore(gradeable, data.answers);
    const passed = isPassing(score.scorePercent, passingScore);

    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("display_name")
      .eq("id", context.userId)
      .maybeSingle();
    const studentName =
      (profile?.display_name as string | undefined) ||
      (typeof context.claims.email === "string" ? context.claims.email.split("@")[0] : "Aluno(a)");

    const aiFeedback = await evaluateWithAi({
      courseTitle: access.course.title,
      studentName,
      scorePercent: score.scorePercent,
      passingScore,
      questions: rows.map((q) => ({
        id: q.id as string,
        statement: q.statement as string,
        topic: (q.topic as string | null) ?? null,
        choices: (q.choices as FinalExamChoice[]) ?? [],
        studentAnswer: data.answers[q.id as string] ?? "",
        correctAnswer: q.correct_answer as string,
        explanation: (q.explanation as string | null) ?? null,
      })),
    });
    let feedback: AiFeedback;
    let aiStatus: "ok" | "fallback" | "divergent";
    if (!aiFeedback) {
      feedback = buildFallbackFeedback(gradeable, data.answers, score, passingScore);
      aiStatus = "fallback";
    } else if (aiFeedback.ai_verdict !== passed) {
      // A IA divergiu da nota objetiva: vale a nota; registra a divergência.
      feedback = aiFeedback;
      aiStatus = "divergent";
    } else {
      feedback = aiFeedback;
      aiStatus = "ok";
    }

    const { data: attempt, error: attemptError } = await supabaseAdmin
      .from("course_final_attempts")
      .insert({
        user_id: context.userId,
        course_id: data.courseId,
        exam_id: exam.id,
        answers: data.answers,
        total_points: score.totalPoints,
        earned_points: score.earnedPoints,
        score_percent: score.scorePercent,
        passing_score: passingScore,
        passed,
        ai_feedback: feedback,
        ai_status: aiStatus,
      })
      .select("id, created_at")
      .single();
    if (attemptError || !attempt) {
      throw new Error(
        `Falha ao registrar a tentativa: ${attemptError?.message ?? "erro desconhecido"}`,
      );
    }

    // Aprovado -> emite o certificado (idempotente por user_id+course_id).
    // Reprovado -> nenhum certificado é emitido.
    // O select é separado do upsert: com ignoreDuplicates, um conflito não
    // devolve linha (o .single() direto falharia para quem já tem
    // certificado da regra antiga).
    let certificate: { code: string } | null = null;
    if (passed) {
      await supabaseAdmin.from("course_certificates").upsert(
        {
          user_id: context.userId,
          course_id: data.courseId,
          certificate_code: newCertificateCode(),
          final_attempt_id: attempt.id,
          score_percent: score.scorePercent,
        },
        { onConflict: "user_id,course_id", ignoreDuplicates: true },
      );
      const { data: cert } = await supabaseAdmin
        .from("course_certificates")
        .select("certificate_code")
        .eq("user_id", context.userId)
        .eq("course_id", data.courseId)
        .maybeSingle();
      if (cert) certificate = { code: cert.certificate_code as string };
    }

    return {
      attempt: {
        id: attempt.id as string,
        scorePercent: score.scorePercent,
        passed,
        aiStatus,
        aiFeedback: feedback,
        createdAt: attempt.created_at as string,
        correctCount: score.correctCount,
        totalCount: score.totalCount,
      },
      certificate,
    };
  });

/** Tentativas anteriores do aluno na prova final (para a tela de resultado). */
export const getFinalExamAttempts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ courseId: z.string().uuid() }).parse(d))
  .handler(
    async ({ data, context }): Promise<{ attempts: FinalExamAttempt[] } | { error: string }> => {
      const supabaseAdmin = await getAdmin();
      const access = await loadCourseWithAccess(supabaseAdmin, data.courseId, context.userId);
      if ("error" in access) return { error: access.error };
      return { attempts: await loadAttempts(supabaseAdmin, data.courseId, context.userId) };
    },
  );
