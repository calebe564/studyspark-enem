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
    return { courses: courses ?? [] };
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
    const { data: lessons } = await supabaseAdmin
      .from("course_lessons")
      .select("id, title, description, video_url, duration_seconds, order_index")
      .eq("course_id", course.id).eq("is_published", true)
      .order("order_index", { ascending: true });
    return { course: { id: course.id, slug: course.slug, title: course.title }, lessons: lessons ?? [] };
  });
