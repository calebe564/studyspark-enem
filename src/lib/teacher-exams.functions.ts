// Montagem de simulados a partir do banco de questões do professor.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireTeacherRole } from "./teacher-guard.server";

const STATUSES = ["draft", "published", "archived"] as const;

async function assertExamOwner(examId: string, userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("teacher_exams")
    .select("teacher_id")
    .eq("id", examId)
    .maybeSingle();
  if (error) throw new Response(error.message, { status: 500 });
  if (!data) throw new Response("Simulado não encontrado", { status: 404 });
  if (data.teacher_id !== userId) {
    const { data: roles } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);
    const ok = (roles ?? []).some((r) => ["admin", "super_admin"].includes(r.role as string));
    if (!ok) throw new Response("Sem permissão", { status: 403 });
  }
}

async function assertQuestionOwner(questionId: string, userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("teacher_questions")
    .select("teacher_id")
    .eq("id", questionId)
    .maybeSingle();
  if (error) throw new Response(error.message, { status: 500 });
  if (!data) throw new Response("Questão não encontrada", { status: 404 });
  if (data.teacher_id !== userId) {
    const { data: roles } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);
    const ok = (roles ?? []).some((r) => ["admin", "super_admin"].includes(r.role as string));
    if (!ok) throw new Response("Sem permissão sobre a questão", { status: 403 });
  }
}

export const listMyExams = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("teacher_exams")
      .select("*")
      .eq("teacher_id", context.userId)
      .order("updated_at", { ascending: false })
      .limit(300);
    if (error) throw new Response(error.message, { status: 500 });
    const ids = (data ?? []).map((e) => e.id);
    let counts: Record<string, number> = {};
    if (ids.length) {
      const { data: qs } = await supabaseAdmin
        .from("teacher_exam_questions")
        .select("exam_id")
        .in("exam_id", ids);
      counts = (qs ?? []).reduce<Record<string, number>>((acc, r) => {
        acc[r.exam_id] = (acc[r.exam_id] ?? 0) + 1;
        return acc;
      }, {});
    }
    return { exams: (data ?? []).map((e) => ({ ...e, question_count: counts[e.id] ?? 0 })) };
  });

export const createExam = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) =>
    z
      .object({
        title: z.string().trim().min(2).max(160),
        description: z.string().trim().max(2000).optional(),
        course_id: z.string().uuid().nullable().optional(),
        lesson_id: z.string().uuid().nullable().optional(),
        duration_minutes: z.number().int().min(1).max(600).default(60),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("teacher_exams")
      .insert({
        teacher_id: context.userId,
        title: data.title,
        description: data.description ?? null,
        course_id: data.course_id ?? null,
        lesson_id: data.lesson_id ?? null,
        duration_minutes: data.duration_minutes,
      })
      .select()
      .single();
    if (error) throw new Response(error.message, { status: 500 });
    return { exam: row };
  });

