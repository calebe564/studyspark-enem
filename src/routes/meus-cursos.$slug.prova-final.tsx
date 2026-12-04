import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Download,
  GraduationCap,
  Loader2,
  Lock,
  RotateCcw,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Navbar } from "@/components/Navbar";
import { RequireAuth } from "@/components/RequireAuth";
import { Button } from "@/components/ui/button";
import { getCoursePlayer } from "@/lib/my-courses.functions";
import { listMyCertificates } from "@/lib/course-progress.functions";
import {
  getFinalExam,
  submitFinalExam,
  type FinalExamQuestion,
} from "@/lib/course-final-exam.functions";
import { exportCertificatePdf } from "@/lib/certificate-pdf";

export const Route = createFileRoute("/meus-cursos/$slug/prova-final")({
  head: () => ({
    meta: [
      { title: "Prova final - PROVAZ" },
      { name: "description", content: "Faça a prova final do curso e libere seu certificado." },
      { property: "og:title", content: "Prova final - PROVAZ" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: () => (
    <RequireAuth>
      <FinalExamPage />
    </RequireAuth>
  ),
});

type SubmitResult = Awaited<ReturnType<typeof submitFinalExam>>;

function FinalExamPage() {
  const { slug } = Route.useParams();
  const queryClient = useQueryClient();
  const playerFn = useServerFn(getCoursePlayer);
  const examFn = useServerFn(getFinalExam);
  const submitFn = useServerFn(submitFinalExam);
  const certsFn = useServerFn(listMyCertificates);

  const pq = useQuery({
    queryKey: ["course-player", slug],
    queryFn: () => playerFn({ data: { slug } }),
  });
  const courseId = pq.data && !("error" in pq.data) ? pq.data.course.id : null;
  const courseTitle = pq.data && !("error" in pq.data) ? pq.data.course.title : "";
  const eq = useQuery({
    queryKey: ["course-final-exam", courseId],
    queryFn: () => examFn({ data: { courseId: courseId! } }),
    enabled: !!courseId,
  });
  const examData = eq.data && !("error" in eq.data) ? eq.data : null;

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<Extract<SubmitResult, { attempt: unknown }> | null>(null);
  const [downloadingCert, setDownloadingCert] = useState(false);

  const handleSubmit = async () => {
    if (!courseId || !examData?.exam) return;
    const unanswered = examData.questions.filter((q) => !answers[q.id]);
    if (unanswered.length > 0) {
      toast.error(`Responda todas as questões antes de enviar (faltam ${unanswered.length}).`);
      return;
    }
    setSubmitting(true);
    try {
      const r = await submitFn({ data: { courseId, answers } });
      if (r && "error" in r) {
        toast.error(r.error);
        return;
      }
      setResult(r as Extract<SubmitResult, { attempt: unknown }>);
      await queryClient.invalidateQueries({ queryKey: ["course-final-exam", courseId] });
      await queryClient.invalidateQueries({ queryKey: ["course-progress", courseId] });
      toast.success(
        (r as { attempt: { passed: boolean } }).attempt.passed
          ? "Aprovado! Seu certificado foi emitido."
          : "Prova enviada. Veja seu resultado e o feedback da IA abaixo.",
      );
    } catch {
      toast.error("Não foi possível enviar a prova. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadCert = async () => {
    if (!courseId) return;
    setDownloadingCert(true);
    try {
      const { certificates } = await certsFn();
      const cert = certificates.find((c) => c.courseSlug === slug);
      if (!cert) {
        toast.error("Certificado ainda não foi emitido.");
        return;
      }
      const score =
        result?.attempt.scorePercent ?? examData?.attempts.find((a) => a.passed)?.scorePercent;
      await exportCertificatePdf({
        id: cert.code,
        title: courseTitle,
        subtitle: "Conclusão de curso com aprovação na prova final",
        studentName: cert.studentName,
        date: new Date(cert.issuedAt).toLocaleDateString("pt-BR"),
        tier: "ouro",
        typeLabel: "Curso",
        score: typeof score === "number" ? `${score}% na prova final` : undefined,
        verifyUrl: `https://studyspark-enem.lovable.app/certificados/verificar?codigo=${encodeURIComponent(cert.code)}`,
      });
    } catch {
      toast.error("Não foi possível gerar o certificado em PDF.");
    } finally {
      setDownloadingCert(false);
    }
  };

  if (pq.isLoading || eq.isLoading) {
    return (
      <Shell>
        <div className="flex justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      </Shell>
    );
  }
  const pd = pq.data;
  if (!pd || "error" in pd) {
    return (
      <Shell>
        <div className="mx-auto max-w-md rounded-xl border border-border p-10 text-center">
          <Lock className="mx-auto h-10 w-10 text-muted-foreground" />
          <p className="mt-3 font-medium">
            {pd && "error" in pd ? pd.error : "Não foi possível carregar o curso."}
          </p>
          <Button asChild className="mt-4">
            <Link to="/meus-cursos">Meus cursos</Link>
          </Button>
        </div>
      </Shell>
    );
  }
  if (!examData || !examData.exam) {
    return (
      <Shell>
        <BackLink slug={slug} />
        <div className="mx-auto mt-6 max-w-md rounded-xl border border-border p-10 text-center">
          <GraduationCap className="mx-auto h-10 w-10 text-muted-foreground" />
          <p className="mt-3 font-medium">Este curso ainda não tem prova final.</p>
          <p className="mt-1 text-sm text-muted-foreground">
            O professor ainda não configurou a prova final deste curso. Volte ao player e acompanhe.
          </p>
          <Button asChild className="mt-4">
            <Link to="/meus-cursos/$slug" params={{ slug }}>
              Voltar ao curso
            </Link>
          </Button>
        </div>
      </Shell>
    );
  }

  const exam = examData.exam;
  const passedAttempt = examData.attempts.find((a) => a.passed);

  if (exam.questionCount === 0 && !passedAttempt) {
    return (
      <Shell>
        <BackLink slug={slug} />
        <div className="mx-auto mt-6 max-w-md rounded-xl border border-border p-10 text-center">
          <GraduationCap className="mx-auto h-10 w-10 text-muted-foreground" />
          <p className="mt-3 font-medium">A prova final ainda não tem questões publicadas.</p>
          <p className="mt-1 text-sm text-muted-foreground">
            O professor precisa publicar ao menos uma questão de múltipla escolha com gabarito.
            Volte mais tarde.
          </p>
          <Button asChild className="mt-4">
            <Link to="/meus-cursos/$slug" params={{ slug }}>
              Voltar ao curso
            </Link>
          </Button>
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <BackLink slug={slug} />
      <h1 className="mt-2 text-2xl font-bold">Prova final — {courseTitle}</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {exam.title} · {exam.questionCount} questões · nota de corte {exam.passingScore}% · tempo
        sugerido {exam.durationMinutes} min
      </p>
      {exam.description && <p className="mt-2 text-muted-foreground">{exam.description}</p>}

      {result ? (
        <ResultView
          result={result}
          onRetry={() => {
            setResult(null);
            setAnswers({});
            void queryClient.invalidateQueries({ queryKey: ["course-final-exam", courseId] });
          }}
          onDownloadCert={handleDownloadCert}
          downloadingCert={downloadingCert}
        />
      ) : passedAttempt ? (
        <div className="mt-6 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-6 text-center">
          <Award className="mx-auto h-10 w-10 text-emerald-500" />
          <p className="mt-3 text-lg font-semibold">Você já foi aprovado nesta prova final!</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Nota {passedAttempt.scorePercent}% ·{" "}
            {new Date(passedAttempt.createdAt).toLocaleDateString("pt-BR")}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Button onClick={handleDownloadCert} disabled={downloadingCert} className="gap-2">
              {downloadingCert ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              Baixar certificado (PDF)
            </Button>
            <Button variant="outline" asChild>
              <Link to="/certificados">Ver meus certificados</Link>
            </Button>
          </div>
        </div>
      ) : !examData.canTake ? (
        <div className="mt-6 rounded-xl border border-border p-6 text-center">
          <Lock className="mx-auto h-8 w-8 text-muted-foreground" />
          <p className="mt-3 font-medium">Conclua todas as aulas para liberar a prova final.</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Você concluiu {examData.completedCount} de {examData.totalLessons} aulas.
          </p>
          <Button asChild className="mt-4">
            <Link to="/meus-cursos/$slug" params={{ slug }}>
              Voltar às aulas
            </Link>
          </Button>
        </div>
      ) : (
        <ExamForm
          questions={examData.questions}
          answers={answers}
          onAnswer={(qid, key) => setAnswers((a) => ({ ...a, [qid]: key }))}
          onSubmit={handleSubmit}
          submitting={submitting}
          attemptsCount={examData.attempts.length}
          bestScore={
            examData.attempts.length
              ? Math.max(...examData.attempts.map((a) => a.scorePercent))
              : null
          }
        />
      )}
    </Shell>
  );
}

function ExamForm({
  questions,
  answers,
  onAnswer,
  onSubmit,
  submitting,
  attemptsCount,
  bestScore,
}: {
  questions: FinalExamQuestion[];
  answers: Record<string, string>;
  onAnswer: (qid: string, key: string) => void;
  onSubmit: () => void;
  submitting: boolean;
  attemptsCount: number;
  bestScore: number | null;
}) {
  const answered = questions.filter((q) => answers[q.id]).length;
  return (
    <div className="mt-6 space-y-6">
      {attemptsCount > 0 && (
        <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">
          Você já tentou {attemptsCount} {attemptsCount === 1 ? "vez" : "vezes"}
          {bestScore !== null ? ` · melhor nota até agora: ${bestScore}%` : ""}. Revise o feedback
          da tentativa anterior antes de enviar de novo.
        </p>
      )}
      <div className="flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${questions.length ? (answered / questions.length) * 100 : 0}%` }}
          />
        </div>
        <span className="text-sm font-medium">
          {answered} de {questions.length} respondidas
        </span>
      </div>
      <ol className="space-y-6">
        {questions.map((q, i) => (
          <li key={q.id} className="rounded-xl border border-border p-4 sm:p-5">
            <p className="font-semibold">
              {i + 1}. {q.statement}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {q.topic ?? q.subject ?? "Geral"} · {q.points} {q.points === 1 ? "ponto" : "pontos"}
            </p>
            <div className="mt-3 space-y-2" role="radiogroup" aria-label={`Questão ${i + 1}`}>
              {q.choices.map((c) => {
                const selected = answers[q.id] === c.key;
                return (
                  <button
                    key={c.key}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => onAnswer(q.id, c.key)}
                    className={`flex w-full items-start gap-3 rounded-lg border px-3 py-2 text-left text-sm transition-colors ${
                      selected
                        ? "border-primary bg-primary/10"
                        : "border-border hover:border-primary/50"
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold ${selected ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground"}`}
                    >
                      {c.key}
                    </span>
                    <span>{c.text}</span>
                  </button>
                );
              })}
            </div>
          </li>
        ))}
      </ol>
      <Button
        onClick={onSubmit}
        disabled={submitting || answered < questions.length}
        size="lg"
        className="w-full sm:w-auto"
      >
        {submitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
        Enviar prova final
      </Button>
      {answered < questions.length && (
        <p className="text-sm text-muted-foreground">Responda todas as questões para enviar.</p>
      )}
    </div>
  );
}

function ResultView({
  result,
  onRetry,
  onDownloadCert,
  downloadingCert,
}: {
  result: Extract<SubmitResult, { attempt: unknown }>;
  onRetry: () => void;
  onDownloadCert: () => void;
  downloadingCert: boolean;
}) {
  const attempt = result.attempt as {
    scorePercent: number;
    passed: boolean;
    aiStatus: string;
    aiFeedback: {
      summary: string;
      per_question: {
        question_id: string;
        topic: string | null;
        correct: boolean;
        feedback: string;
      }[];
      per_topic: { topic: string; correct: number; total: number; feedback: string }[];
      study_recommendations: string[];
    };
    correctCount: number;
    totalCount: number;
  };
  const fb = attempt.aiFeedback;
  return (
    <div className="mt-6 space-y-6">
      <div
        className={`rounded-xl border p-6 text-center ${attempt.passed ? "border-emerald-500/40 bg-emerald-500/10" : "border-amber-500/40 bg-amber-500/10"}`}
      >
        {attempt.passed ? (
          <Award className="mx-auto h-10 w-10 text-emerald-500" />
        ) : (
          <XCircle className="mx-auto h-10 w-10 text-amber-500" />
        )}
        <p className="mt-3 text-2xl font-bold">
          {attempt.passed ? "Aprovado!" : "Não foi desta vez"}
        </p>
        <p className="mt-1 text-muted-foreground">
          Nota {attempt.scorePercent}% · {attempt.correctCount} de {attempt.totalCount} questões
          certas
        </p>
        <p className="mx-auto mt-3 max-w-2xl text-sm">{fb.summary}</p>
        {attempt.aiStatus === "fallback" && (
          <p className="mt-2 text-xs text-muted-foreground">
            A avaliação da IA estava indisponível no momento — o feedback acima foi gerado a partir
            do gabarito.
          </p>
        )}
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {attempt.passed && result.certificate ? (
            <Button onClick={onDownloadCert} disabled={downloadingCert} className="gap-2">
              {downloadingCert ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              Baixar certificado (PDF)
            </Button>
          ) : (
            <Button onClick={onRetry} variant="outline" className="gap-2">
              <RotateCcw className="h-4 w-4" /> Tentar novamente
            </Button>
          )}
        </div>
      </div>

      <section className="rounded-xl border border-border p-4 sm:p-5">
        <h2 className="font-semibold">Diagnóstico por tema</h2>
        <ul className="mt-3 space-y-3">
          {fb.per_topic.map((t) => (
            <li key={t.topic} className="rounded-lg bg-muted/50 px-3 py-2 text-sm">
              <p className="font-medium">
                {t.topic} — {t.correct}/{t.total} certas
              </p>
              <p className="text-muted-foreground">{t.feedback}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-xl border border-border p-4 sm:p-5">
        <h2 className="font-semibold">Feedback por questão</h2>
        <ol className="mt-3 space-y-3">
          {fb.per_question.map((q, i) => (
            <li key={q.question_id} className="flex gap-3 rounded-lg bg-muted/50 px-3 py-2 text-sm">
              {q.correct ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
              ) : (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
              )}
              <div>
                <p className="font-medium">
                  Questão {i + 1}
                  {q.topic ? ` · ${q.topic}` : ""}
                </p>
                <p className="text-muted-foreground">{q.feedback}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="rounded-xl border border-border p-4 sm:p-5">
        <h2 className="font-semibold">O que estudar agora</h2>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          {fb.study_recommendations.map((r, i) => (
            <li key={i}>{r}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function BackLink({ slug }: { slug: string }) {
  return (
    <Link
      to="/meus-cursos/$slug"
      params={{ slug }}
      className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="h-4 w-4" /> Voltar ao curso
    </Link>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container mx-auto max-w-4xl px-4 py-8">{children}</main>
    </div>
  );
}
