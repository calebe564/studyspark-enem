// Atividades do professor (vídeos, lives no Google Meet, arquivos e tarefas com entrega).
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireTeacherRole } from "./teacher-guard.server";

const BUCKET = "activities";
const MAX_MB = 500;

function sanitize(name: string): string {
  const dot = name.lastIndexOf(".");
  const ext = dot >= 0 ? name.slice(dot).toLowerCase().replace(/[^a-z0-9.]/g, "") : "";
  const base =
    (dot >= 0 ? name.slice(0, dot) : name)
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60) || "arquivo";
  return `${base}${ext}`;
}

const httpsUrl = z.string().trim().url().max(500).refine((u) => u.startsWith("https://"), "Use um link https://");

// ---------- Professor ----------

export const listTeacherActivities = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const [acts, classes] = await Promise.all([
      supabase.from("teacher_activities").select("*").eq("teacher_id", userId).order("created_at", { ascending: false }),
      supabase.from("classes").select("id, name").eq("owner_id", userId).is("archived_at", null).order("name"),
    ]);
    if (acts.error) throw new Error(acts.error.message);
    const ids = (acts.data ?? []).map((a) => a.id);
    const counts: Record<string, { total: number; pending: number }> = {};
    if (ids.length) {
      const { data: subs } = await supabase.from("activity_submissions").select("activity_id, status").in("activity_id", ids);
      for (const s of subs ?? []) {
        const c = (counts[s.activity_id] ??= { total: 0, pending: 0 });
        c.total++;
        if (s.status === "submitted") c.pending++;
      }
    }
    return { activities: acts.data ?? [], classes: classes.data ?? [], counts };
  });

export const createActivityUploadUrl = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) =>
    z.object({ filename: z.string().min(1).max(180), sizeBytes: z.number().int().positive() }).parse(d),
  )
  .handler(async ({ context, data }) => {
    if (data.sizeBytes > MAX_MB * 1024 * 1024) throw new Error(`Arquivo excede ${MAX_MB}MB`);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const path = `${context.userId}/activities/${Date.now()}-${sanitize(data.filename)}`;
    const { data: signed, error } = await supabaseAdmin.storage.from(BUCKET).createSignedUploadUrl(path);
    if (error || !signed) throw new Error(error?.message ?? "Falha ao preparar envio");
    return { path, token: signed.token, bucket: BUCKET };
  });

const activityInput = z.object({
  id: z.string().uuid().optional(),
  kind: z.enum(["video", "live", "file", "assignment"]),
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(5000).optional().nullable(),
  subject: z.string().trim().max(80).optional().nullable(),
  videoUrl: httpsUrl.optional().nullable(),
  thumbnailUrl: httpsUrl.optional().nullable(),
  durationMinutes: z.number().int().min(1).max(1440).optional().nullable(),
  meetUrl: httpsUrl.optional().nullable(),
  startsAt: z.string().datetime({ offset: true }).optional().nullable(),
  dueAt: z.string().datetime({ offset: true }).optional().nullable(),
  maxScore: z.number().min(0).max(1000).optional().nullable(),
  filePath: z.string().max(400).optional().nullable(),
  fileName: z.string().max(200).optional().nullable(),
  fileMime: z.string().max(120).optional().nullable(),
  fileSize: z.number().int().nonnegative().optional().nullable(),
  audience: z.enum(["classes", "premium", "all"]),
  classIds: z.array(z.string().uuid()).max(50).default([]),
  isPublished: z.boolean().default(true),
});

