// Server functions do módulo profissional de Turmas.
// CRUD completo, arquivamento, duplicação, alunos, simulados, redações,
// frequência, ranking e chat da turma. Tudo persistido no banco.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  assertCanManage,
  assertCanRead,
  emailsByIds,
  findUserIdByEmail,
  isStaff,
  newInviteCode,
  profilesByIds,
} from "@/lib/classes-manage.server";

const idInput = z.object({ class_id: z.string().uuid() });

// ---------------- Listagem com filtros ----------------

export const listClassesAdvanced = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        search: z.string().trim().max(120).optional(),
        status: z.enum(["all", "ativa", "arquivada"]).default("all"),
        course_id: z.string().optional(),
        sort: z.enum(["recent", "oldest", "name", "students"]).default("recent"),
      })
      .parse(d ?? {}),
  )
  .handler(async ({ data, context }) => {
    const staff = await isStaff(context.userId);
    let q = supabaseAdmin.from("classes").select("*");
    if (!staff) q = q.eq("owner_id", context.userId);
    if (data.status === "ativa") q = q.is("archived_at", null);
    if (data.status === "arquivada") q = q.not("archived_at", "is", null);
    if (data.course_id && data.course_id !== "all") {
      q = data.course_id === "none" ? q.is("course_id", null) : q.eq("course_id", data.course_id);
    }
    if (data.search) q = q.ilike("name", `%${data.search}%`);
    const { data: rows, error } = await q.order("created_at", { ascending: false });
    if (error) {
      console.error("[server-fn] db error", error);
      throw new Response("Operação falhou. Tente novamente.", { status: 500 });
    }

    const ids = (rows ?? []).map((c) => c.id as string);
    const counts = new Map<string, number>();
    if (ids.length) {
      const { data: members } = await supabaseAdmin
        .from("class_members")
        .select("class_id, role")
        .in("class_id", ids);
      members?.forEach((m) => {
        if (m.role === "student") {
          counts.set(m.class_id as string, (counts.get(m.class_id as string) ?? 0) + 1);
        }
      });
    }

    const courseIds = Array.from(
      new Set((rows ?? []).map((c) => c.course_id as string | null).filter(Boolean) as string[]),
    );
    const courseTitles = new Map<string, string>();
    if (courseIds.length) {
      const { data: courses } = await supabaseAdmin
        .from("courses")
        .select("id, title")
        .in("id", courseIds);
      courses?.forEach((c) => courseTitles.set(c.id as string, c.title as string));
    }

    const ownerIds = Array.from(new Set((rows ?? []).map((c) => c.owner_id as string)));
    const owners = await profilesByIds(ownerIds);

    const list = (rows ?? []).map((c) => ({
      id: c.id as string,
      name: c.name as string,
      description: (c.description as string | null) ?? null,
      subject: (c.subject as string | null) ?? null,
      invite_code: c.invite_code as string,
      course_id: (c.course_id as string | null) ?? null,
      course_title: c.course_id ? courseTitles.get(c.course_id as string) ?? null : null,
      owner_id: c.owner_id as string,
      owner_name: owners.get(c.owner_id as string)?.display_name ?? null,
      created_at: c.created_at as string,
      archived_at: (c.archived_at as string | null) ?? null,
      is_active: c.is_active as boolean,
      plan_slug: (c.plan_slug as string | null) ?? null,
      max_students: (c.max_students as number | null) ?? null,
      student_count: counts.get(c.id as string) ?? 0,
    }));

    list.sort((a, b) => {
      if (data.sort === "name") return a.name.localeCompare(b.name, "pt-BR");
      if (data.sort === "students") return b.student_count - a.student_count;
      if (data.sort === "oldest") return a.created_at.localeCompare(b.created_at);
      return b.created_at.localeCompare(a.created_at);
    });

    return { classes: list };
  });

// ---------------- Arquivar / Duplicar / Excluir ----------------

export const setClassArchived = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => idInput.extend({ archived: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertCanManage(context.userId, data.class_id);
    const { error } = await supabaseAdmin
      .from("classes")
      .update({
        archived_at: data.archived ? new Date().toISOString() : null,
        is_active: !data.archived,
      })
      .eq("id", data.class_id);
    if (error) {
      console.error("[server-fn] db error", error);
      throw new Response("Operação falhou. Tente novamente.", { status: 500 });
    }
    return { ok: true };
  });

