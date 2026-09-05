// Feed de aulas do aluno, organizado por nivelamento: aulas de áreas em que o
// aluno está fraco (segundo o diagnóstico) entram em "necessárias"; o resto
// entra em "avulsas". Usa o resultado real salvo em diagnostic_attempts —
// não inventa nem assume nível quando o aluno ainda não fez o diagnóstico.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const WEAK_THRESHOLD = 60;

type DiagnosticScore = { key: string; score: number };

export const getStudentLessonFeed = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: attempt } = await supabaseAdmin
      .from("diagnostic_attempts")
      .select("plan")
      .eq("user_id", context.userId)
      .eq("is_latest", true)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const scores = ((attempt?.plan as { scores?: DiagnosticScore[] } | null)?.scores ??
      []) as DiagnosticScore[];
    const weakAreas = new Set(scores.filter((s) => s.score < WEAK_THRESHOLD).map((s) => s.key));
    const hasDiagnostic = scores.length > 0;

    // Só cursos publicados e com pelo menos uma aula publicada entram no feed.
    const { data: courses, error: coursesError } = await supabaseAdmin
      .from("courses")
      .select("id, title, slug, area, level, cover_url")
      .eq("status", "published");
    if (coursesError) throw new Response(coursesError.message, { status: 500 });

    const courseIds = (courses ?? []).map((c) => c.id);
    if (courseIds.length === 0) {
      return { necessarias: [], avulsas: [], hasDiagnostic };
    }

    const { data: lessons, error: lessonsError } = await supabaseAdmin
      .from("course_lessons")
      .select("id, title, description, duration_seconds, course_id, order_index")
      .in("course_id", courseIds)
      .eq("is_published", true)
      .order("created_at", { ascending: false })
      .limit(60);
    if (lessonsError) throw new Response(lessonsError.message, { status: 500 });

    const courseById = new Map((courses ?? []).map((c) => [c.id, c]));

    type LessonFeedEntry = {
      id: string;
      title: string;
      description: string | null;
      durationSeconds: number;
      courseId: string;
      courseSlug: string | null;
      courseTitle: string;
      area: string | null;
      coverUrl: string | null;
    };

    const necessarias: LessonFeedEntry[] = [];
    const avulsas: LessonFeedEntry[] = [];
    for (const lesson of lessons ?? []) {
      const course = courseById.get(lesson.course_id);
      const entry: LessonFeedEntry = {
        id: lesson.id,
        title: lesson.title,
        description: lesson.description,
        durationSeconds: lesson.duration_seconds,
        courseId: lesson.course_id,
        courseSlug: (course as { slug?: string } | undefined)?.slug ?? null,
        courseTitle: course?.title ?? "",
        area: course?.area ?? null,
        coverUrl: course?.cover_url ?? null,
      };
      if (course?.area && weakAreas.has(course.area)) necessarias.push(entry);
      else avulsas.push(entry);
    }

    return { necessarias, avulsas, hasDiagnostic };
  });