export const updateExam = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        title: z.string().trim().min(2).max(160).optional(),
        description: z.string().trim().max(2000).nullable().optional(),
        instructions: z.string().trim().max(4000).nullable().optional(),
        course_id: z.string().uuid().nullable().optional(),
        lesson_id: z.string().uuid().nullable().optional(),
        duration_minutes: z.number().int().min(1).max(600).optional(),
        shuffle_questions: z.boolean().optional(),
        shuffle_choices: z.boolean().optional(),
        passing_score: z.number().min(0).max(100).nullable().optional(),
        opens_at: z.string().datetime().nullable().optional(),
        closes_at: z.string().datetime().nullable().optional(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await assertExamOwner(data.id, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { id, ...patch } = data as Record<string, unknown>;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabaseAdmin.from("teacher_exams") as any)
      .update(patch)
      .eq("id", id as string);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

export const setExamStatus = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) =>
    z.object({ id: z.string().uuid(), status: z.enum(STATUSES) }).parse(d),
  )
  .handler(async ({ context, data }) => {
    await assertExamOwner(data.id, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (data.status === "published") {
      const { count } = await supabaseAdmin
        .from("teacher_exam_questions")
        .select("id", { count: "exact", head: true })
        .eq("exam_id", data.id);
      if (!count || count < 1) {
        throw new Response("Adicione ao menos 1 questão antes de publicar", { status: 400 });
      }
    }
    const { error } = await supabaseAdmin
      .from("teacher_exams")
      .update({ status: data.status })
      .eq("id", data.id);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

export const deleteExam = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    await assertExamOwner(data.id, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("teacher_exams").delete().eq("id", data.id);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

export const getExamDetail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    await assertExamOwner(data.id, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: exam, error: eErr }, { data: links, error: lErr }] = await Promise.all([
      supabaseAdmin.from("teacher_exams").select("*").eq("id", data.id).single(),
      supabaseAdmin
        .from("teacher_exam_questions")
        .select(
          "id,exam_id,question_id,order_index,points, teacher_questions(id,statement,difficulty,type,subject,topic,points,status)",
        )
        .eq("exam_id", data.id)
        .order("order_index"),
    ]);
    if (eErr) throw new Response(eErr.message, { status: 500 });
    if (lErr) throw new Response(lErr.message, { status: 500 });
    return { exam, items: links ?? [] };
  });

export const listAvailableQuestions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        exam_id: z.string().uuid(),
        search: z.string().trim().max(120).optional(),
        difficulty: z.enum(["facil", "media", "dificil", "all"]).default("all"),
        course_id: z.string().uuid().optional(),
        lesson_id: z.string().uuid().optional(),
        only_published: z.boolean().default(false),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await assertExamOwner(data.exam_id, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: linked } = await supabaseAdmin
      .from("teacher_exam_questions")
      .select("question_id")
      .eq("exam_id", data.exam_id);
    const linkedIds = new Set((linked ?? []).map((r) => r.question_id));

    let q = supabaseAdmin
      .from("teacher_questions")
      .select("id,statement,difficulty,type,subject,topic,points,status,course_id,lesson_id")
      .eq("teacher_id", context.userId)
      .order("updated_at", { ascending: false });
    if (data.only_published) q = q.eq("status", "published");
    if (data.difficulty !== "all") q = q.eq("difficulty", data.difficulty);
    if (data.course_id) q = q.eq("course_id", data.course_id);
    if (data.lesson_id) q = q.eq("lesson_id", data.lesson_id);
    if (data.search) q = q.ilike("statement", `%${data.search}%`);
    const { data: rows, error } = await q.limit(500);
    if (error) throw new Response(error.message, { status: 500 });
    return { questions: (rows ?? []).map((r) => ({ ...r, already_added: linkedIds.has(r.id) })) };
  });

export const addExamQuestions = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) =>
    z
      .object({
        exam_id: z.string().uuid(),
        question_ids: z.array(z.string().uuid()).min(1).max(200),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await assertExamOwner(data.exam_id, context.userId);
    for (const qid of data.question_ids) await assertQuestionOwner(qid, context.userId);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: existing } = await supabaseAdmin
      .from("teacher_exam_questions")
      .select("order_index")
      .eq("exam_id", data.exam_id)
      .order("order_index", { ascending: false })
      .limit(1);
    let next = ((existing ?? [])[0]?.order_index ?? -1) + 1;

    const rows = data.question_ids.map((qid) => ({
      exam_id: data.exam_id,
      question_id: qid,
      order_index: next++,
      points: 1,
    }));

    const { error } = await supabaseAdmin
      .from("teacher_exam_questions")
      .upsert(rows, { onConflict: "exam_id,question_id", ignoreDuplicates: true });
    if (error) throw new Response(error.message, { status: 500 });
    return { added: rows.length };
  });

export const removeExamQuestion = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: link } = await supabaseAdmin
      .from("teacher_exam_questions")
      .select("exam_id")
      .eq("id", data.id)
      .maybeSingle();
    if (!link) throw new Response("Vínculo não encontrado", { status: 404 });
    await assertExamOwner(link.exam_id, context.userId);
    const { error } = await supabaseAdmin.from("teacher_exam_questions").delete().eq("id", data.id);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

