// Redações do professor - propostas, envios e correção ENEM.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireTeacherRole } from "./teacher-guard.server";

const promptCreateSchema = z.object({
  title: z.string().trim().min(3).max(200),
  theme: z.string().trim().min(3).max(500),
  motivational_text: z.string().max(5000).optional().nullable(),
  criteria: z.string().max(2000).optional().nullable(),
  min_words: z.number().int().min(50).max(2000).default(150),
  max_words: z.number().int().min(50).max(3000).default(400),
  due_at: z.string().nullable().optional(),
  course_id: z.string().uuid().nullable().optional(),
  lesson_id: z.string().uuid().nullable().optional(),
});

const promptUpdateSchema = promptCreateSchema.partial().extend({
  id: z.string().uuid(),
  status: z.enum(["rascunho", "publicado", "arquivado"]).optional(),
});

async function assertPromptOwner(promptId: string, userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("teacher_essay_prompts")
    .select("owner_id")
    .eq("id", promptId)
    .maybeSingle();
  if (error) throw new Response(error.message, { status: 500 });
  if (!data) throw new Response("Proposta não encontrada", { status: 404 });
  if (data.owner_id !== userId) {
    const { data: roles } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);
    const ok = (roles ?? []).some((r) => ["admin", "super_admin"].includes(r.role as string));
    if (!ok) throw new Response("Sem permissão", { status: 403 });
  }
}

export const listMyPrompts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("teacher_essay_prompts")
      .select("*")
      .eq("owner_id", context.userId)
      .order("updated_at", { ascending: false })
      .limit(300);
    if (error) throw new Response(error.message, { status: 500 });

    const ids = (data ?? []).map((p) => p.id);
    const counts: Record<string, { total: number; pending: number; corrected: number }> = {};
    if (ids.length) {
      const { data: subs } = await supabaseAdmin
        .from("teacher_essay_submissions")
        .select("prompt_id, status")
        .in("prompt_id", ids);
      for (const s of subs ?? []) {
        const c = counts[s.prompt_id] ?? (counts[s.prompt_id] = { total: 0, pending: 0, corrected: 0 });
        c.total += 1;
        if (s.status === "corrigida" || s.status === "devolvida") c.corrected += 1;
        else if (s.status === "enviada" || s.status === "em_correcao") c.pending += 1;
      }
    }
    return {
      prompts: (data ?? []).map((p) => ({ ...p, stats: counts[p.id] ?? { total: 0, pending: 0, corrected: 0 } })),
    };
  });

export const getPrompt = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertPromptOwner(data.id, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: prompt, error } = await supabaseAdmin
      .from("teacher_essay_prompts")
      .select("*")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw new Response(error.message, { status: 500 });
    const { data: subs } = await supabaseAdmin
      .from("teacher_essay_submissions")
      .select("*")
      .eq("prompt_id", data.id)
      .order("submitted_at", { ascending: false, nullsFirst: false });
    return { prompt, submissions: subs ?? [] };
  });

export const createPrompt = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) => promptCreateSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("teacher_essay_prompts")
      .insert({
        owner_id: context.userId,
        title: data.title,
        theme: data.theme,
        motivational_text: data.motivational_text ?? null,
        criteria: data.criteria ?? null,
        min_words: data.min_words,
        max_words: data.max_words,
        due_at: data.due_at ?? null,
        course_id: data.course_id ?? null,
        lesson_id: data.lesson_id ?? null,
        status: "rascunho",
      })
      .select()
      .single();
    if (error) throw new Response(error.message, { status: 500 });
    return { prompt: row };
  });

