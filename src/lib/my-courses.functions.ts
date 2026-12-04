// Cursos comprados pelo aluno e player das aulas (acesso só para quem comprou ou é o professor).
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const listMyCourses = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: sales } = await supabaseAdmin
      .from("teacher_sales").select("course_id, created_at")
      .eq("student_id", context.userId).eq("status", "paid");
    const ids = [...new Set((sales ?? []).map((s) => s.course_id).filter(Boolean))] as string[];
    if (!ids.length) return { courses: [] };
    const { data: courses } = await supabaseAdmin
      .from("courses").select("id, slug, title, subtitle, cover_url, total_lessons")
      .in("id", ids);
    const list = courses ?? [];
    // Progresso por curso (para a barra de conclusão e "retomar").
    const { data: progressRows } = await supabaseAdmin
      .from("course_lesson_progress")
      .select("course_id, lesson_id")
      .eq("user_id", context.userId)
      .eq("completed", true)
      .in("course_id", list.map((c) => c.id));
    const doneByCourse = new Map<string, number>();
    for (const p of progressRows ?? []) {
      doneByCourse.set(p.course_id as string, (doneByCourse.get(p.course_id as string) ?? 0) + 1);
    }
    return {
      courses: list.map((c) => ({
        ...c,
        completedLessons: doneByCourse.get(c.id as string) ?? 0,
        progressPercent:
          (c.total_lessons as number) > 0
            ? Math.min(100, Math.round(((doneByCourse.get(c.id as string) ?? 0) / (c.total_lessons as number)) * 100))
            : 0,
      })),
    };
  });

export const getCoursePlayer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ slug: z.string().min(1).max(200) }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: course } = await supabaseAdmin
      .from("courses").select("id, slug, title, teacher_id").eq("slug", data.slug).maybeSingle();
    if (!course) return { error: "Curso não encontrado." as const };
    let allowed = course.teacher_id === context.userId;
    if (!allowed) {
      const { data: sale } = await supabaseAdmin
        .from("teacher_sales").select("id")
        .eq("course_id", course.id).eq("student_id", context.userId).eq("status", "paid")
        .limit(1).maybeSingle();
      allowed = !!sale;
    }
    if (!allowed) return { error: "Você ainda não comprou este curso." as const };
    const [{ data: lessons }, { data: materials }] = await Promise.all([
      supabaseAdmin
        .from("course_lessons")
        .select("id, title, description, video_url, duration_seconds, order_index")
        .eq("course_id", course.id).eq("is_published", true)
        .order("order_index", { ascending: true }),
      // Materiais do curso (PDFs, exercícios, slides, links): antes existiam
      // no banco mas nunca chegavam ao comprador dentro do player.
      supabaseAdmin
        .from("course_materials")
        .select("id, title, description, kind, file_url, external_url, file_size_bytes, mime_type, order_index, lesson_id")
        .eq("course_id", course.id).eq("is_published", true)
        .order("order_index", { ascending: true }),
    ]);
    return {
      course: { id: course.id, slug: course.slug, title: course.title },
      lessons: lessons ?? [],
      materials: materials ?? [],
    };
  });
