// Busca global do painel do professor — antes era um botão "Em breve".
// Busca nos cursos do professor (título), nas aulas dos cursos dele e nos
// alunos matriculados/compradores dos cursos dele.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireTeacherRole } from "./teacher-guard.server";

export type TeacherSearchResult = {
  kind: "course" | "lesson" | "student";
  id: string;
  title: string;
  subtitle: string;
  to: string;
};

export const searchTeacherContent = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) => z.object({ query: z.string().trim().min(2).max(100) }).parse(d))
  .handler(async ({ data, context }): Promise<{ results: TeacherSearchResult[] }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const teacherId = context.userId;
    const q = `%${data.query.replace(/[%_]/g, "")}%`;

    // Primeiro os cursos do professor: a busca de aulas filtra POR eles no
    // banco. Antes, o limit(5) era aplicado antes do filtro (as 5 primeiras
    // aulas de qualquer professor), e o professor podia receber 0 resultados
    // mesmo tendo aulas com aquele título.
    const { data: ownCourses } = await supabaseAdmin
      .from("courses")
      .select("id, title")
      .eq("teacher_id", teacherId);
    const allOwnIds = new Set((ownCourses ?? []).map((c) => c.id as string));
    const courseTitles = new Map((ownCourses ?? []).map((c) => [c.id as string, c.title as string]));

    const [{ data: courses }, { data: lessons }, { data: sales }] = await Promise.all([
      supabaseAdmin
        .from("courses")
        .select("id, title, subject")
        .eq("teacher_id", teacherId)
        .ilike("title", q)
        .limit(5),
      allOwnIds.size
        ? supabaseAdmin
            .from("course_lessons")
            .select("id, title, course_id")
            .in("course_id", [...allOwnIds])
            .ilike("title", q)
            .limit(5)
        : Promise.resolve({ data: [] as { id: string; title: string; course_id: string }[] }),
      supabaseAdmin
        .from("teacher_sales")
        .select("student_id, course_id")
        .eq("teacher_id", teacherId)
        .eq("status", "paid")
        .limit(50),
    ]);

    const results: TeacherSearchResult[] = [];
    for (const c of courses ?? []) {
      results.push({
        kind: "course",
        id: c.id as string,
        title: c.title as string,
        subtitle: `Curso${c.subject ? ` · ${c.subject}` : ""}`,
        to: `/dashboard-professor/cursos/${c.id}`,
      });
    }

    // Aulas: só as dos cursos do professor (já filtradas na consulta).
    for (const l of lessons ?? []) {
      const courseId = l.course_id as string;
      results.push({
        kind: "lesson",
        id: l.id as string,
        title: l.title as string,
        subtitle: `Aula · ${courseTitles.get(courseId) ?? "curso"}`,
        to: `/dashboard-professor/aula/${l.id}`,
      });
    }
    // Alunos: nome do perfil; busca por nome.
    const studentIds = [...new Set((sales ?? []).map((s) => s.student_id as string))];
    if (studentIds.length) {
      const { data: profiles } = await supabaseAdmin
        .from("profiles")
        .select("id, display_name")
        .in("id", studentIds)
        .ilike("display_name", q)
        .limit(5);
      for (const p of profiles ?? []) {
        results.push({
          kind: "student",
          id: p.id as string,
          title: (p.display_name as string | null) ?? "Aluno",
          subtitle: "Aluno · comprou um curso seu",
          to: `/dashboard-professor/alunos/${p.id}`,
        });
      }
    }

    return { results: results.slice(0, 12) };
  });
