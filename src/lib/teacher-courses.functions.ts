// Gestão de cursos escopada ao professor autenticado.
// Cada operação exige que o professor seja o dono (teacher_id = userId) ou admin.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireTeacherRole } from "./teacher-guard.server";

const COURSE_STATUSES = ["draft", "pending_review", "published", "rejected", "archived"] as const;
// Status que o próprio professor pode definir. "published" só a equipe (aprovação).
const TEACHER_SETTABLE = ["draft", "pending_review", "archived"] as const;
/** Comissão da plataforma sobre cada venda (20%). */
export const PLATFORM_FEE_RATE = 0.2;
/** Preço mínimo de um curso pago (R$ 9,90). */
export const MIN_COURSE_PRICE_CENTS = 990;

/**
 * Preço efetivo após um updateMyCourse, considerando o valor atual no
 * banco. BUG CORRIGIDO (2026-12-04): antes, marcar is_free=false sem
 * enviar price_cents deixava o curso como "pago" com price_cents=0 —
 * a validação só olhava o corpo da requisição, não o preço vigente.
 */
export function resolveCoursePrice(
  current: { is_free: boolean; price_cents: number },
  patch: { is_free?: boolean; price_cents?: number },
): { isFree: boolean; priceCents: number } {
  const isFree = patch.is_free ?? current.is_free;
  const priceCents = isFree ? 0 : (patch.price_cents ?? current.price_cents);
  return { isFree, priceCents };
}

/** Tipos de aula: vídeo (YouTube/Vimeo/upload) ou PDF (aula em PDF). */
export const LESSON_CONTENT_TYPES = ["video", "pdf"] as const;

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-")
      .slice(0, 80) || `curso-${Date.now()}`
  );
}

async function assertCourseOwner(courseId: string, userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("courses")
    .select("teacher_id")
    .eq("id", courseId)
    .maybeSingle();
  if (error) throw new Response(error.message, { status: 500 });
  if (!data) throw new Response("Curso não encontrado", { status: 404 });
  if (data.teacher_id !== userId) {
    // permitir admins
    const { data: roles } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);
    const isAdmin = (roles ?? []).some((r) => ["admin", "super_admin"].includes(r.role as string));
    if (!isAdmin) throw new Response("Sem permissão", { status: 403 });
  }
}

// ============================================================
// LISTA
// ============================================================

export const listMyCourses = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        search: z.string().trim().max(120).optional(),
        status: z.enum([...COURSE_STATUSES, "all"]).default("all"),
      })
      .parse(d ?? {}),
  )
  .handler(async ({ context, data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let q = supabaseAdmin
      .from("courses")
      .select("*")
      .eq("teacher_id", context.userId)
      .order("updated_at", { ascending: false });
    if (data.status !== "all") q = q.eq("status", data.status);
    if (data.search) q = q.ilike("title", `%${data.search}%`);
    const { data: rows, error } = await q.limit(200);
    if (error) throw new Response(error.message, { status: 500 });
    return { courses: rows ?? [] };
  });

export const getMyCourseTree = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ courseId: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    await assertCourseOwner(data.courseId, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [course, modules, lessons, materials, finalExam] = await Promise.all([
      supabaseAdmin.from("courses").select("*").eq("id", data.courseId).maybeSingle(),
      supabaseAdmin
        .from("course_modules")
        .select("*")
        .eq("course_id", data.courseId)
        .order("order_index"),
      supabaseAdmin
        .from("course_lessons")
        .select("*")
        .eq("course_id", data.courseId)
        .order("order_index"),
      supabaseAdmin
        .from("course_materials")
        .select("*")
        .eq("course_id", data.courseId)
        .order("order_index"),
      supabaseAdmin
        .from("teacher_exams")
        .select("id, title, status, passing_score")
        .eq("course_id", data.courseId)
        .eq("is_final_exam", true)
        .maybeSingle(),
    ]);
    if (course.error) throw new Response(course.error.message, { status: 500 });
    if (!course.data) throw new Response("Curso não encontrado", { status: 404 });
    return {
      course: course.data,
      modules: modules.data ?? [],
      lessons: lessons.data ?? [],
      materials: materials.data ?? [],
      finalExam: finalExam.data ?? null,
    };
  });

// ============================================================
// CURSOS
// ============================================================