export const reorderExamQuestions = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) =>
    z
      .object({
        exam_id: z.string().uuid(),
        ordered_ids: z.array(z.string().uuid()).min(1).max(500),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await assertExamOwner(data.exam_id, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    for (let i = 0; i < data.ordered_ids.length; i++) {
      const { error } = await supabaseAdmin
        .from("teacher_exam_questions")
        .update({ order_index: i })
        .eq("id", data.ordered_ids[i])
        .eq("exam_id", data.exam_id);
      if (error) throw new Response(error.message, { status: 500 });
    }
    return { ok: true };
  });

export const updateExamQuestionPoints = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) =>
    z.object({ id: z.string().uuid(), points: z.number().min(0).max(100) }).parse(d),
  )
  .handler(async ({ context, data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: link } = await supabaseAdmin
      .from("teacher_exam_questions")
      .select("exam_id")
      .eq("id", data.id)
      .maybeSingle();
    if (!link) throw new Response("Vínculo não encontrado", { status: 404 });
    await assertExamOwner(link.exam_id, context.userId);
    const { error } = await supabaseAdmin
      .from("teacher_exam_questions")
      .update({ points: data.points })
      .eq("id", data.id);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

// ============================================================
// PROVA FINAL DO CURSO (Parte A)
// ============================================================

/**
 * Define (ou remove, com exam_id null) o simulado que é a prova final de
 * um curso. Só vale simulado publicado, do próprio professor, com ao
 * menos 1 questão publicada de múltipla escolha com gabarito — senão o
 * aluno não conseguiria ser corrigido objetivamente. No máximo uma prova
 * final por curso (índice único parcial na migration).
 */
export const setCourseFinalExam = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) =>
    z
      .object({
        course_id: z.string().uuid(),
        exam_id: z.string().uuid().nullable(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: course } = await supabaseAdmin
      .from("courses")
      .select("id, teacher_id")
      .eq("id", data.course_id)
      .maybeSingle();
    if (!course) throw new Response("Curso não encontrado", { status: 404 });
    const isOwner = course.teacher_id === context.userId;
    if (!isOwner) {
      const { data: roles } = await supabaseAdmin
        .from("user_roles")
        .select("role")
        .eq("user_id", context.userId);
      const isAdmin = (roles ?? []).some((r) =>
        ["admin", "super_admin"].includes(r.role as string),
      );
      if (!isAdmin) throw new Response("Sem permissão", { status: 403 });
    }

    // Remover a prova final atual do curso.
    if (!data.exam_id) {
      const { error } = await supabaseAdmin
        .from("teacher_exams")
        .update({ is_final_exam: false })
        .eq("course_id", data.course_id)
        .eq("is_final_exam", true);
      if (error) throw new Response(error.message, { status: 500 });
      return { ok: true };
    }

    await assertExamOwner(data.exam_id, context.userId);
    const { data: exam } = await supabaseAdmin
      .from("teacher_exams")
      .select("id, course_id, status")
      .eq("id", data.exam_id)
      .maybeSingle();
    if (!exam) throw new Response("Simulado não encontrado", { status: 404 });
    if (exam.course_id !== data.course_id) {
      throw new Response("O simulado precisa pertencer a este curso.", { status: 400 });
    }
    if (exam.status !== "published") {
      throw new Response("Publique o simulado antes de defini-lo como prova final.", {
        status: 400,
      });
    }
    const { data: links } = await supabaseAdmin
      .from("teacher_exam_questions")
      .select("question_id, teacher_questions(id, type, correct_answer, status)")
      .eq("exam_id", data.exam_id);
    const gradeable = (links ?? []).filter((l) => {
      const q = l.teacher_questions as unknown as Record<string, unknown> | null;
      return (
        q &&
        q.status === "published" &&
        q.type === "multiple_choice" &&
        typeof q.correct_answer === "string" &&
        (q.correct_answer as string).trim() !== ""
      );
    });
    if (gradeable.length < 1) {
      throw new Response(
        "A prova final precisa ter ao menos 1 questão publicada de múltipla escolha com gabarito.",
        { status: 400 },
      );
    }
    // Desmarca eventual prova final anterior do curso e marca a nova.
    const { error: clearError } = await supabaseAdmin
      .from("teacher_exams")
      .update({ is_final_exam: false })
      .eq("course_id", data.course_id)
      .eq("is_final_exam", true);
    if (clearError) throw new Response(clearError.message, { status: 500 });
    const { error } = await supabaseAdmin
      .from("teacher_exams")
      .update({ is_final_exam: true })
      .eq("id", data.exam_id);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true, questionCount: gradeable.length };
  });
