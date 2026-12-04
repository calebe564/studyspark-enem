/**
 * Parte A Provas Pro (2026-12-04): prova final + avaliação por IA +
 * certificado só após aprovação, aula em PDF e correções da área do
 * professor (preço do curso, re-candidatura após reprovação).
 *
 * Cobertura dos helpers puros (a correção e as regras de acesso vivem
 * neles; as server functions só orquestram banco + gateway de IA).
 */
import { describe, it, expect } from "vitest";
import {
  DEFAULT_PASSING_SCORE,
  buildFallbackFeedback,
  canTakeFinalExam,
  computeExamScore,
  getNextLessonId,
  isPassing,
  isPdfLesson,
  validateAnswers,
} from "@/lib/course-final-exam.functions";
import { resolveCoursePrice } from "@/lib/teacher-courses.functions";
import { canEditApplication } from "@/lib/teacher-applications.functions";

const QUESTIONS = [
  {
    id: "q1",
    points: 2,
    correct_answer: "B",
    topic: "Funções",
    explanation: "Função afim tem gráfico linear.",
  },
  { id: "q2", points: 1, correct_answer: "A", topic: "Funções", explanation: null },
  {
    id: "q3",
    points: 1,
    correct_answer: "C",
    topic: "Probabilidade",
    explanation: "Use a regra do produto.",
  },
];

describe("computeExamScore", () => {
  it("nota 100% quando tudo certo, com peso por pontos", () => {
    const s = computeExamScore(QUESTIONS, { q1: "B", q2: "A", q3: "C" });
    expect(s.totalPoints).toBe(4);
    expect(s.earnedPoints).toBe(4);
    expect(s.scorePercent).toBe(100);
    expect(s.correctCount).toBe(3);
  });
  it("pondera pelos pontos da questão (errar a de 2 pontos pesa mais)", () => {
    const s = computeExamScore(QUESTIONS, { q1: "A", q2: "A", q3: "C" });
    expect(s.earnedPoints).toBe(2);
    expect(s.scorePercent).toBe(50);
    expect(s.perQuestion.find((p) => p.questionId === "q1")?.correct).toBe(false);
  });
  it("nota 0% quando tudo errado", () => {
    const s = computeExamScore(QUESTIONS, { q1: "A", q2: "B", q3: "A" });
    expect(s.scorePercent).toBe(0);
    expect(s.correctCount).toBe(0);
  });
  it("sem questões, nota 0 sem quebrar", () => {
    const s = computeExamScore([], {});
    expect(s.scorePercent).toBe(0);
    expect(s.totalCount).toBe(0);
  });
});

describe("isPassing / DEFAULT_PASSING_SCORE", () => {
  it("corte padrão é 70%", () => {
    expect(DEFAULT_PASSING_SCORE).toBe(70);
  });
  it("70% exato aprova; 69,99% reprova", () => {
    expect(isPassing(70, 70)).toBe(true);
    expect(isPassing(69.99, 70)).toBe(false);
    expect(isPassing(100, 70)).toBe(true);
  });
  it("respeita nota de corte definida pelo professor", () => {
    expect(isPassing(60, 60)).toBe(true);
    expect(isPassing(59, 60)).toBe(false);
  });
});

describe("canTakeFinalExam", () => {
  it("só libera com 100% das aulas concluídas", () => {
    expect(canTakeFinalExam(10, 10)).toBe(true);
    expect(canTakeFinalExam(10, 9)).toBe(false);
    expect(canTakeFinalExam(0, 0)).toBe(false);
  });
});

describe("validateAnswers", () => {
  const publicQs = QUESTIONS.map((q) => ({
    id: q.id,
    choices: [
      { key: "A", text: "a" },
      { key: "B", text: "b" },
      { key: "C", text: "c" },
    ],
  }));
  it("aceita respostas completas e válidas", () => {
    expect(validateAnswers(publicQs, { q1: "B", q2: "A", q3: "C" })).toBeNull();
  });
  it("rejeita questão sem resposta", () => {
    expect(validateAnswers(publicQs, { q1: "B", q2: "A" })).toMatch(/todas as questões/);
  });
  it("rejeita alternativa que não existe na questão", () => {
    expect(validateAnswers(publicQs, { q1: "Z", q2: "A", q3: "C" })).toMatch(/inválida/);
  });
});