export const duplicateClass = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    idInput.extend({ copy_members: z.boolean().default(false) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const cls = await assertCanManage(context.userId, data.class_id);
    const code = await newInviteCode();
    const { data: created, error } = await supabaseAdmin
      .from("classes")
      .insert({
        owner_id: context.userId,
        name: `${cls.name} (cópia)`.slice(0, 120),
        description: cls.description,
        subject: cls.subject,
        plan_slug: cls.plan_slug,
        max_students: cls.max_students,
        course_id: cls.course_id,
        lesson_id: cls.lesson_id,
        invite_code: code,
      })
      .select("id")
      .single();
    if (error) {
      console.error("[server-fn] db error", error);
      throw new Response("Não foi possível duplicar a turma.", { status: 500 });
    }
    if (data.copy_members) {
      const { data: members } = await supabaseAdmin
        .from("class_members")
        .select("user_id, role")
        .eq("class_id", data.class_id)
        .eq("role", "student");
      if (members?.length) {
        await supabaseAdmin.from("class_members").upsert(
          members.map((m) => ({
            class_id: created.id as string,
            user_id: m.user_id as string,
            role: "student" as const,
            joined_via: "manual" as const,
          })),
          { onConflict: "class_id,user_id", ignoreDuplicates: true },
        );
      }
    }
    return { class_id: created.id as string };
  });

export const deleteClass = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => idInput.parse(d))
  .handler(async ({ data, context }) => {
    await assertCanManage(context.userId, data.class_id);
    const { error } = await supabaseAdmin.from("classes").delete().eq("id", data.class_id);
    if (error) {
      console.error("[server-fn] db error", error);
      throw new Response("Operação falhou. Tente novamente.", { status: 500 });
    }
    return { ok: true };
  });

// ---------------- Visão geral ----------------

export const getClassOverview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => idInput.parse(d))
  .handler(async ({ data, context }) => {
    const { cls, canManage } = await assertCanRead(context.userId, data.class_id);
    const [{ data: members }, { data: exams }, { data: prompts }, { data: att }, { count: msgCount }] =
      await Promise.all([
        supabaseAdmin.from("class_members").select("user_id, role").eq("class_id", data.class_id),
        supabaseAdmin.from("teacher_exams").select("id, status").eq("class_id", data.class_id),
        supabaseAdmin.from("teacher_essay_prompts").select("id").eq("class_id", data.class_id),
        supabaseAdmin.from("class_attendance").select("status").eq("class_id", data.class_id),
        supabaseAdmin
          .from("class_messages")
          .select("id", { count: "exact", head: true })
          .eq("class_id", data.class_id),
      ]);

    const students = (members ?? []).filter((m) => m.role === "student");
    const present = (att ?? []).filter((a) => a.status === "presente" || a.status === "atraso").length;
    const totalAtt = (att ?? []).length;

    const ownerProfile = await profilesByIds([cls.owner_id as string]);
    const courseTitle = cls.course_id
      ? (
          await supabaseAdmin
            .from("courses")
            .select("title")
            .eq("id", cls.course_id as string)
            .maybeSingle()
        ).data?.title ?? null
      : null;

    return {
      canManage,
      class: {
        id: cls.id as string,
        name: cls.name as string,
        description: (cls.description as string | null) ?? null,
        subject: (cls.subject as string | null) ?? null,
        invite_code: cls.invite_code as string,
        plan_slug: (cls.plan_slug as string | null) ?? null,
        max_students: (cls.max_students as number | null) ?? null,
        course_id: (cls.course_id as string | null) ?? null,
        lesson_id: (cls.lesson_id as string | null) ?? null,
        course_title: courseTitle,
        owner_id: cls.owner_id as string,
        owner_name: ownerProfile.get(cls.owner_id as string)?.display_name ?? null,
        created_at: cls.created_at as string,
        archived_at: (cls.archived_at as string | null) ?? null,
        is_active: cls.is_active as boolean,
      },
      stats: {
        students: students.length,
        staff: (members ?? []).length - students.length,
        exams: (exams ?? []).length,
        exams_published: (exams ?? []).filter((e) => e.status === "publicado").length,
        essay_prompts: (prompts ?? []).length,
        attendance_rate: totalAtt ? Math.round((present / totalAtt) * 100) : null,
        messages: msgCount ?? 0,
      },
    };
  });

// ---------------- Alunos ----------------