export const createMyCourse = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) =>
    z
      .object({
        title: z.string().trim().min(2).max(160),
        subject: z.string().trim().min(2).max(80),
        area: z.enum(["matematica", "linguagens", "humanas", "natureza", "redacao"]).optional(),
        level: z.enum(["iniciante", "intermediario", "avancado"]).default("iniciante"),
        description: z.string().trim().max(4000).optional(),
        is_free: z.boolean().default(true),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const base = slugify(data.title);
    let slug = base;
    let i = 1;
    while (true) {
      const { data: ex } = await supabaseAdmin
        .from("courses")
        .select("id")
        .eq("slug", slug)
        .maybeSingle();
      if (!ex) break;
      slug = `${base}-${++i}`;
      if (i > 50) break;
    }
    const { data: row, error } = await supabaseAdmin
      .from("courses")
      .insert({
        teacher_id: context.userId,
        slug,
        title: data.title,
        subject: data.subject,
        area: data.area ?? null,
        level: data.level,
        description: data.description ?? null,
        is_free: data.is_free,
        price_cents: 0,
        status: "draft",
      })
      .select()
      .single();
    if (error) throw new Response(error.message, { status: 500 });
    return { course: row };
  });

export const updateMyCourse = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        title: z.string().trim().min(2).max(160).optional(),
        subtitle: z.string().trim().max(200).optional().nullable(),
        description: z.string().trim().max(8000).optional().nullable(),
        subject: z.string().trim().max(80).optional(),
        area: z
          .enum(["matematica", "linguagens", "humanas", "natureza", "redacao"])
          .optional()
          .nullable(),
        level: z.enum(["iniciante", "intermediario", "avancado"]).optional(),
        is_free: z.boolean().optional(),
        price_cents: z.number().int().min(0).max(999_900).optional(),
        original_price_cents: z.number().int().min(0).max(999_900).optional().nullable(),
        cover_url: z.string().trim().url().max(1000).optional().nullable(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await assertCourseOwner(data.id, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Valida o preço EFETIVO (vigente no banco + patch): antes, virar o
    // curso para pago sem enviar price_cents deixava price_cents=0.
    const { data: current } = await supabaseAdmin
      .from("courses")
      .select("is_free, price_cents")
      .eq("id", data.id)
      .maybeSingle();
    if (!current) throw new Response("Curso não encontrado", { status: 404 });
    const effective = resolveCoursePrice(
      { is_free: current.is_free as boolean, price_cents: (current.price_cents as number) ?? 0 },
      { is_free: data.is_free, price_cents: data.price_cents },
    );
    if (!effective.isFree && effective.priceCents < MIN_COURSE_PRICE_CENTS) {
      throw new Response("O preço mínimo de um curso pago é R$ 9,90.", { status: 400 });
    }
    if (data.is_free === true) data.price_cents = 0;
    const { id, ...patch } = data;
    const { error } = await supabaseAdmin.from("courses").update(patch).eq("id", id);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

export const setMyCourseStatus = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) =>
    z.object({ id: z.string().uuid(), status: z.enum(TEACHER_SETTABLE) }).parse(d),
  )
  .handler(async ({ context, data }) => {
    await assertCourseOwner(data.id, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const patch: { status: string; submitted_at?: string; review_notes?: null } = {
      status: data.status,
    };
    if (data.status === "pending_review") {
      const { data: c } = await supabaseAdmin
        .from("courses")
        .select("is_free,price_cents,title")
        .eq("id", data.id)
        .maybeSingle();
      if (!c) throw new Response("Curso não encontrado", { status: 404 });
      if (!c.is_free && (c.price_cents ?? 0) < 990) {
        throw new Response(
          "Defina o preço do curso (mínimo R$ 9,90) antes de enviar para revisão.",
          { status: 400 },
        );
      }
      const { count } = await supabaseAdmin
        .from("course_lessons")
        .select("id", { count: "exact", head: true })
        .eq("course_id", data.id);
      if (!count)
        throw new Response("Adicione ao menos uma aula antes de enviar para revisão.", {
          status: 400,
        });
      patch.submitted_at = new Date().toISOString();
      patch.review_notes = null;
    }
    const { error } = await supabaseAdmin.from("courses").update(patch).eq("id", data.id);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

export const deleteMyCourse = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    await assertCourseOwner(data.id, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("courses").delete().eq("id", data.id);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

// ============================================================
// MÓDULOS
// ============================================================

export const createMyModule = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) =>
    z
      .object({
        course_id: z.string().uuid(),
        title: z.string().trim().min(1).max(160),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await assertCourseOwner(data.course_id, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { count } = await supabaseAdmin
      .from("course_modules")
      .select("id", { count: "exact", head: true })
      .eq("course_id", data.course_id);
    const { data: row, error } = await supabaseAdmin
      .from("course_modules")
      .insert({
        course_id: data.course_id,
        title: data.title,
        order_index: count ?? 0,
      })
      .select()
      .single();
    if (error) throw new Response(error.message, { status: 500 });
    return { module: row };
  });

export const updateMyModule = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        title: z.string().trim().min(1).max(160).optional(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: mod, error: fErr } = await supabaseAdmin
      .from("course_modules")
      .select("course_id")
      .eq("id", data.id)
      .maybeSingle();
    if (fErr) throw new Response(fErr.message, { status: 500 });
    if (!mod) throw new Response("Módulo não encontrado", { status: 404 });
    await assertCourseOwner(mod.course_id, context.userId);
    const { id, ...patch } = data;
    const { error } = await supabaseAdmin.from("course_modules").update(patch).eq("id", id);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

export const deleteMyModule = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: mod } = await supabaseAdmin
      .from("course_modules")
      .select("course_id")
      .eq("id", data.id)
      .maybeSingle();
    if (!mod) throw new Response("Módulo não encontrado", { status: 404 });
    await assertCourseOwner(mod.course_id, context.userId);
    const { error } = await supabaseAdmin.from("course_modules").delete().eq("id", data.id);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

// ============================================================
// AULAS
// ============================================================

export const createMyLesson = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) =>
    z
      .object({
        course_id: z.string().uuid(),
        module_id: z.string().uuid(),
        title: z.string().trim().min(1).max(160),
        video_url: z.string().url().optional().nullable(),
        content_type: z.enum(LESSON_CONTENT_TYPES).default("video"),
        pdf_path: z.string().min(1).max(500).optional().nullable(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await assertCourseOwner(data.course_id, context.userId);
    if (data.content_type === "pdf" && !data.pdf_path) {
      throw new Response("Envie o PDF da aula antes de criar uma aula em PDF.", { status: 400 });
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { count } = await supabaseAdmin
      .from("course_lessons")
      .select("id", { count: "exact", head: true })
      .eq("module_id", data.module_id);
    const { data: row, error } = await supabaseAdmin
      .from("course_lessons")
      .insert({
        course_id: data.course_id,
        module_id: data.module_id,
        title: data.title,
        video_url: data.video_url ?? null,
        content_type: data.content_type,
        pdf_path: data.pdf_path ?? null,
        duration_seconds: 0,
        is_preview: false,
        order_index: count ?? 0,
      })
      .select()
      .single();
    if (error) throw new Response(error.message, { status: 500 });
    return { lesson: row };
  });

export const updateMyLesson = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        title: z.string().trim().min(1).max(160).optional(),
        description: z.string().trim().max(4000).optional().nullable(),
        video_url: z.string().url().optional().nullable(),
        duration_seconds: z.number().int().min(0).optional(),
        is_published: z.boolean().optional(),
        is_preview: z.boolean().optional(),
        content_type: z.enum(LESSON_CONTENT_TYPES).optional(),
        pdf_path: z.string().min(1).max(500).optional().nullable(),
        pdf_page_count: z.number().int().positive().optional().nullable(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: l } = await supabaseAdmin
      .from("course_lessons")
      .select("course_id, content_type, pdf_path")
      .eq("id", data.id)
      .maybeSingle();
    if (!l) throw new Response("Aula não encontrada", { status: 404 });
    await assertCourseOwner(l.course_id, context.userId);
    // Virar a aula para PDF exige o arquivo; voltar para vídeo limpa o PDF.
    const nextType = data.content_type ?? (l.content_type as string);
    const nextPdf = data.pdf_path !== undefined ? data.pdf_path : (l.pdf_path as string | null);
    if (nextType === "pdf" && !nextPdf) {
      throw new Response("Envie o PDF da aula para torná-la uma aula em PDF.", { status: 400 });
    }
    const { id, ...patch } = data;
    if (patch.content_type === "video") {
      (patch as Record<string, unknown>).pdf_path = null;
      (patch as Record<string, unknown>).pdf_page_count = null;
    }
    const { error } = await supabaseAdmin.from("course_lessons").update(patch).eq("id", id);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

export const deleteMyLesson = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: l } = await supabaseAdmin
      .from("course_lessons")
      .select("course_id")
      .eq("id", data.id)
      .maybeSingle();
    if (!l) throw new Response("Aula não encontrada", { status: 404 });
    await assertCourseOwner(l.course_id, context.userId);
    const { error } = await supabaseAdmin.from("course_lessons").delete().eq("id", data.id);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

// ============================================================
// REORDER (drag-and-drop)
// ============================================================

export const reorderMyItems = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) =>
    z
      .object({
        course_id: z.string().uuid(),
        table: z.enum(["course_modules", "course_lessons"]),
        items: z
          .array(
            z.object({
              id: z.string().uuid(),
              order_index: z.number().int().min(0),
              module_id: z.string().uuid().optional(),
            }),
          )
          .min(1)
          .max(500),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await assertCourseOwner(data.course_id, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const table = data.table;
    const results = await Promise.all(
      data.items.map((it) => {
        const patch: Record<string, unknown> = { order_index: it.order_index };
        if (table === "course_lessons" && it.module_id) patch.module_id = it.module_id;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return (supabaseAdmin.from(table) as any).update(patch).eq("id", it.id);
      }),
    );
    for (const r of results) if (r.error) throw new Response(r.error.message, { status: 500 });
    return { ok: true };
  });

// ============================================================
// DUPLICAÇÃO (curso / módulo / aula) - cópia profunda no banco
// ============================================================

export const duplicateMyCourse = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    await assertCourseOwner(data.id, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: src, error: srcErr } = await supabaseAdmin
      .from("courses")
      .select("*")
      .eq("id", data.id)
      .maybeSingle();
    if (srcErr) throw new Response(srcErr.message, { status: 500 });
    if (!src) throw new Response("Curso não encontrado", { status: 404 });

    const base = slugify(`${src.title} copia`);
    let slug = base;
    let i = 1;
    while (true) {
      const { data: ex } = await supabaseAdmin
        .from("courses")
        .select("id")
        .eq("slug", slug)
        .maybeSingle();
      if (!ex) break;
      slug = `${base}-${++i}`;
      if (i > 50) break;
    }

    const { data: newCourse, error: insErr } = await supabaseAdmin
      .from("courses")
      .insert({
        teacher_id: context.userId,
        slug,
        title: `${src.title} (cópia)`,
        subtitle: src.subtitle,
        description: src.description,
        cover_url: src.cover_url,
        trailer_url: src.trailer_url,
        subject: src.subject,
        level: src.level,
        language: src.language,
        price_cents: src.price_cents,
        original_price_cents: src.original_price_cents,
        is_free: src.is_free,
        duration_minutes: src.duration_minutes,
        what_you_learn: src.what_you_learn,
        requirements: src.requirements,
        tags: src.tags,
        status: "draft",
        published_at: null,
        total_students: 0,
        total_lessons: 0,
      })
      .select()
      .single();
    if (insErr) throw new Response(insErr.message, { status: 500 });

    const [{ data: modules }, { data: lessons }, { data: materials }] = await Promise.all([
      supabaseAdmin
        .from("course_modules")
        .select("*")
        .eq("course_id", data.id)
        .order("order_index"),
      supabaseAdmin
        .from("course_lessons")
        .select("*")
        .eq("course_id", data.id)
        .order("order_index"),
      supabaseAdmin
        .from("course_materials")
        .select("*")
        .eq("course_id", data.id)
        .order("order_index"),
    ]);

    const moduleMap = new Map<string, string>();
    for (const m of modules ?? []) {
      const { data: nm, error } = await supabaseAdmin
        .from("course_modules")
        .insert({
          course_id: newCourse.id,
          title: m.title,
          description: m.description,
          order_index: m.order_index,
        })
        .select("id")
        .single();
      if (error) throw new Response(error.message, { status: 500 });
      moduleMap.set(m.id, nm.id);
    }

    const lessonMap = new Map<string, string>();
    for (const l of lessons ?? []) {
      const newModuleId = moduleMap.get(l.module_id);
      if (!newModuleId) continue;
      const { data: nl, error } = await supabaseAdmin
        .from("course_lessons")
        .insert({
          course_id: newCourse.id,
          module_id: newModuleId,
          title: l.title,
          description: l.description,
          video_url: l.video_url,
          content_type: l.content_type ?? "video",
          pdf_path: l.pdf_path ?? null,
          pdf_page_count: l.pdf_page_count ?? null,
          duration_seconds: l.duration_seconds,
          order_index: l.order_index,
          is_published: false,
          is_preview: l.is_preview,
        })
        .select("id")
        .single();
      if (error) throw new Response(error.message, { status: 500 });
      lessonMap.set(l.id, nl.id);
    }

    for (const mat of materials ?? []) {
      const { error } = await supabaseAdmin.from("course_materials").insert({
        course_id: newCourse.id,
        module_id: mat.module_id ? (moduleMap.get(mat.module_id) ?? null) : null,
        lesson_id: mat.lesson_id ? (lessonMap.get(mat.lesson_id) ?? null) : null,
        kind: mat.kind,
        title: mat.title,
        description: mat.description,
        file_url: mat.file_url,
        external_url: mat.external_url,
        mime_type: mat.mime_type,
        file_size_bytes: mat.file_size_bytes,
        order_index: mat.order_index,
        is_published: mat.is_published,
      });
      if (error) throw new Response(error.message, { status: 500 });
    }

    return { course: newCourse };
  });

export const duplicateMyModule = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: mod } = await supabaseAdmin
      .from("course_modules")
      .select("*")
      .eq("id", data.id)
      .maybeSingle();
    if (!mod) throw new Response("Módulo não encontrado", { status: 404 });
    await assertCourseOwner(mod.course_id, context.userId);

    const { count } = await supabaseAdmin
      .from("course_modules")
      .select("id", { count: "exact", head: true })
      .eq("course_id", mod.course_id);

    const { data: nm, error } = await supabaseAdmin
      .from("course_modules")
      .insert({
        course_id: mod.course_id,
        title: `${mod.title} (cópia)`,
        description: mod.description ?? null,
        order_index: count ?? 0,
      })
      .select("id")
      .single();
    if (error) throw new Response(error.message, { status: 500 });

    const { data: lessons } = await supabaseAdmin
      .from("course_lessons")
      .select("*")
      .eq("module_id", data.id)
      .order("order_index");
    for (const l of lessons ?? []) {
      await supabaseAdmin.from("course_lessons").insert({
        course_id: mod.course_id,
        module_id: nm.id,
        title: l.title,
        description: l.description,
        video_url: l.video_url,
        duration_seconds: l.duration_seconds,
        order_index: l.order_index,
        is_published: false,
        is_preview: l.is_preview,
      });
    }
    return { ok: true, moduleId: nm.id };
  });

