// Gestão completa de cursos para o Super Admin: cursos, módulos, aulas, materiais.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { ensureAdmin } from "./role-guard.server";

const COURSE_STATUSES = ["draft", "pending_review", "published", "rejected", "archived"] as const;
const MATERIAL_KINDS = ["pdf", "exercise", "extra", "slide", "link"] as const;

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

// ============================================================
// CURSOS
// ============================================================

export const listCourses = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        search: z.string().trim().max(120).optional(),
        status: z.enum([...COURSE_STATUSES, "all"]).default("all"),
        subject: z.string().trim().max(80).optional(),
      })
      .parse(d ?? {}),
  )
  .handler(async ({ context, data }) => {
    await ensureAdmin(context.userId, { resource: "admin:courses:list" });
    let q = supabaseAdmin.from("courses").select("*").order("updated_at", { ascending: false });
    if (data.status !== "all") q = q.eq("status", data.status);
    if (data.subject) q = q.eq("subject", data.subject);
    if (data.search) q = q.ilike("title", `%${data.search}%`);
    const { data: rows, error } = await q.limit(500);
    if (error) throw new Response(error.message, { status: 500 });
    return { courses: rows ?? [] };
  });

export const getCourseTree = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ courseId: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    await ensureAdmin(context.userId, { resource: "admin:courses:tree" });
    const [course, modules, lessons, materials] = await Promise.all([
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
    ]);
    if (course.error) throw new Response(course.error.message, { status: 500 });
    if (!course.data) throw new Response("Curso não encontrado", { status: 404 });
    return {
      course: course.data,
      modules: modules.data ?? [],
      lessons: lessons.data ?? [],
      materials: materials.data ?? [],
    };
  });

export const createCourse = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        title: z.string().trim().min(2).max(160),
        subject: z.string().trim().min(2).max(80),
        level: z.enum(["iniciante", "intermediario", "avancado"]).default("iniciante"),
        description: z.string().trim().max(4000).optional(),
        price_cents: z.number().int().min(0).default(0),
        is_free: z.boolean().default(true),
        teacher_id: z.string().uuid().optional(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await ensureAdmin(context.userId, { resource: "admin:courses:create" });
    const teacherId = data.teacher_id ?? context.userId;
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
        teacher_id: teacherId,
        slug,
        title: data.title,
        subject: data.subject,
        level: data.level,
        description: data.description ?? null,
        price_cents: data.price_cents,
        is_free: data.is_free,
        status: "draft",
      })
      .select()
      .single();
    if (error) throw new Response(error.message, { status: 500 });
    return { course: row };
  });

export const updateCourse = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        title: z.string().trim().min(2).max(160).optional(),
        subtitle: z.string().trim().max(200).optional().nullable(),
        description: z.string().trim().max(8000).optional().nullable(),
        subject: z.string().trim().max(80).optional(),
        level: z.enum(["iniciante", "intermediario", "avancado"]).optional(),
        price_cents: z.number().int().min(0).optional(),
        is_free: z.boolean().optional(),
        cover_url: z.string().url().optional().nullable(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await ensureAdmin(context.userId, { resource: "admin:courses:update" });
    const { id, ...patch } = data;
    const { data: row, error } = await supabaseAdmin
      .from("courses")
      .update(patch)
      .eq("id", id)
      .select()
      .single();
    if (error) throw new Response(error.message, { status: 500 });
    return { course: row };
  });