export const updatePrompt = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) => promptUpdateSchema.parse(d))
  .handler(async ({ data, context }) => {
    await assertPromptOwner(data.id, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { id, ...patch } = data;
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(patch)) if (v !== undefined) clean[k] = v;
    const { error } = await supabaseAdmin.from("teacher_essay_prompts").update(clean as never).eq("id", id);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

export const deletePrompt = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertPromptOwner(data.id, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("teacher_essay_prompts").delete().eq("id", data.id);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

// --- Correção ---
const correctSchema = z.object({
  submission_id: z.string().uuid(),
  c1_score: z.number().int().min(0).max(200),
  c2_score: z.number().int().min(0).max(200),
  c3_score: z.number().int().min(0).max(200),
  c4_score: z.number().int().min(0).max(200),
  c5_score: z.number().int().min(0).max(200),
  general_comment: z.string().max(5000).optional().nullable(),
  next_steps: z.string().max(3000).optional().nullable(),
  annotations: z.array(z.object({
    excerpt: z.string(),
    type: z.enum(["positivo", "atencao"]),
    competencia: z.string().optional(),
    comment: z.string(),
  })).max(50).optional().default([]),
  feedback_media_url: z.string().url().optional().nullable(),
  release: z.boolean().default(true),
});

async function assertSubmissionForTeacher(submissionId: string, userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("teacher_essay_submissions")
    .select("teacher_id")
    .eq("id", submissionId)
    .maybeSingle();
  if (error) throw new Response(error.message, { status: 500 });
  if (!data) throw new Response("Redação não encontrada", { status: 404 });
  if (data.teacher_id !== userId) {
    const { data: roles } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", userId);
    const ok = (roles ?? []).some((r) => ["admin", "super_admin"].includes(r.role as string));
    if (!ok) throw new Response("Sem permissão", { status: 403 });
  }
}

export const correctSubmission = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) => correctSchema.parse(d))
  .handler(async ({ data, context }) => {
    await assertSubmissionForTeacher(data.submission_id, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const total = data.c1_score + data.c2_score + data.c3_score + data.c4_score + data.c5_score;
    const { error } = await supabaseAdmin
      .from("teacher_essay_submissions")
      .update({
        c1_score: data.c1_score,
        c2_score: data.c2_score,
        c3_score: data.c3_score,
        c4_score: data.c4_score,
        c5_score: data.c5_score,
        total_score: total,
        general_comment: data.general_comment ?? null,
        next_steps: data.next_steps ?? null,
        annotations: data.annotations ?? [],
        feedback_media_url: data.feedback_media_url ?? null,
        status: data.release ? "devolvida" : "em_correcao",
        corrected_at: data.release ? new Date().toISOString() : null,
      })
      .eq("id", data.submission_id);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true, total_score: total };
  });

// Aluno envia redação
const submitSchema = z.object({
  prompt_id: z.string().uuid(),
  content: z.string().trim().min(10).max(20000),
});

export function assertEssaySubmissionRules(
  prompt: { min_words: number | null; max_words: number | null; due_at: string | null },
  wordCount: number,
  existingStatus: string | null,
  now = Date.now(),
) {
  if (prompt.due_at && new Date(prompt.due_at).getTime() < now) {
    throw new Response("O prazo desta proposta já encerrou.", { status: 400 });
  }
  if (prompt.min_words !== null && wordCount < prompt.min_words) {
    throw new Response(`A redação deve ter pelo menos ${prompt.min_words} palavras.`, { status: 400 });
  }
  if (prompt.max_words !== null && wordCount > prompt.max_words) {
    throw new Response(`A redação deve ter no máximo ${prompt.max_words} palavras.`, { status: 400 });
  }
  if (existingStatus && ["em_correcao", "corrigida", "devolvida"].includes(existingStatus)) {
    throw new Response("Esta redação já foi enviada para correção.", { status: 409 });
  }
}

export const submitEssay = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => submitSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: prompt, error: pErr } = await supabaseAdmin
      .from("teacher_essay_prompts")
      .select("id, owner_id, status, class_id, min_words, max_words, due_at")
      .eq("id", data.prompt_id)
      .maybeSingle();
    if (pErr) throw new Response(pErr.message, { status: 500 });
    if (!prompt || prompt.status !== "publicado") throw new Response("Proposta indisponível", { status: 404 });

    if (prompt.class_id) {
      const { data: membership, error: membershipError } = await supabaseAdmin
        .from("class_members")
        .select("id")
        .eq("class_id", prompt.class_id)
        .eq("user_id", context.userId)
        .maybeSingle();
      if (membershipError) throw new Response(membershipError.message, { status: 500 });
      if (!membership) {
        throw new Response("Você não faz parte da turma desta proposta.", { status: 403 });
      }
    }

    const wordCount = data.content.trim().split(/\s+/).filter(Boolean).length;
    const { data: existing, error: existingError } = await supabaseAdmin
      .from("teacher_essay_submissions")
      .select("status")
      .eq("prompt_id", data.prompt_id)
      .eq("student_id", context.userId)
      .maybeSingle();
    if (existingError) throw new Response(existingError.message, { status: 500 });

    assertEssaySubmissionRules(prompt, wordCount, existing?.status ?? null);

    const { data: row, error } = await supabaseAdmin
      .from("teacher_essay_submissions")
      .upsert(
        {
          prompt_id: data.prompt_id,
          student_id: context.userId,
          teacher_id: prompt.owner_id,
          content: data.content,
          word_count: wordCount,
          status: "enviada",
          submitted_at: new Date().toISOString(),
        },
        { onConflict: "prompt_id,student_id" },
      )
      .select()
      .single();
    if (error) throw new Response(error.message, { status: 500 });
    return { submission: row };
  });

export const listMySubmissions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("teacher_essay_submissions")
      .select("*, prompt:teacher_essay_prompts(id,title,theme)")
      .eq("student_id", context.userId)
      .order("updated_at", { ascending: false });
    if (error) throw new Response(error.message, { status: 500 });
    return { submissions: data ?? [] };
  });