export const listClassStudents = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => idInput.parse(d))
  .handler(async ({ data, context }) => {
    const { canManage } = await assertCanRead(context.userId, data.class_id);
    const { data: members } = await supabaseAdmin
      .from("class_members")
      .select("*")
      .eq("class_id", data.class_id)
      .order("joined_at", { ascending: true });
    const ids = (members ?? []).map((m) => m.user_id as string);
    const [profiles, emails] = await Promise.all([
      profilesByIds(ids),
      canManage ? emailsByIds(ids) : Promise.resolve(new Map<string, string | null>()),
    ]);
    return {
      canManage,
      members: (members ?? []).map((m) => ({
        id: m.id as string,
        user_id: m.user_id as string,
        role: m.role as "teacher" | "assistant" | "student",
        joined_via: m.joined_via as string,
        joined_at: m.joined_at as string,
        display_name: profiles.get(m.user_id as string)?.display_name ?? null,
        avatar_url: profiles.get(m.user_id as string)?.avatar_url ?? null,
        email: emails.get(m.user_id as string) ?? null,
      })),
    };
  });

export const addStudentByEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    idInput.extend({ email: z.string().trim().email() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertCanManage(context.userId, data.class_id);
    const uid = await findUserIdByEmail(data.email);
    if (!uid) throw new Response("Nenhum usuário cadastrado com este e-mail.", { status: 404 });
    const { data: clsRow } = await supabaseAdmin
      .from("classes")
      .select("max_students")
      .eq("id", data.class_id)
      .maybeSingle();
    const maxStudents = (clsRow?.max_students as number | null) ?? null;
    if (maxStudents) {
      const { data: existing } = await supabaseAdmin
        .from("class_members")
        .select("id")
        .eq("class_id", data.class_id)
        .eq("user_id", uid)
        .maybeSingle();
      if (!existing) {
        const { count } = await supabaseAdmin
          .from("class_members")
          .select("id", { count: "exact", head: true })
          .eq("class_id", data.class_id)
          .eq("role", "student");
        if ((count ?? 0) >= maxStudents) {
          throw new Response("Esta turma já atingiu o limite de alunos.", { status: 409 });
        }
      }
    }
    const { error } = await supabaseAdmin.from("class_members").upsert(
      {
        class_id: data.class_id,
        user_id: uid,
        role: "student" as const,
        joined_via: "manual" as const,
      },
      { onConflict: "class_id,user_id", ignoreDuplicates: true },
    );
    if (error) {
      console.error("[server-fn] db error", error);
      throw new Response("Não foi possível adicionar o aluno.", { status: 500 });
    }
    return { ok: true, user_id: uid };
  });

// ---------------- Simulados ----------------

export const listClassExams = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => idInput.parse(d))
  .handler(async ({ data, context }) => {
    await assertCanRead(context.userId, data.class_id);
    const { data: linked } = await supabaseAdmin
      .from("teacher_exams")
      .select("id, title, status, duration_minutes, opens_at, closes_at, created_at")
      .eq("class_id", data.class_id)
      .order("created_at", { ascending: false });
    const { data: available } = await supabaseAdmin
      .from("teacher_exams")
      .select("id, title, status")
      .eq("teacher_id", context.userId)
      .is("class_id", null)
      .order("created_at", { ascending: false })
      .limit(50);
    return { exams: linked ?? [], available: available ?? [] };
  });

export const createClassExam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    idInput
      .extend({
        title: z.string().trim().min(3).max(160),
        duration_minutes: z.number().int().min(5).max(600).default(60),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const cls = await assertCanManage(context.userId, data.class_id);
    const { data: row, error } = await supabaseAdmin
      .from("teacher_exams")
      .insert({
        teacher_id: context.userId,
        class_id: data.class_id,
        course_id: (cls.course_id as string | null) ?? null,
        title: data.title,
        duration_minutes: data.duration_minutes,
        status: "rascunho",
      })
      .select("id")
      .single();
    if (error) {
      console.error("[server-fn] db error", error);
      throw new Response("Não foi possível criar o simulado.", { status: 500 });
    }
    return { exam_id: row.id as string };
  });

