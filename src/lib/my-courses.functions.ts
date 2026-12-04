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
      .from("courses").select("id, slug, title, subtitle, cover_url")
      .in("id", ids);
    const list = courses ?? [];
    // Total de aulas contado ao vivo (aulas publicadas), NÃO do contador
    // courses.total_lessons — ele ficou travado em 0 até a rodada 3 (não era
    // atualizado na criação de aulas) e o card mostrava "0 de 0 aulas" com
    // progresso sempre 0%. O trigger da migration 20261204140001 mantém o
    // contador a partir de agora; a contagem ao vivo aqui é defesa em
    // profundidade (e o progresso do player já usava a contagem ao vivo).
    const [{ data: publishedLessons }, { data: progressRows }] = await Promise.all([
      supabaseAdmin
        .from("course_lessons")
        .select("id, course_id")
        .eq("is_published", true)
        .in("course_id", list.map((c) => c.id)),
      supabaseAdmin
        .from("course_lesson_progress")
        .select("course_id, lesson_id")
        .eq("user_id", context.userId)
        .eq("completed", true)
        .in("course_id", list.map((c) => c.id)),
    ]);
    const totalByCourse = new Map<string, number>();
    const publishedByCourse = new Map<string, Set<string>>();
    for (const l of publishedLessons ?? []) {
      const cid = l.course_id as string;
      totalByCourse.set(cid, (totalByCourse.get(cid) ?? 0) + 1);
      if (!publishedByCourse.has(cid)) publishedByCourse.set(cid, new Set());
      publishedByCourse.get(cid)!.add(l.id as string);
    }
    // Concluídas só contam se a aula continua publicada (se o professor
    // despublicou a aula, ela sai do total e do concluído juntas).
    const doneByCourse = new Map<string, number>();
    for (const p of progressRows ?? []) {
      const cid = p.course_id as string;
      if (!publishedByCourse.get(cid)?.has(p.lesson_id as string)) continue;
      doneByCourse.set(cid, (doneByCourse.get(cid) ?? 0) + 1);
    }
    return {
      courses: list.map((c) => {
        const totalLessons = totalByCourse.get(c.id as string) ?? 0;
        const completedLessons = doneByCourse.get(c.id as string) ?? 0;
        return {
          ...c,
          totalLessons,
          completedLessons,
          progressPercent:
            totalLessons > 0
              ? Math.min(100, Math.round((completedLessons / totalLessons) * 100))
              : 0,
        };
      }),
    };
  });

/** Caminho de storage (ex.: "professor/curso/aula/arquivo.pdf") ou URL externa. */
export function isStoragePath(value: string | null | undefined): boolean {
  if (!value) return false;
  return !/^https?:\/\//.test(value);
}

/**
 * Link de download de um material do curso para o aluno comprador.
 * course_materials.file_url guarda um CAMINHO do bucket (não uma URL) — o
 * player ligava o caminho direto no <a href>, e o download caía em 404.
 * Aqui o caminho vira URL assinada (1h, bucket course-materials), como já
 * faz getFileSignedUrl para o professor. Exige compra ou ser o professor.
 */
export const getCourseMaterialUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ materialId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<{ url: string } | { error: string }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: mat } = await supabaseAdmin
      .from("course_materials")
      .select("id, course_id, file_url, external_url")
      .eq("id", data.materialId)
      .eq("is_published", true)
      .maybeSingle();
    if (!mat) return { error: "Material não encontrado." };
    const { data: course } = await supabaseAdmin
      .from("courses")
      .select("id, teacher_id")
      .eq("id", mat.course_id as string)
      .maybeSingle();
    if (!course) return { error: "Material não encontrado." };
    let allowed = (course.teacher_id as string) === context.userId;
    if (!allowed) {
      const { data: sale } = await supabaseAdmin
        .from("teacher_sales").select("id")
        .eq("course_id", course.id).eq("student_id", context.userId).eq("status", "paid")
        .limit(1).maybeSingle();
      allowed = !!sale;
    }
    if (!allowed) return { error: "Você ainda não comprou este curso." };
    if (mat.external_url) return { url: mat.external_url as string };
    const fileUrl = mat.file_url as string | null;
    if (!fileUrl) return { error: "Material sem arquivo." };
    if (!isStoragePath(fileUrl)) return { url: fileUrl };
    const { data: signed, error } = await supabaseAdmin.storage
      .from("course-materials")
      .createSignedUrl(fileUrl, 60 * 60);
    if (error || !signed) return { error: "Não foi possível gerar o link de download." };
    return { url: signed.signedUrl };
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