export const setCourseStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        status: z.enum(COURSE_STATUSES),
        review_notes: z.string().trim().max(1000).optional(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await ensureAdmin(context.userId, { resource: `admin:courses:status:${data.status}` });
    if (data.status === "rejected" && !data.review_notes) {
      throw new Response("Informe o motivo da reprovação.", { status: 400 });
    }
    const patch = {
      status: data.status,
      review_notes:
        data.status === "rejected"
          ? data.review_notes!
          : data.status === "published"
            ? null
            : undefined,
      ...(data.status === "published" ? { published_at: new Date().toISOString() } : {}),
    };
    const { error } = await supabaseAdmin.from("courses").update(patch).eq("id", data.id);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

export const deleteCourse = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    await ensureAdmin(context.userId, { resource: "admin:courses:delete" });
    const { error } = await supabaseAdmin.from("courses").delete().eq("id", data.id);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

// ============================================================
// MÓDULOS
// ============================================================

export const createModule = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        course_id: z.string().uuid(),
        title: z.string().trim().min(1).max(160),
        description: z.string().trim().max(2000).optional(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await ensureAdmin(context.userId, { resource: "admin:modules:create" });
    const { count } = await supabaseAdmin
      .from("course_modules")
      .select("id", { count: "exact", head: true })
      .eq("course_id", data.course_id);
    const { data: row, error } = await supabaseAdmin
      .from("course_modules")
      .insert({
        course_id: data.course_id,
        title: data.title,
        description: data.description ?? null,
        order_index: count ?? 0,
      })
      .select()
      .single();
    if (error) throw new Response(error.message, { status: 500 });
    return { module: row };
  });

export const updateModule = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        title: z.string().trim().min(1).max(160).optional(),
        description: z.string().trim().max(2000).optional().nullable(),
        is_published: z.boolean().optional(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await ensureAdmin(context.userId, { resource: "admin:modules:update" });
    const { id, ...patch } = data;
    const { error } = await supabaseAdmin.from("course_modules").update(patch).eq("id", id);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

export const deleteModule = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    await ensureAdmin(context.userId, { resource: "admin:modules:delete" });
    const { error } = await supabaseAdmin.from("course_modules").delete().eq("id", data.id);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

// ============================================================
// AULAS
// ============================================================

export const createLesson = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        course_id: z.string().uuid(),
        module_id: z.string().uuid(),
        title: z.string().trim().min(1).max(160),
        description: z.string().trim().max(4000).optional(),
        video_url: z.string().url().optional().nullable(),
        duration_seconds: z.number().int().min(0).default(0),
        is_preview: z.boolean().default(false),
        content_type: z.enum(["video", "pdf"]).default("video"),
        pdf_path: z.string().min(1).max(500).optional().nullable(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await ensureAdmin(context.userId, { resource: "admin:lessons:create" });
    if (data.content_type === "pdf" && !data.pdf_path) {
      throw new Response("Informe o PDF da aula para criar uma aula em PDF.", { status: 400 });
    }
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
        description: data.description ?? null,
        video_url: data.video_url ?? null,
        content_type: data.content_type,
        pdf_path: data.pdf_path ?? null,
        duration_seconds: data.duration_seconds,
        is_preview: data.is_preview,
        order_index: count ?? 0,
      })
      .select()
      .single();
    if (error) throw new Response(error.message, { status: 500 });
    return { lesson: row };
  });

