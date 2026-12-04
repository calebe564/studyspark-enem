// Progresso de aulas, retomada e certificado de curso.
// O card do curso promete "Certificado digital": o certificado (registro em
// course_certificates + PDF gerado no cliente com src/lib/certificate-pdf.ts)
// só é emitido após APROVAÇÃO na prova final do curso
// (src/lib/course-final-exam.functions.ts). Concluir 100% das aulas libera
// a prova final, mas não emite certificado sozinho.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Percentual inteiro de conclusão (0–100). */
export function computeProgressPercent(totalLessons: number, completedLessons: number): number {
  if (totalLessons <= 0) return 0;
  return Math.min(100, Math.round((completedLessons / totalLessons) * 100));
}

export function isCourseComplete(totalLessons: number, completedLessons: number): boolean {
  return totalLessons > 0 && completedLessons >= totalLessons;
}

export function newCertificateCode(): string {
  const hex = crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase();
  return `PRVZ-${hex}`;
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

export type CourseProgress = {
  courseId: string;
  totalLessons: number;
  completedCount: number;
  percent: number;
  completedLessonIds: string[];
  nextLessonId: string | null;
  certificate: { code: string; issuedAt: string } | null;
  /** Prova final: só existe certificado após aprovação nela. */
  finalExam: {
    hasFinalExam: boolean;
    canTake: boolean;
    passed: boolean;
    bestScore: number | null;
    attemptsCount: number;
  };
};

async function readCourseProgress(
  supabaseAdmin: Awaited<ReturnType<typeof getAdmin>>,
  courseId: string,
  userId: string,
): Promise<CourseProgress> {
  const [
    { data: lessons },
    { data: progress },
    { data: cert },
    { data: finalExam },
    { data: attempts },
  ] = await Promise.all([
    supabaseAdmin
      .from("course_lessons")
      .select("id")
      .eq("course_id", courseId)
      .eq("is_published", true)
      .order("order_index", { ascending: true }),
    supabaseAdmin
      .from("course_lesson_progress")
      .select("lesson_id")
      .eq("course_id", courseId)
      .eq("user_id", userId)
      .eq("completed", true),
    supabaseAdmin
      .from("course_certificates")
      .select("certificate_code, issued_at")
      .eq("course_id", courseId)
      .eq("user_id", userId)
      .maybeSingle(),
    supabaseAdmin
      .from("teacher_exams")
      .select("id")
      .eq("course_id", courseId)
      .eq("is_final_exam", true)
      .eq("status", "published")
      .maybeSingle(),
    supabaseAdmin
      .from("course_final_attempts")
      .select("score_percent, passed")
      .eq("course_id", courseId)
      .eq("user_id", userId),
  ]);
  const lessonIds = (lessons ?? []).map((l) => l.id as string);
  const completedIds = new Set((progress ?? []).map((p) => p.lesson_id as string));
  const completedLessonIds = lessonIds.filter((id) => completedIds.has(id));
  const nextLessonId = lessonIds.find((id) => !completedIds.has(id)) ?? null;
  const allComplete = isCourseComplete(lessonIds.length, completedLessonIds.length);
  const attemptRows = (attempts ?? []) as { score_percent: number; passed: boolean }[];
  return {
    courseId,
    totalLessons: lessonIds.length,
    completedCount: completedLessonIds.length,
    percent: computeProgressPercent(lessonIds.length, completedLessonIds.length),
    completedLessonIds,
    nextLessonId,
    certificate: cert
      ? { code: cert.certificate_code as string, issuedAt: cert.issued_at as string }
      : null,
    finalExam: {
      hasFinalExam: !!finalExam,
      canTake: allComplete && !attemptRows.some((a) => a.passed),
      passed: attemptRows.some((a) => a.passed),
      bestScore: attemptRows.length
        ? Math.max(...attemptRows.map((a) => Number(a.score_percent ?? 0)))
        : null,
      attemptsCount: attemptRows.length,
    },
  };
}

export const getCourseProgress = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ courseId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<CourseProgress | { error: string }> => {
    const supabaseAdmin = await getAdmin();
    const access = await loadCourseWithAccess(supabaseAdmin, data.courseId, context.userId);
    if ("error" in access) return { error: access.error };
    return readCourseProgress(supabaseAdmin, data.courseId, context.userId);
  });

export const toggleLessonComplete = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ lessonId: z.string().uuid(), completed: z.boolean() }).parse(d),
  )
  .handler(async ({ data, context }): Promise<CourseProgress | { error: string }> => {
    const supabaseAdmin = await getAdmin();
    const { data: lesson } = await supabaseAdmin
      .from("course_lessons")
      .select("id, course_id")
      .eq("id", data.lessonId)
      .maybeSingle();
    if (!lesson) return { error: "Aula não encontrada." };
    const courseId = lesson.course_id as string;
    const access = await loadCourseWithAccess(supabaseAdmin, courseId, context.userId);
    if ("error" in access) return { error: access.error };

    const { error: upsertError } = await supabaseAdmin.from("course_lesson_progress").upsert(
      {
        user_id: context.userId,
        course_id: courseId,
        lesson_id: data.lessonId,
        completed: data.completed,
        completed_at: data.completed ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,lesson_id" },
    );
    if (upsertError) throw new Error(`Falha ao salvar progresso: ${upsertError.message}`);

    const progress = await readCourseProgress(supabaseAdmin, courseId, context.userId);

    // Concluir 100% das aulas NÃO emite mais o certificado: ele só sai após
    // aprovação na prova final (submitFinalExam). Antes, qualquer aluno que
    // marcasse todas as aulas ganhava certificado sem avaliação.
    return progress;
  });

export type MyCertificate = {
  code: string;
  issuedAt: string;
  courseTitle: string;
  courseSlug: string;
  studentName: string;
};

/** Certificados já emitidos para o aluno logado, com o nome para o PDF. */
export const listMyCertificates = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ certificates: MyCertificate[] }> => {
    const supabaseAdmin = await getAdmin();
    const [{ data: certs }, { data: profile }] = await Promise.all([
      supabaseAdmin
        .from("course_certificates")
        .select("certificate_code, issued_at, course_id")
        .eq("user_id", context.userId)
        .order("issued_at", { ascending: false }),
      supabaseAdmin.from("profiles").select("display_name").eq("id", context.userId).maybeSingle(),
    ]);
    const rows = (certs ?? []) as {
      certificate_code: string;
      issued_at: string;
      course_id: string;
    }[];
    if (!rows.length) return { certificates: [] };
    const { data: courses } = await supabaseAdmin
      .from("courses")
      .select("id, title, slug")
      .in(
        "id",
        rows.map((r) => r.course_id),
      );
    const byId = new Map((courses ?? []).map((c) => [c.id as string, c]));
    const emailName =
      typeof context.claims.email === "string" ? context.claims.email.split("@")[0] : "Aluno(a)";
    const studentName = (profile?.display_name as string | undefined) || emailName;
    return {
      certificates: rows.map((r) => {
        const c = byId.get(r.course_id);
        return {
          code: r.certificate_code,
          issuedAt: r.issued_at,
          courseTitle: (c?.title as string | undefined) ?? "Curso",
          courseSlug: (c?.slug as string | undefined) ?? "",
          studentName,
        };
      }),
    };
  });
