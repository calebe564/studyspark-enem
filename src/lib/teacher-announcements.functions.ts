// Avisos/Comunicados do professor por curso e aula.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireTeacherRole } from "./teacher-guard.server";

const STATUSES = ["draft", "published", "archived"] as const;
const PRIORITIES = ["low", "normal", "high"] as const;

async function isAdmin(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId);
  return (data ?? []).some((r) => ["admin", "super_admin"].includes(r.role as string));
}

async function assertOwner(id: string, userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("teacher_announcements")
    .select("teacher_id")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Response(error.message, { status: 500 });
  if (!data) throw new Response("Aviso não encontrado", { status: 404 });
  if (data.teacher_id !== userId && !(await isAdmin(userId))) {
    throw new Response("Sem permissão", { status: 403 });
  }
}

export const listAnnouncements = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        search: z.string().trim().max(120).optional(),
        status: z.enum([...STATUSES, "all"]).default("all"),
        course_id: z.string().uuid().optional(),
      })
      .parse(d ?? {}),
  )
  .handler(async ({ context, data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let q = supabaseAdmin
      .from("teacher_announcements")
      .select("*")
      .eq("teacher_id", context.userId)
      .order("updated_at", { ascending: false });
    if (data.status !== "all") q = q.eq("status", data.status);
    if (data.course_id) q = q.eq("course_id", data.course_id);
    if (data.search) q = q.ilike("title", `%${data.search}%`);
    const { data: rows, error } = await q.limit(500);
    if (error) throw new Response(error.message, { status: 500 });
    return { announcements: rows ?? [] };
  });

export const listTeacherCoursesForAnnouncements = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const courses = await supabaseAdmin
      .from("courses")
      .select("id, title")
      .eq("teacher_id", context.userId)
      .order("title");
    if (courses.error) throw new Response(courses.error.message, { status: 500 });
    const ids = (courses.data ?? []).map((c) => c.id as string);
    if (!ids.length) return { courses: [], lessons: [] };
    const lessons = await supabaseAdmin
      .from("course_lessons")
      .select("id, course_id, title")
      .in("course_id", ids)
      .order("order_index");
    if (lessons.error) throw new Response(lessons.error.message, { status: 500 });
    return { courses: courses.data ?? [], lessons: lessons.data ?? [] };
  });

export const createAnnouncement = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) =>
    z
      .object({
        title: z.string().trim().min(2).max(160),
        body: z.string().trim().min(1).max(8000),
        course_id: z.string().uuid().optional().nullable(),
        lesson_id: z.string().uuid().optional().nullable(),
        priority: z.enum(PRIORITIES).default("normal"),
        publish: z.boolean().default(false),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const status = data.publish ? "published" : "draft";
    const { data: row, error } = await supabaseAdmin
      .from("teacher_announcements")
      .insert({
        teacher_id: context.userId,
        title: data.title,
        body: data.body,
        course_id: data.course_id ?? null,
        lesson_id: data.lesson_id ?? null,
        priority: data.priority,
        status,
        published_at: data.publish ? new Date().toISOString() : null,
      })
      .select()
      .single();
    if (error) throw new Response(error.message, { status: 500 });
    return { announcement: row };
  });

export const updateAnnouncement = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        title: z.string().trim().min(2).max(160).optional(),
        body: z.string().trim().min(1).max(8000).optional(),
        course_id: z.string().uuid().optional().nullable(),
        lesson_id: z.string().uuid().optional().nullable(),
        priority: z.enum(PRIORITIES).optional(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await assertOwner(data.id, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { id, ...patch } = data;
    const { error } = await supabaseAdmin
      .from("teacher_announcements")
      .update(patch)
      .eq("id", id);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

export const setAnnouncementStatus = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) =>
    z.object({ id: z.string().uuid(), status: z.enum(STATUSES) }).parse(d),
  )
  .handler(async ({ context, data }) => {
    await assertOwner(data.id, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const patch = {
      status: data.status,
      ...(data.status === "published" ? { published_at: new Date().toISOString() } : {}),
    };
    const { error } = await supabaseAdmin
      .from("teacher_announcements")
      .update(patch)
      .eq("id", data.id);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

export const deleteAnnouncement = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    await assertOwner(data.id, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("teacher_announcements")
      .delete()
      .eq("id", data.id);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });
