/**
 * CRM de Alunos do professor - lista rica + perfil completo do aluno.
 * Todos os dados vêm do banco (turmas do professor).
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireTeacherRole } from "./teacher-guard.server";
import { assertCanMessagePeer } from "./teacher-messages.server";

export type CrmStudentRow = {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  email: string | null;
  plan: string | null;
  subscription_status: string | null;
  classes: string[];
  courses: string[];
  last_access: string | null;
  progress: number;
  minutes_studied: number;
  questions_answered: number;
  essays_sent: number;
  avg_score: number | null;
  streak_days: number;
  xp_total: number;
  level: number;
};

type ClassLite = { id: string; name: string; course_id: string | null; course_title: string | null };

async function loadTeacherScope(supabase: any, userId: string) {
  const { data: classes, error } = await supabase
    .from("classes")
    .select("id,name,course_id")
    .eq("owner_id", userId);
  if (error) throw error;

  const courseIds = [...new Set((classes ?? []).map((c: any) => c.course_id).filter(Boolean))] as string[];
  let courseTitles = new Map<string, string>();
  if (courseIds.length) {
    const { data: courses } = await supabase.from("courses").select("id,title").in("id", courseIds);
    courseTitles = new Map((courses ?? []).map((c: any) => [c.id as string, c.title as string]));
  }
  const classList: ClassLite[] = (classes ?? []).map((c: any) => ({
    id: c.id,
    name: c.name,
    course_id: c.course_id ?? null,
    course_title: c.course_id ? courseTitles.get(c.course_id) ?? null : null,
  }));
  const courseList = courseIds.map((id) => ({ id, title: courseTitles.get(id) ?? "Curso" }));
  return { classList, courseList };
}

async function fetchEmails(ids: string[]): Promise<Map<string, string | null>> {
  const map = new Map<string, string | null>();
  if (!ids.length) return map;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await Promise.all(
      ids.map(async (id) => {
        const { data } = await supabaseAdmin.auth.admin.getUserById(id);
        map.set(id, data?.user?.email ?? null);
      }),
    );
  } catch {
    /* email indisponível */
  }
  return map;
}

const ListInput = z.object({
  search: z.string().trim().max(120).optional(),
  plan: z.string().trim().max(60).optional(),
  classId: z.string().uuid().optional(),
  courseId: z.string().uuid().optional(),
  page: z.number().int().min(1).max(500).default(1),
  pageSize: z.number().int().min(5).max(100).default(20),
});

export const listCrmStudents = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ListInput.parse(d ?? {}))
  .handler(async ({ context, data }) => {
    const { supabase, userId } = context;
    const { classList, courseList } = await loadTeacherScope(supabase, userId);

    let scoped = classList;
    if (data.classId) scoped = scoped.filter((c) => c.id === data.classId);
    if (data.courseId) scoped = scoped.filter((c) => c.course_id === data.courseId);
    const classIds = scoped.map((c) => c.id);
    if (!classIds.length) {
      return { rows: [] as CrmStudentRow[], total: 0, classes: classList, courses: courseList };
    }

    const { data: members, error: mErr } = await supabase
      .from("class_members")
      .select("user_id,class_id,joined_at")
      .in("class_id", classIds)
      .neq("user_id", userId);
    if (mErr) throw mErr;

    const byUser = new Map<string, { classes: string[]; courses: string[] }>();
    for (const m of members ?? []) {
      const uid = m.user_id as string;
      const cls = scoped.find((c) => c.id === m.class_id);
      const cur = byUser.get(uid) ?? { classes: [], courses: [] };
      if (cls?.name && !cur.classes.includes(cls.name)) cur.classes.push(cls.name);
      if (cls?.course_title && !cur.courses.includes(cls.course_title)) cur.courses.push(cls.course_title);
      byUser.set(uid, cur);
    }

    const ids = [...byUser.keys()];
    if (!ids.length) return { rows: [], total: 0, classes: classList, courses: courseList };

    const [{ data: profiles }, { data: progress }, { data: subs }, { data: tasks }, { data: essays }, { data: events }] =
      await Promise.all([
        supabase.from("profiles").select("id,display_name,avatar_url").in("id", ids),
        supabase.from("user_progress").select("user_id,xp_total,level,streak_days,last_xp_date").in("user_id", ids),
        supabase.from("subscriptions").select("user_id,plan,status").in("user_id", ids),
        supabase
          .from("study_tasks")
          .select("user_id,duration_minutes,kind,status")
          .in("user_id", ids)
          .eq("status", "concluida"),
        supabase
          .from("teacher_essay_submissions")
          .select("student_id,total_score,status")
          .eq("teacher_id", userId)
          .in("student_id", ids),
        supabase.from("xp_events").select("user_id,source,created_at").in("user_id", ids),
      ]);

    const profById = new Map((profiles ?? []).map((p: any) => [p.id as string, p]));
    const progById = new Map((progress ?? []).map((p: any) => [p.user_id as string, p]));
    const subById = new Map((subs ?? []).map((s: any) => [s.user_id as string, s]));

    const minutesBy = new Map<string, number>();
    const questionsBy = new Map<string, number>();
    for (const t of tasks ?? []) {
      const uid = t.user_id as string;
      minutesBy.set(uid, (minutesBy.get(uid) ?? 0) + (t.duration_minutes ?? 0));
      if (String(t.kind ?? "").toLowerCase().includes("quest")) {
        questionsBy.set(uid, (questionsBy.get(uid) ?? 0) + 1);
      }
    }
    for (const e of events ?? []) {
      const src = String(e.source ?? "").toLowerCase();
      if (src.includes("quest") || src.includes("simulado") || src.includes("quiz")) {
        const uid = e.user_id as string;
        questionsBy.set(uid, (questionsBy.get(uid) ?? 0) + 1);
      }
    }
    const lastEventBy = new Map<string, string>();
    for (const e of events ?? []) {
      const uid = e.user_id as string;
      const cur = lastEventBy.get(uid);
      if (!cur || String(e.created_at) > cur) lastEventBy.set(uid, String(e.created_at));
    }

    const essaysBy = new Map<string, { count: number; sum: number; scored: number }>();
    for (const s of essays ?? []) {
      const uid = s.student_id as string;
      const cur = essaysBy.get(uid) ?? { count: 0, sum: 0, scored: 0 };
      cur.count += 1;
      if (typeof s.total_score === "number") {
        cur.sum += s.total_score;
        cur.scored += 1;
      }
      essaysBy.set(uid, cur);
    }

    const emails = await fetchEmails(ids);

    let rows: CrmStudentRow[] = ids.map((id) => {
      const p: any = profById.get(id);
      const pr: any = progById.get(id);
      const sub: any = subById.get(id);
      const xp = pr?.xp_total ?? 0;
      const es = essaysBy.get(id);
      return {
        id,
        display_name: p?.display_name ?? null,
        avatar_url: p?.avatar_url ?? null,
        email: emails.get(id) ?? null,
        plan: sub?.plan ?? null,
        subscription_status: sub?.status ?? null,
        classes: byUser.get(id)?.classes ?? [],
        courses: byUser.get(id)?.courses ?? [],
        last_access: lastEventBy.get(id) ?? pr?.last_xp_date ?? null,
        progress: Math.min(100, Math.round(((xp % 500) / 500) * 100)),
        minutes_studied: minutesBy.get(id) ?? 0,
        questions_answered: questionsBy.get(id) ?? 0,
        essays_sent: es?.count ?? 0,
        avg_score: es && es.scored > 0 ? Math.round(es.sum / es.scored) : null,
        streak_days: pr?.streak_days ?? 0,
        xp_total: xp,
        level: pr?.level ?? 1,
      };
    });

    const term = data.search?.toLowerCase();
    if (term) {
      rows = rows.filter(
        (r) =>
          (r.display_name ?? "").toLowerCase().includes(term) ||
          (r.email ?? "").toLowerCase().includes(term),
      );
    }
    if (data.plan) {
      rows = rows.filter((r) => (r.plan ?? "free").toLowerCase() === data.plan!.toLowerCase());
    }
    rows.sort((a, b) => b.xp_total - a.xp_total);

    const total = rows.length;
    const start = (data.page - 1) * data.pageSize;
    return {
      rows: rows.slice(start, start + data.pageSize),
      total,
      classes: classList,
      courses: courseList,
      plans: [...new Set(rows.map((r) => r.plan ?? "free"))],
    };
  });

const IdInput = z.object({ studentId: z.string().uuid() });

export const getCrmStudent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => IdInput.parse(d))
  .handler(async ({ context, data }) => {
    const { supabase, userId } = context;
    const { classList } = await loadTeacherScope(supabase, userId);
    const classIds = classList.map((c) => c.id);

    const { data: membership } = await supabase
      .from("class_members")
      .select("class_id,joined_at")
      .eq("user_id", data.studentId)
      .in("class_id", classIds.length ? classIds : ["00000000-0000-0000-0000-000000000000"]);

    if (!membership || membership.length === 0) {
      throw new Error("Aluno não pertence às suas turmas.");
    }

    const [
      { data: profile },
      { data: progress },
      { data: sub },
      { data: essays },
      { data: sales },
      { data: certs },
      { data: events },
      { data: tasks },
      { data: attendance },
      { data: reviews },
    ] = await Promise.all([
      supabase.from("profiles").select("id,display_name,avatar_url,created_at").eq("id", data.studentId).maybeSingle(),
      supabase.from("user_progress").select("*").eq("user_id", data.studentId).maybeSingle(),
      supabase.from("subscriptions").select("*").eq("user_id", data.studentId).maybeSingle(),
      supabase
        .from("teacher_essay_submissions")
        .select("id,status,total_score,c1_score,c2_score,c3_score,c4_score,c5_score,submitted_at,corrected_at,word_count")
        .eq("teacher_id", userId)
        .eq("student_id", data.studentId)
        .order("submitted_at", { ascending: false }),
      supabase
        .from("teacher_sales")
        .select("id,course_id,gross_cents,discount_cents,net_cents,status,created_at")
        .eq("teacher_id", userId)
        .eq("student_id", data.studentId)
        .order("created_at", { ascending: false }),
      supabase
        .from("teacher_certificates_issued")
        .select("id,course_title,final_score,verification_code,status,completed_at,created_at")
        .eq("teacher_id", userId)
        .eq("student_id", data.studentId)
        .order("created_at", { ascending: false }),
      supabase
        .from("xp_events")
        .select("id,source,area,xp,created_at")
        .eq("user_id", data.studentId)
        .order("created_at", { ascending: false })
        .limit(300),
      supabase
        .from("study_tasks")
        .select("id,area,topic,kind,status,duration_minutes,scheduled_date,completed_at")
        .eq("user_id", data.studentId)
        .order("scheduled_date", { ascending: false })
        .limit(100),
      supabase
        .from("class_attendance")
        .select("id,class_id,session_date,status")
        .eq("user_id", data.studentId)
        .in("class_id", classIds.length ? classIds : ["00000000-0000-0000-0000-000000000000"])
        .order("session_date", { ascending: false })
        .limit(60),
      supabase
        .from("teacher_reviews")
        .select("id,rating,comment,created_at")
        .eq("teacher_id", userId)
        .eq("student_id", data.studentId),
    ]);

    // cursos do aluno (via turmas)
    const memberClassIds = new Set((membership ?? []).map((m: any) => m.class_id as string));
    const studentClasses = classList.filter((c) => memberClassIds.has(c.id));
    const courseIds = [...new Set(studentClasses.map((c) => c.course_id).filter(Boolean))] as string[];
    let courses: any[] = [];
    if (courseIds.length) {
      const { data: cs } = await supabase
        .from("courses")
        .select("id,title,subject,level,total_lessons,status")
        .in("id", courseIds);
      courses = cs ?? [];
    }

    // notas de simulados do professor (via exames da turma) - resumo
    const { data: exams } = await supabase
      .from("teacher_exams")
      .select("id,title,status,class_id,passing_score,created_at")
      .eq("teacher_id", userId)
      .order("created_at", { ascending: false })
      .limit(50);

    // gráfico: XP por dia (últimos 30 dias)
    const daily = new Map<string, number>();
    for (let i = 29; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      daily.set(d.toISOString().slice(0, 10), 0);
    }
    for (const e of events ?? []) {
      const day = String(e.created_at).slice(0, 10);
      if (daily.has(day)) daily.set(day, (daily.get(day) ?? 0) + (e.xp ?? 0));
    }
    const xpSeries = [...daily.entries()].map(([date, xp]) => ({ date, xp }));

    // mensagens (thread professor <-> aluno)
    const { data: thread } = await supabase
      .from("teacher_threads")
      .select("id,subject,last_message_at")
      .eq("teacher_id", userId)
      .eq("peer_id", data.studentId)
      .maybeSingle();
    let messages: any[] = [];
    if (thread?.id) {
      const { data: msgs } = await supabase
        .from("teacher_thread_messages")
        .select("id,sender_id,body,created_at")
        .eq("thread_id", thread.id)
        .order("created_at", { ascending: true })
        .limit(200);
      messages = msgs ?? [];
    }

    const emails = await fetchEmails([data.studentId]);

    const scored = (essays ?? []).filter((e: any) => typeof e.total_score === "number");
    const avgScore = scored.length
      ? Math.round(scored.reduce((s: number, e: any) => s + e.total_score, 0) / scored.length)
      : null;
    const minutes = (tasks ?? [])
      .filter((t: any) => t.status === "concluida")
      .reduce((s: number, t: any) => s + (t.duration_minutes ?? 0), 0);

    return {
      profile: {
        id: data.studentId,
        display_name: profile?.display_name ?? null,
        avatar_url: profile?.avatar_url ?? null,
        email: emails.get(data.studentId) ?? null,
        created_at: profile?.created_at ?? null,
      },
      progress: progress ?? null,
      subscription: sub ?? null,
      classes: studentClasses,
      courses,
      exams: exams ?? [],
      essays: essays ?? [],
      sales: sales ?? [],
      certificates: certs ?? [],
      events: events ?? [],
      tasks: tasks ?? [],
      attendance: attendance ?? [],
      reviews: reviews ?? [],
      messages,
      threadId: thread?.id ?? null,
      xpSeries,
      summary: {
        minutes_studied: minutes,
        essays_sent: (essays ?? []).length,
        avg_score: avgScore,
        certificates: (certs ?? []).length,
        revenue_cents: (sales ?? []).reduce((s: number, x: any) => s + (x.net_cents ?? 0), 0),
      },
    };
  });

const MsgInput = z.object({ studentId: z.string().uuid(), body: z.string().trim().min(1).max(4000) });

export const sendCrmMessage = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) => MsgInput.parse(d))
  .handler(async ({ context, data }) => {
    const { supabase, userId } = context;
    await assertCanMessagePeer(supabase, userId, data.studentId);

    const { data: existing } = await supabase
      .from("teacher_threads")
      .select("id")
      .eq("teacher_id", userId)
      .eq("peer_id", data.studentId)
      .maybeSingle();

    let threadId = existing?.id as string | undefined;
    if (!threadId) {
      const { data: created, error } = await supabase
        .from("teacher_threads")
        .insert({ teacher_id: userId, peer_id: data.studentId, peer_kind: "student", subject: "Atendimento" })
        .select("id")
        .single();
      if (error) throw error;
      threadId = created.id as string;
    }

    const { error: mErr } = await supabase
      .from("teacher_thread_messages")
      .insert({ thread_id: threadId, sender_id: userId, body: data.body });
    if (mErr) throw mErr;

    await supabase.from("teacher_threads").update({ last_message_at: new Date().toISOString() }).eq("id", threadId);
    return { ok: true, threadId };
  });