export const updateLesson = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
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
        content_type: z.enum(["video", "pdf"]).optional(),
        pdf_path: z.string().min(1).max(500).optional().nullable(),
        pdf_page_count: z.number().int().positive().optional().nullable(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await ensureAdmin(context.userId, { resource: "admin:lessons:update" });
    const { id, ...patch } = data;
    if (patch.content_type === "pdf" && patch.pdf_path === undefined) {
      const { data: l } = await supabaseAdmin
        .from("course_lessons")
        .select("pdf_path")
        .eq("id", id)
        .maybeSingle();
      if (!l?.pdf_path)
        throw new Response("Informe o PDF da aula para torná-la uma aula em PDF.", { status: 400 });
    }
    if (patch.content_type === "video") {
      (patch as Record<string, unknown>).pdf_path = null;
      (patch as Record<string, unknown>).pdf_page_count = null;
    }
    const { error } = await supabaseAdmin.from("course_lessons").update(patch).eq("id", id);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

export const deleteLesson = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    await ensureAdmin(context.userId, { resource: "admin:lessons:delete" });
    const { error } = await supabaseAdmin.from("course_lessons").delete().eq("id", data.id);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

// ============================================================
// MATERIAIS
// ============================================================

export const createMaterial = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        course_id: z.string().uuid(),
        module_id: z.string().uuid().optional().nullable(),
        lesson_id: z.string().uuid().optional().nullable(),
        kind: z.enum(MATERIAL_KINDS),
        title: z.string().trim().min(1).max(160),
        description: z.string().trim().max(2000).optional(),
        file_url: z.string().optional().nullable(),
        external_url: z.string().url().optional().nullable(),
        file_size_bytes: z.number().int().min(0).optional().nullable(),
        mime_type: z.string().max(120).optional().nullable(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await ensureAdmin(context.userId, { resource: "admin:materials:create" });
    const scopeFilter = data.lesson_id
      ? supabaseAdmin
          .from("course_materials")
          .select("id", { count: "exact", head: true })
          .eq("lesson_id", data.lesson_id)
      : data.module_id
        ? supabaseAdmin
            .from("course_materials")
            .select("id", { count: "exact", head: true })
            .eq("module_id", data.module_id)
        : supabaseAdmin
            .from("course_materials")
            .select("id", { count: "exact", head: true })
            .eq("course_id", data.course_id)
            .is("module_id", null)
            .is("lesson_id", null);
    const { count } = await scopeFilter;
    const { data: row, error } = await supabaseAdmin
      .from("course_materials")
      .insert({
        course_id: data.course_id,
        module_id: data.module_id ?? null,
        lesson_id: data.lesson_id ?? null,
        kind: data.kind,
        title: data.title,
        description: data.description ?? null,
        file_url: data.file_url ?? null,
        external_url: data.external_url ?? null,
        file_size_bytes: data.file_size_bytes ?? null,
        mime_type: data.mime_type ?? null,
        order_index: count ?? 0,
      })
      .select()
      .single();
    if (error) throw new Response(error.message, { status: 500 });
    return { material: row };
  });

export const updateMaterial = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        title: z.string().trim().min(1).max(160).optional(),
        description: z.string().trim().max(2000).optional().nullable(),
        kind: z.enum(MATERIAL_KINDS).optional(),
        is_published: z.boolean().optional(),
        external_url: z.string().url().optional().nullable(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await ensureAdmin(context.userId, { resource: "admin:materials:update" });
    const { id, ...patch } = data;
    const { error } = await supabaseAdmin.from("course_materials").update(patch).eq("id", id);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

export const deleteMaterial = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    await ensureAdmin(context.userId, { resource: "admin:materials:delete" });
    const { error } = await supabaseAdmin.from("course_materials").delete().eq("id", data.id);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

// ============================================================
// REORDENAÇÃO (drag & drop)
// ============================================================

export const reorderItems = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        table: z.enum(["course_modules", "course_lessons", "course_materials"]),
        items: z
          .array(z.object({ id: z.string().uuid(), order_index: z.number().int().min(0) }))
          .min(1)
          .max(500),
        // ao reordenar entre módulos / aulas pai
        parent: z
          .object({
            field: z.enum(["module_id", "lesson_id"]),
            value: z.string().uuid().nullable(),
            id: z.string().uuid(),
          })
          .optional(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await ensureAdmin(context.userId, { resource: `admin:reorder:${data.table}` });
    const table = data.table;
    const results = await Promise.all(
      data.items.map((it) =>
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (supabaseAdmin.from(table) as any).update({ order_index: it.order_index }).eq("id", it.id),
      ),
    );
    if (data.parent) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const r = await (supabaseAdmin.from(table) as any)
        .update({ [data.parent.field]: data.parent.value })
        .eq("id", data.parent.id);
      if (r.error) throw new Response(r.error.message, { status: 500 });
    }
    for (const r of results) if (r.error) throw new Response(r.error.message, { status: 500 });
    return { ok: true };
  });
