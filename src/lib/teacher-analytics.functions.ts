/**
 * Analytics do professor (PROVAZ) - Etapa 6.
 *
 * Métricas escopadas ao professor autenticado (RLS + filtros explícitos).
 * Usa apenas tabelas existentes: courses, course_lessons, teacher_exams,
 * teacher_essay_submissions, teacher_essay_prompts, classes, class_members,
 * xp_events.
 */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type TeacherAnalyticsSnapshot = {
  kpis: {
    totalStudents: number;
    activeStudents7d: number;
    totalCourses: number;
    publishedCourses: number;
    totalLessons: number;
    totalExams: number;
    essaySubmissions: number;
    essayCorrected: number;
    avgEssayScore: number;
    completionRate: number; // aulas publicadas / totais
    engagementIndex: number; // xp_events últimos 30d / alunos
  };
  timeseries: Array<{
    date: string;
    engagement: number; // eventos de XP no dia
    essays: number;     // redações enviadas no dia
  }>;
  coursePerformance: Array<{
    id: string;
    title: string;
    subject: string;
    status: string;
    students: number;
    lessons: number;
    publishedLessons: number;
    completionRate: number;
    exams: number;
    avgEssayScore: number | null;
    essaysCount: number;
  }>;
  topLessons: Array<{
    id: string;
    title: string;
    course: string;
    duration_seconds: number;
    is_published: boolean;
    materials: number;
  }>;
};

const DAYS = 30;
function isoDaysAgo(d: number) {
  const x = new Date();
  x.setUTCHours(0, 0, 0, 0);
  x.setUTCDate(x.getUTCDate() - d);
  return x.toISOString();
}
const key = (iso: string) => iso.slice(0, 10);