export const duplicateMyLesson = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: l } = await supabaseAdmin
      .from("course_lessons")
      .select("*")
      .eq("id", data.id)
      .maybeSingle();
    if (!l) throw new Response("Aula não encontrada", { status: 404 });
    await assertCourseOwner(l.course_id, context.userId);

    const { count } = await supabaseAdmin
      .from("course_lessons")
      .select("id", { count: "exact", head: true })
      .eq("module_id", l.module_id);

    const { data: nl, error } = await supabaseAdmin
      .from("course_lessons")
      .insert({
        course_id: l.course_id,
        module_id: l.module_id,
        title: `${l.title} (cópia)`,
        description: l.description,
        video_url: l.video_url,
        content_type: l.content_type ?? "video",
        pdf_path: l.pdf_path ?? null,
        pdf_page_count: l.pdf_page_count ?? null,
        duration_seconds: l.duration_seconds,
        order_index: count ?? 0,
        is_published: false,
        is_preview: l.is_preview,
      })
      .select("id")
      .single();
    if (error) throw new Response(error.message, { status: 500 });

    const { data: mats } = await supabaseAdmin
      .from("course_materials")
      .select("*")
      .eq("lesson_id", data.id)
      .order("order_index");
    for (const m of mats ?? []) {
      await supabaseAdmin.from("course_materials").insert({
        course_id: l.course_id,
        module_id: l.module_id,
        lesson_id: nl.id,
        kind: m.kind,
        title: m.title,
        description: m.description,
        file_url: m.file_url,
        external_url: m.external_url,
        mime_type: m.mime_type,
        file_size_bytes: m.file_size_bytes,
        order_index: m.order_index,
        is_published: m.is_published,
      });
    }
    return { ok: true, lessonId: nl.id };
  });