export const setExamClass = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({ exam_id: z.string().uuid(), class_id: z.string().uuid().nullable() })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    if (data.class_id) await assertCanManage(context.userId, data.class_id);
    const { data: exam } = await supabaseAdmin
      .from("teacher_exams")
      .select("teacher_id")
      .eq("id", data.exam_id)
      .maybeSingle();
    if (!exam) throw new Response("Simulado não encontrado", { status: 404 });
    if (exam.teacher_id !== context.userId && !(await isStaff(context.userId))) {
      throw new Response("Sem permissão", { status: 403 });
    }
    const { error } = await supabaseAdmin
      .from("teacher_exams")
      .update({ class_id: data.class_id })
      .eq("id", data.exam_id);
    if (error) {
      console.error("[server-fn] db error", error);
      throw new Response("Operação falhou. Tente novamente.", { status: 500 });
    }
    return { ok: true };
  });

// ---------------- Redações ----------------

export const listClassEssays = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => idInput.parse(d))
  .handler(async ({ data, context }) => {
    await assertCanRead(context.userId, data.class_id);
    const { data: prompts } = await supabaseAdmin
      .from("teacher_essay_prompts")
      .select("id, title, theme, status, due_at, created_at")
      .eq("class_id", data.class_id)
      .order("created_at", { ascending: false });
    const promptIds = (prompts ?? []).map((p) => p.id as string);
    let subs: Array<Record<string, unknown>> = [];
    if (promptIds.length) {
      const { data: rows } = await supabaseAdmin
        .from("teacher_essay_submissions")
        .select("id, prompt_id, student_id, status, total_score, submitted_at, corrected_at")
        .in("prompt_id", promptIds)
        .order("submitted_at", { ascending: false });
      subs = rows ?? [];
    }
    const names = await profilesByIds(
      Array.from(new Set(subs.map((s) => s.student_id as string))),
    );
    return {
      prompts: prompts ?? [],
      submissions: subs.map((s) => ({
        id: s.id as string,
        prompt_id: s.prompt_id as string,
        student_id: s.student_id as string,
        student_name: names.get(s.student_id as string)?.display_name ?? null,
        status: s.status as string,
        total_score: (s.total_score as number | null) ?? null,
        submitted_at: (s.submitted_at as string | null) ?? null,
        corrected_at: (s.corrected_at as string | null) ?? null,
      })),
    };
  });

export const createClassEssayPrompt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    idInput
      .extend({
        title: z.string().trim().min(3).max(160),
        theme: z.string().trim().min(3).max(400),
        due_at: z.string().datetime().nullable().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const cls = await assertCanManage(context.userId, data.class_id);
    const { data: row, error } = await supabaseAdmin
      .from("teacher_essay_prompts")
      .insert({
        owner_id: context.userId,
        class_id: data.class_id,
        course_id: (cls.course_id as string | null) ?? null,
        title: data.title,
        theme: data.theme,
        due_at: data.due_at ?? null,
        status: "publicado",
      })
      .select("id")
      .single();
    if (error) {
      console.error("[server-fn] db error", error);
      throw new Response("Não foi possível criar o tema.", { status: 500 });
    }
    return { prompt_id: row.id as string };
  });

// ---------------- Frequência ----------------

export const listClassAttendance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    idInput.extend({ session_date: z.string().min(10).max(10) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { canManage } = await assertCanRead(context.userId, data.class_id);
    const { data: today } = await supabaseAdmin
      .from("class_attendance")
      .select("user_id, status, note")
      .eq("class_id", data.class_id)
      .eq("session_date", data.session_date);
    const { data: all } = await supabaseAdmin
      .from("class_attendance")
      .select("user_id, status")
      .eq("class_id", data.class_id);
    const totals = new Map<string, { present: number; absent: number; total: number }>();
    (all ?? []).forEach((r) => {
      const key = r.user_id as string;
      const cur = totals.get(key) ?? { present: 0, absent: 0, total: 0 };
      cur.total += 1;
      if (r.status === "presente" || r.status === "atraso") cur.present += 1;
      else cur.absent += 1;
      totals.set(key, cur);
    });
    return {
      canManage,
      day: (today ?? []).map((r) => ({
        user_id: r.user_id as string,
        status: r.status as string,
        note: (r.note as string | null) ?? null,
      })),
      totals: Array.from(totals.entries()).map(([user_id, v]) => ({ user_id, ...v })),
    };
  });

