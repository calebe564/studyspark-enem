// Banco de Questões escopado ao professor autenticado.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const DIFFICULTIES = ["facil", "media", "dificil"] as const;
const TYPES = ["multiple_choice", "true_false", "discursive"] as const;
const STATUSES = ["draft", "published", "archived"] as const;

const choiceSchema = z.object({
  key: z.string().trim().min(1).max(4),
  text: z.string().trim().min(1).max(2000),
});

const baseFields = {
  course_id: z.string().uuid().nullable().optional(),
  lesson_id: z.string().uuid().nullable().optional(),
  subject: z.string().trim().max(80).nullable().optional(),
  topic: z.string().trim().max(120).nullable().optional(),
  area: z.string().trim().max(120).nullable().optional(),
  competency: z.string().trim().max(200).nullable().optional(),
  skill: z.string().trim().max(200).nullable().optional(),
  year: z.number().int().min(1990).max(2100).nullable().optional(),
  image_url: z.string().trim().max(1000).nullable().optional(),
  source: z.string().trim().max(160).nullable().optional(),
  difficulty: z.enum(DIFFICULTIES).default("media"),
  type: z.enum(TYPES).default("multiple_choice"),
  statement: z.string().trim().min(3).max(8000),
  explanation: z.string().trim().max(8000).nullable().optional(),
  choices: z.array(choiceSchema).max(10).default([]),
  correct_answer: z.string().trim().max(2000).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  points: z.number().int().min(0).max(100).default(1),
};

async function assertQuestionOwner(id: string, userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("teacher_questions")
    .select("teacher_id")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Response(error.message, { status: 500 });
  if (!data) throw new Response("Questão não encontrada", { status: 404 });
  if (data.teacher_id !== userId) {
    const { data: roles } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);
    const isAdmin = (roles ?? []).some((r) =>
      ["admin", "super_admin"].includes(r.role as string),
    );
    if (!isAdmin) throw new Response("Sem permissão", { status: 403 });
  }
}

export const listMyQuestions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        search: z.string().trim().max(120).optional(),
        status: z.enum([...STATUSES, "all"]).default("all"),
        difficulty: z.enum([...DIFFICULTIES, "all"]).default("all"),
        course_id: z.string().uuid().optional(),
        lesson_id: z.string().uuid().optional(),
      })
      .parse(d ?? {}),
  )
  .handler(async ({ context, data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let q = supabaseAdmin
      .from("teacher_questions")
      .select("*")
      .eq("teacher_id", context.userId)
      .order("updated_at", { ascending: false });
    if (data.status !== "all") q = q.eq("status", data.status);
    if (data.difficulty !== "all") q = q.eq("difficulty", data.difficulty);
    if (data.course_id) q = q.eq("course_id", data.course_id);
    if (data.lesson_id) q = q.eq("lesson_id", data.lesson_id);
    if (data.search) q = q.ilike("statement", `%${data.search}%`);
    const { data: rows, error } = await q.limit(500);
    if (error) throw new Response(error.message, { status: 500 });
    return { questions: rows ?? [] };
  });

export const createMyQuestion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object(baseFields).parse(d))
  .handler(async ({ context, data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("teacher_questions")
      .insert({
        teacher_id: context.userId,
        course_id: data.course_id ?? null,
        lesson_id: data.lesson_id ?? null,
        subject: data.subject ?? null,
        topic: data.topic ?? null,
        difficulty: data.difficulty,
        type: data.type,
        statement: data.statement,
        explanation: data.explanation ?? null,
        choices: data.choices,
        correct_answer: data.correct_answer ?? null,
        tags: data.tags,
        points: data.points,
        status: "draft",
      })
      .select()
      .single();
    if (error) throw new Response(error.message, { status: 500 });
    return { question: row };
  });

export const updateMyQuestion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        ...Object.fromEntries(
          Object.entries(baseFields).map(([k, v]) => [k, (v as z.ZodTypeAny).optional()]),
        ),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await assertQuestionOwner(data.id as string, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { id, ...patch } = data as Record<string, unknown>;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabaseAdmin.from("teacher_questions") as any)
      .update(patch)
      .eq("id", id as string);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

export const setMyQuestionStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ id: z.string().uuid(), status: z.enum(STATUSES) }).parse(d),
  )
  .handler(async ({ context, data }) => {
    await assertQuestionOwner(data.id, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("teacher_questions")
      .update({ status: data.status })
      .eq("id", data.id);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

export const deleteMyQuestion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    await assertQuestionOwner(data.id, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("teacher_questions")
      .delete()
      .eq("id", data.id);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

export const listMyCoursesForPicker = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [courses, lessons] = await Promise.all([
      supabaseAdmin
        .from("courses")
        .select("id,title,subject")
        .eq("teacher_id", context.userId)
        .order("updated_at", { ascending: false })
        .limit(200),
      supabaseAdmin
        .from("course_lessons")
        .select("id,title,course_id")
        .order("order_index")
        .limit(1000),
    ]);
    const courseIds = new Set((courses.data ?? []).map((c) => c.id));
    return {
      courses: courses.data ?? [],
      lessons: (lessons.data ?? []).filter((l) => courseIds.has(l.course_id)),
    };
  });