describe("buildFallbackFeedback (IA indisponível)", () => {
  it("aprovado: resumo celebra e recomenda revisão leve", () => {
    const score = computeExamScore(QUESTIONS, { q1: "B", q2: "A", q3: "C" });
    const fb = buildFallbackFeedback(QUESTIONS, { q1: "B", q2: "A", q3: "C" }, score, 70);
    expect(fb.ai_verdict).toBe(true);
    expect(fb.summary).toMatch(/Aprovado/);
    expect(fb.per_question).toHaveLength(3);
    expect(fb.per_question.every((p) => p.correct)).toBe(true);
    expect(fb.per_topic.find((t) => t.topic === "Funções")?.correct).toBe(2);
  });
  it("reprovado: aponta o tema fraco e usa a explicação do professor", () => {
    const answers = { q1: "A", q2: "A", q3: "A" };
    const score = computeExamScore(QUESTIONS, answers);
    const fb = buildFallbackFeedback(QUESTIONS, answers, score, 70);
    expect(fb.ai_verdict).toBe(false);
    expect(fb.summary).toMatch(/nota de corte/);
    expect(fb.per_question[0].feedback).toMatch(/gráfico linear/);
    expect(fb.per_topic.find((t) => t.topic === "Probabilidade")?.feedback).toMatch(
      /nenhuma questão certa/,
    );
    expect(fb.study_recommendations.some((r) => r.includes("Probabilidade"))).toBe(true);
  });
});

describe("isPdfLesson / getNextLessonId", () => {
  it("distingue aula em PDF de aula em vídeo", () => {
    expect(isPdfLesson({ content_type: "pdf" })).toBe(true);
    expect(isPdfLesson({ content_type: "video" })).toBe(false);
    expect(isPdfLesson({})).toBe(false);
    expect(isPdfLesson({ content_type: null })).toBe(false);
  });
  it("navegação 'Próxima aula' segue a ordem e termina na última", () => {
    const lessons = [{ id: "a" }, { id: "b" }, { id: "c" }];
    expect(getNextLessonId(lessons, "a")).toBe("b");
    expect(getNextLessonId(lessons, "b")).toBe("c");
    expect(getNextLessonId(lessons, "c")).toBeNull();
    expect(getNextLessonId(lessons, null)).toBe("a");
    expect(getNextLessonId([], "a")).toBeNull();
  });
});

describe("resolveCoursePrice (correção do preço do curso pago)", () => {
  it("virar para pago sem enviar preço mantém o preço vigente (nunca 0)", () => {
    expect(resolveCoursePrice({ is_free: false, price_cents: 9700 }, { is_free: false })).toEqual({
      isFree: false,
      priceCents: 9700,
    });
    expect(resolveCoursePrice({ is_free: true, price_cents: 0 }, { is_free: false })).toEqual({
      isFree: false,
      priceCents: 0,
    });
  });
  it("virar para gratuito zera o preço", () => {
    expect(resolveCoursePrice({ is_free: false, price_cents: 9700 }, { is_free: true })).toEqual({
      isFree: true,
      priceCents: 0,
    });
  });
  it("preço explícito no patch vale sobre o vigente", () => {
    expect(
      resolveCoursePrice({ is_free: false, price_cents: 9700 }, { price_cents: 14900 }),
    ).toEqual({ isFree: false, priceCents: 14900 });
  });
});

describe("canEditApplication (re-candidatura de professor)", () => {
  it("rejeitado pode se candidatar de novo; aprovado e suspenso não", () => {
    expect(canEditApplication("rejeitado")).toBe(true);
    expect(canEditApplication("em_analise")).toBe(true);
    expect(canEditApplication(null)).toBe(true);
    expect(canEditApplication("aprovado")).toBe(false);
    expect(canEditApplication("suspenso")).toBe(false);
  });
});