export const setAttendance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    idInput
      .extend({
        user_id: z.string().uuid(),
        session_date: z.string().min(10).max(10),
        status: z.enum(["presente", "falta", "atraso", "justificada"]),
        note: z.string().trim().max(300).nullable().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertCanManage(context.userId, data.class_id);
    const { error } = await supabaseAdmin.from("class_attendance").upsert(
      {
        class_id: data.class_id,
        user_id: data.user_id,
        session_date: data.session_date,
        status: data.status,
        note: data.note ?? null,
        recorded_by: context.userId,
      },
      { onConflict: "class_id,user_id,session_date" },
    );
    if (error) {
      console.error("[server-fn] db error", error);
      throw new Response("Não foi possível registrar a presença.", { status: 500 });
    }
    return { ok: true };
  });

// ---------------- Ranking ----------------

export const getClassRanking = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => idInput.parse(d))
  .handler(async ({ data, context }) => {
    await assertCanRead(context.userId, data.class_id);
    const { data: members } = await supabaseAdmin
      .from("class_members")
      .select("user_id, role")
      .eq("class_id", data.class_id)
      .eq("role", "student");
    const ids = (members ?? []).map((m) => m.user_id as string);
    if (!ids.length) return { ranking: [] };
    const [{ data: progress }, { data: essays }, profiles] = await Promise.all([
      supabaseAdmin
        .from("user_progress")
        .select("user_id, xp_total, level, streak_days")
        .in("user_id", ids),
      supabaseAdmin
        .from("teacher_essay_submissions")
        .select("student_id, total_score")
        .in("student_id", ids)
        .not("total_score", "is", null),
      profilesByIds(ids),
    ]);
    const essayAvg = new Map<string, { sum: number; n: number }>();
    (essays ?? []).forEach((e) => {
      const k = e.student_id as string;
      const cur = essayAvg.get(k) ?? { sum: 0, n: 0 };
      cur.sum += (e.total_score as number) ?? 0;
      cur.n += 1;
      essayAvg.set(k, cur);
    });
    const byId = new Map((progress ?? []).map((p) => [p.user_id as string, p]));
    const ranking = ids
      .map((id) => {
        const p = byId.get(id);
        const avg = essayAvg.get(id);
        return {
          user_id: id,
          display_name: profiles.get(id)?.display_name ?? null,
          avatar_url: profiles.get(id)?.avatar_url ?? null,
          xp_total: (p?.xp_total as number | undefined) ?? 0,
          level: (p?.level as number | undefined) ?? 1,
          streak_days: (p?.streak_days as number | undefined) ?? 0,
          essay_avg: avg ? Math.round(avg.sum / avg.n) : null,
        };
      })
      .sort((a, b) => b.xp_total - a.xp_total);
    return { ranking };
  });

// ---------------- Chat da turma ----------------

export const listClassMessages = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => idInput.parse(d))
  .handler(async ({ data, context }) => {
    await assertCanRead(context.userId, data.class_id);
    const { data: rows } = await supabaseAdmin
      .from("class_messages")
      .select("*")
      .eq("class_id", data.class_id)
      .order("created_at", { ascending: true })
      .limit(300);
    const profiles = await profilesByIds(
      Array.from(new Set((rows ?? []).map((r) => r.user_id as string))),
    );
    return {
      me: context.userId,
      messages: (rows ?? []).map((r) => ({
        id: r.id as string,
        user_id: r.user_id as string,
        body: r.body as string,
        created_at: r.created_at as string,
        display_name: profiles.get(r.user_id as string)?.display_name ?? null,
        avatar_url: profiles.get(r.user_id as string)?.avatar_url ?? null,
      })),
    };
  });

export const sendClassMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    idInput.extend({ body: z.string().trim().min(1).max(4000) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertCanRead(context.userId, data.class_id);
    const { error } = await supabaseAdmin.from("class_messages").insert({
      class_id: data.class_id,
      user_id: context.userId,
      body: data.body,
    });
    if (error) {
      console.error("[server-fn] db error", error);
      throw new Response("Não foi possível enviar a mensagem.", { status: 500 });
    }
    return { ok: true };
  });

export const deleteClassMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ message_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: msg } = await supabaseAdmin
      .from("class_messages")
      .select("user_id, class_id")
      .eq("id", data.message_id)
      .maybeSingle();
    if (!msg) return { ok: true };
    if (msg.user_id !== context.userId) {
      await assertCanManage(context.userId, msg.class_id as string);
    }
    await supabaseAdmin.from("class_messages").delete().eq("id", data.message_id);
    return { ok: true };
  });