export const saveActivity = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) => activityInput.parse(d))
  .handler(async ({ context, data }) => {
    const { supabase, userId } = context;
    const desc = data.description?.trim() || null;
    if (data.kind === "video") {
      if (!desc) throw new Error("Vídeos precisam de descrição.");
      if (!data.videoUrl && !data.filePath) throw new Error("Cole o link do vídeo ou envie o arquivo.");
    }
    if (data.kind === "live") {
      if (!data.meetUrl || !/^https:\/\/meet\.google\.com\//.test(data.meetUrl))
        throw new Error("Cole um link válido do Google Meet (https://meet.google.com/...).");
      if (!data.startsAt) throw new Error("Informe data e horário da live.");
    }
    if (data.kind === "file" && !data.filePath) throw new Error("Envie o arquivo.");
    if (data.filePath && !data.filePath.startsWith(`${userId}/`)) throw new Error("Arquivo inválido.");
    if (data.audience === "classes") {
      if (!data.classIds.length) throw new Error("Escolha pelo menos uma turma.");
      const { data: own } = await supabase.from("classes").select("id").eq("owner_id", userId).in("id", data.classIds);
      if ((own ?? []).length !== data.classIds.length) throw new Error("Turma inválida.");
    }
    const row = {
      teacher_id: userId,
      kind: data.kind,
      title: data.title,
      description: desc,
      subject: data.subject || null,
      video_url: data.kind === "video" ? data.videoUrl ?? null : null,
      thumbnail_url: data.thumbnailUrl ?? null,
      duration_minutes: data.durationMinutes ?? null,
      meet_url: data.kind === "live" ? data.meetUrl ?? null : null,
      starts_at: data.kind === "live" ? data.startsAt ?? null : null,
      due_at: data.kind === "assignment" ? data.dueAt ?? null : null,
      max_score: data.kind === "assignment" ? data.maxScore ?? null : null,
      file_path: data.filePath ?? null,
      file_name: data.fileName ?? null,
      file_mime: data.fileMime ?? null,
      file_size: data.fileSize ?? null,
      audience: data.audience,
      class_ids: data.audience === "classes" ? data.classIds : [],
      is_published: data.isPublished,
    };
    if (data.id) {
      const { error } = await supabase.from("teacher_activities").update(row).eq("id", data.id).eq("teacher_id", userId);
      if (error) throw new Error(error.message);
      return { id: data.id };
    }
    const { data: ins, error } = await supabase.from("teacher_activities").insert(row).select("id").single();
    if (error) throw new Error(error.message);
    return { id: ins.id };
  });

export const deleteActivity = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    const { supabase, userId } = context;
    const { data: row } = await supabase.from("teacher_activities").select("file_path").eq("id", data.id).eq("teacher_id", userId).maybeSingle();
    if (!row) throw new Error("Atividade não encontrada.");
    const { error } = await supabase.from("teacher_activities").delete().eq("id", data.id).eq("teacher_id", userId);
    if (error) throw new Error(error.message);
    if (row.file_path) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin.storage.from(BUCKET).remove([row.file_path]);
    }
    return { ok: true };
  });

export const listActivitySubmissions = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) => z.object({ activityId: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    const { supabase } = context;
    const { data: subs, error } = await supabase
      .from("activity_submissions")
      .select("*")
      .eq("activity_id", data.activityId)
      .order("submitted_at", { ascending: false });
    if (error) throw new Error(error.message);
    const ids = [...new Set((subs ?? []).map((s) => s.student_id))];
    const names: Record<string, string> = {};
    if (ids.length) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: profs } = await supabaseAdmin.from("profiles").select("id, display_name").in("id", ids);
      for (const p of profs ?? []) names[p.id] = p.display_name ?? "Aluno";
    }
    return { submissions: (subs ?? []).map((s) => ({ ...s, student_name: names[s.student_id] ?? "Aluno" })) };
  });