export const getTeacherAnalytics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<TeacherAnalyticsSnapshot> => {
    const { supabase, userId } = context;
    const since = isoDaysAgo(DAYS);
    const sevenAgo = isoDaysAgo(7);

    const [coursesRes, classesRes, examsRes, essaysRes, promptsRes] = await Promise.all([
      supabase
        .from("courses")
        .select("id,title,subject,status,total_students")
        .eq("teacher_id", userId),
      supabase.from("classes").select("id").eq("owner_id", userId).eq("is_active", true),
      supabase.from("teacher_exams").select("id,course_id,status").eq("teacher_id", userId),
      supabase
        .from("teacher_essay_submissions")
        .select("id,prompt_id,student_id,status,total_score,submitted_at,corrected_at,created_at")
        .eq("teacher_id", userId),
      supabase.from("teacher_essay_prompts").select("id,course_id").eq("owner_id", userId),
    ]);

    const courses = coursesRes.data ?? [];
    const courseIds = courses.map((c) => c.id);
    const classIds = (classesRes.data ?? []).map((c) => c.id);
    const exams = examsRes.data ?? [];
    const essays = essaysRes.data ?? [];
    const prompts = promptsRes.data ?? [];

    // Lessons (só dos cursos do professor)
    const lessonsRes = courseIds.length
      ? await supabase
          .from("course_lessons")
          .select("id,course_id,title,duration_seconds,is_published,module_id")
          .in("course_id", courseIds)
      : { data: [] as Array<{ id: string; course_id: string; title: string; duration_seconds: number; is_published: boolean; module_id: string }> };
    const lessons = lessonsRes.data ?? [];

    // Materiais por aula (para top lessons)
    let materialsByLesson = new Map<string, number>();
    if (lessons.length) {
      const { data: mats } = await supabase
        .from("course_materials")
        .select("id,lesson_id")
        .in("lesson_id", lessons.map((l) => l.id));
      (mats ?? []).forEach((m) => {
        if (!m.lesson_id) return;
        materialsByLesson.set(m.lesson_id, (materialsByLesson.get(m.lesson_id) ?? 0) + 1);
      });
    }

    // Membros das turmas do professor
    const membersRes = classIds.length
      ? await supabase
          .from("class_members")
          .select("user_id,class_id,role,joined_at")
          .in("class_id", classIds)
          .eq("role", "student")
      : { data: [] as Array<{ user_id: string; class_id: string; role: string; joined_at: string }> };
    const studentIds = Array.from(new Set((membersRes.data ?? []).map((m) => m.user_id)));

    // XP dos alunos nos últimos 30d (engajamento).
    // RLS de xp_events só permite ler o próprio XP, então usamos o cliente privilegiado
    // restrito aos alunos das turmas deste professor (já validadas por owner_id acima).
    let xp: Array<{ user_id: string; created_at: string; xp: number }> = [];
    if (studentIds.length) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data } = await supabaseAdmin
        .from("xp_events")
        .select("user_id,created_at,xp")
        .in("user_id", studentIds)
        .gte("created_at", since);
      xp = data ?? [];
    }
    const activeStudents7d = new Set(
      xp.filter((e) => e.created_at >= sevenAgo).map((e) => e.user_id),
    ).size;

    // Timeseries
    const bucket = new Map<string, { date: string; engagement: number; essays: number }>();
    for (let i = DAYS - 1; i >= 0; i--) {
      const k = key(isoDaysAgo(i));
      bucket.set(k, { date: k, engagement: 0, essays: 0 });
    }
    xp.forEach((e) => {
      const b = bucket.get(key(e.created_at));
      if (b) b.engagement += 1;
    });
    essays.forEach((e) => {
      const at = e.submitted_at ?? e.created_at;
      if (!at) return;
      if (at < since) return;
      const b = bucket.get(key(at));
      if (b) b.essays += 1;
    });

    // Redações
    const corrected = essays.filter((e) => e.status === "corrigida" || e.corrected_at);
    const scored = corrected.filter((e) => typeof e.total_score === "number");
    const avgEssayScore =
      scored.length > 0
        ? Math.round(scored.reduce((a, b) => a + (b.total_score ?? 0), 0) / scored.length)
        : 0;

    // Curso: performance
    const lessonsByCourse = new Map<string, typeof lessons>();
    lessons.forEach((l) => {
      const arr = lessonsByCourse.get(l.course_id) ?? [];
      arr.push(l);
      lessonsByCourse.set(l.course_id, arr);
    });
    const examsByCourse = new Map<string, number>();
    exams.forEach((e) => {
      if (!e.course_id) return;
      examsByCourse.set(e.course_id, (examsByCourse.get(e.course_id) ?? 0) + 1);
    });
    const promptToCourse = new Map<string, string>();
    prompts.forEach((p) => {
      if (p.course_id) promptToCourse.set(p.id, p.course_id);
    });
    const essaysByCourse = new Map<string, { sum: number; n: number; count: number }>();
    essays.forEach((e) => {
      const cid = promptToCourse.get(e.prompt_id);
      if (!cid) return;
      const rec = essaysByCourse.get(cid) ?? { sum: 0, n: 0, count: 0 };
      rec.count += 1;
      if (typeof e.total_score === "number") {
        rec.sum += e.total_score;
        rec.n += 1;
      }
      essaysByCourse.set(cid, rec);
    });

    const coursePerformance = courses.map((c) => {
      const ls = lessonsByCourse.get(c.id) ?? [];
      const published = ls.filter((l) => l.is_published).length;
      const rec = essaysByCourse.get(c.id);
      return {
        id: c.id,
        title: c.title,
        subject: c.subject,
        status: c.status,
        students: Number(c.total_students ?? 0),
        lessons: ls.length,
        publishedLessons: published,
        completionRate: ls.length ? Math.round((published / ls.length) * 100) : 0,
        exams: examsByCourse.get(c.id) ?? 0,
        avgEssayScore: rec && rec.n > 0 ? Math.round(rec.sum / rec.n) : null,
        essaysCount: rec?.count ?? 0,
      };
    });

    // Top aulas por materiais + publicadas primeiro
    const topLessons = lessons
      .map((l) => ({
        id: l.id,
        title: l.title,
        course: courses.find((c) => c.id === l.course_id)?.title ?? "—",
        duration_seconds: l.duration_seconds,
        is_published: l.is_published,
        materials: materialsByLesson.get(l.id) ?? 0,
      }))
      .sort((a, b) => b.materials - a.materials || (b.is_published ? 1 : 0) - (a.is_published ? 1 : 0))
      .slice(0, 8);

    const totalLessons = lessons.length;
    const publishedLessons = lessons.filter((l) => l.is_published).length;
    const engagementIndex =
      studentIds.length > 0 ? Math.round((xp.length / studentIds.length) * 10) / 10 : 0;

    return {
      kpis: {
        totalStudents: studentIds.length,
        activeStudents7d,
        totalCourses: courses.length,
        publishedCourses: courses.filter((c) => c.status === "published").length,
        totalLessons,
        totalExams: exams.length,
        essaySubmissions: essays.length,
        essayCorrected: corrected.length,
        avgEssayScore,
        completionRate: totalLessons ? Math.round((publishedLessons / totalLessons) * 100) : 0,
        engagementIndex,
      },
      timeseries: Array.from(bucket.values()),
      coursePerformance,
      topLessons,
    };
  });