export const gradeSubmission = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) =>
    z.object({
      submissionId: z.string().uuid(),
      score: z.number().min(0).max(1000).nullable(),
      feedback: z.string().trim().max(5000).nullable(),
    }).parse(d),
  )
  .handler(async ({ context, data }) => {
    // RLS garante que o professor só lê entregas das próprias atividades.
    const { data: sub } = await context.supabase.from("activity_submissions").select("id").eq("id", data.submissionId).maybeSingle();
    if (!sub) throw new Error("Entrega não encontrada.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("activity_submissions")
      .update({ score: data.score, feedback: data.feedback, status: "graded", graded_at: new Date().toISOString() })
      .eq("id", data.submissionId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ---------- Aluno ----------

export const listMyActivities = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: acts, error } = await supabase
      .from("teacher_activities")
      .select("*")
      .eq("is_published", true)
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    const teacherIds = [...new Set((acts ?? []).map((a) => a.teacher_id))];
    const teachers: Record<string, string> = {};
    if (teacherIds.length) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: profs } = await supabaseAdmin.from("profiles").select("id, display_name").in("id", teacherIds);
      for (const p of profs ?? []) teachers[p.id] = p.display_name ?? "Professor";
    }
    const { data: subs } = await supabase.from("activity_submissions").select("*").eq("student_id", userId);
    const mine: Record<string, unknown> = {};
    for (const s of subs ?? []) mine[s.activity_id] = s;
    return {
      activities: (acts ?? []).map((a) => ({ ...a, teacher_name: teachers[a.teacher_id] ?? "Professor" })),
      submissions: mine as Record<string, NonNullable<typeof subs>[number]>,
    };
  });

export const getActivityFileUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ activityId: z.string().uuid(), submissionId: z.string().uuid().optional() }).parse(d),
  )
  .handler(async ({ context, data }) => {
    let path: string | null = null;
    if (data.submissionId) {
      const { data: s } = await context.supabase.from("activity_submissions").select("file_path").eq("id", data.submissionId).maybeSingle();
      path = s?.file_path ?? null;
    } else {
      const { data: a } = await context.supabase.from("teacher_activities").select("file_path").eq("id", data.activityId).maybeSingle();
      path = a?.file_path ?? null;
    }
    if (!path) throw new Error("Arquivo não disponível.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: signed, error } = await supabaseAdmin.storage.from(BUCKET).createSignedUrl(path, 60 * 60);
    if (error || !signed) throw new Error("Falha ao abrir arquivo.");
    return { url: signed.signedUrl };
  });

async function loadAssignment(supabase: any, activityId: string) {
  const { data: a } = await supabase.from("teacher_activities").select("id, kind").eq("id", activityId).maybeSingle();
  if (!a || a.kind !== "assignment") throw new Error("Tarefa não encontrada.");
  return a;
}

export const createSubmissionUploadUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ activityId: z.string().uuid(), filename: z.string().min(1).max(180), sizeBytes: z.number().int().positive() }).parse(d),
  )
  .handler(async ({ context, data }) => {
    await loadAssignment(context.supabase, data.activityId);
    if (data.sizeBytes > 50 * 1024 * 1024) throw new Error("Arquivo excede 50MB");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const path = `submissions/${data.activityId}/${context.userId}/${Date.now()}-${sanitize(data.filename)}`;
    const { data: signed, error } = await supabaseAdmin.storage.from(BUCKET).createSignedUploadUrl(path);
    if (error || !signed) throw new Error("Falha ao preparar envio");
    return { path, token: signed.token, bucket: BUCKET };
  });

export const submitAssignment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      activityId: z.string().uuid(),
      content: z.string().trim().max(10000).optional().nullable(),
      filePath: z.string().max(400).optional().nullable(),
      fileName: z.string().max(200).optional().nullable(),
    }).parse(d),
  )
  .handler(async ({ context, data }) => {
    const { supabase, userId } = context;
    await loadAssignment(supabase, data.activityId);
    if (!data.content && !data.filePath) throw new Error("Escreva sua resposta ou anexe um arquivo.");
    if (data.filePath && !data.filePath.startsWith(`submissions/${data.activityId}/${userId}/`)) throw new Error("Arquivo inválido.");
    const { data: existing } = await supabase.from("activity_submissions").select("status").eq("activity_id", data.activityId).eq("student_id", userId).maybeSingle();
    if (existing?.status === "graded") throw new Error("Esta tarefa já foi corrigida.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("activity_submissions").upsert(
      {
        activity_id: data.activityId,
        student_id: userId,
        content: data.content || null,
        file_path: data.filePath ?? null,
        file_name: data.fileName ?? null,
        status: "submitted",
        submitted_at: new Date().toISOString(),
      },
      { onConflict: "activity_id,student_id" },
    );
    if (error) throw new Error(error.message);
    return { ok: true };
  });
