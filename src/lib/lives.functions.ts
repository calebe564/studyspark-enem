// Server functions para o sistema de Lives (aulas ao vivo + replay).
// CRUD de aulas, signed URLs para upload/leitura de gravações, e IA pós-aula
// (transcrição via áudio + resumo + flashcards) usando Lovable AI Gateway.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type LessonStatus = "scheduled" | "live" | "ended" | "cancelled";

export type LessonLive = {
  id: string;
  class_id: string | null;
  owner_id: string;
  title: string;
  description: string | null;
  subject: string | null;
  scheduled_at: string;
  started_at: string | null;
  ended_at: string | null;
  status: LessonStatus;
  meeting_url: string | null;
  duration_minutes: number | null;
  recording_path: string | null;
  recording_mime: string | null;
  recording_size: number | null;
  transcript: string | null;
  summary: string | null;
  flashcards: Array<{ q: string; a: string }>;
  ai_processed_at: string | null;
  is_public: boolean;
  created_at: string;
  updated_at: string;
};

const BUCKET = "lesson-recordings";

// -------- CRUD --------

const createSchema = z.object({
  title: z.string().trim().min(2).max(140),
  description: z.string().trim().max(4000).optional().nullable(),
  subject: z.string().trim().max(80).optional().nullable(),
  class_id: z.string().uuid().nullable().optional(),
  scheduled_at: z.string().datetime().optional(),
  is_public: z.boolean().optional(),
  meeting_url: z.string().trim().url().max(2048).optional().nullable(),
});

export const createLesson = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => createSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: row, error } = await supabase
      .from("lessons_live")
      .insert({
        owner_id: userId,
        title: data.title,
        description: data.description ?? null,
        subject: data.subject ?? null,
        class_id: data.class_id ?? null,
        scheduled_at: data.scheduled_at ?? new Date().toISOString(),
        is_public: data.is_public ?? false,
        meeting_url: data.meeting_url ?? null,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return row as unknown as LessonLive;
  });

const updateSchema = z.object({
  id: z.string().uuid(),
  patch: z
    .object({
      title: z.string().trim().min(2).max(140).optional(),
      description: z.string().trim().max(4000).nullable().optional(),
      subject: z.string().trim().max(80).nullable().optional(),
      class_id: z.string().uuid().nullable().optional(),
      scheduled_at: z.string().datetime().optional(),
      status: z.enum(["scheduled", "live", "ended", "cancelled"]).optional(),
      is_public: z.boolean().optional(),
      started_at: z.string().datetime().nullable().optional(),
      ended_at: z.string().datetime().nullable().optional(),
      meeting_url: z.string().trim().url().max(2048).nullable().optional(),
      duration_minutes: z.number().int().min(5).max(600).nullable().optional(),
    })
    .refine((v) => Object.keys(v).length > 0, "Nada para atualizar"),
});

export const updateLesson = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => updateSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: row, error } = await supabase
      .from("lessons_live")
      .update(data.patch)
      .eq("id", data.id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return row as unknown as LessonLive;
  });

export const deleteLesson = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { error } = await supabase.from("lessons_live").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const listLessons = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        class_id: z.string().uuid().nullable().optional(),
        mine: z.boolean().optional(), // só as que sou dono
        scope: z.enum(["all", "upcoming", "live", "ended"]).optional(),
      })
      .parse(d ?? {}),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    let q = supabase.from("lessons_live").select("*").order("scheduled_at", { ascending: false });
    if (data.class_id) q = q.eq("class_id", data.class_id);
    if (data.mine) q = q.eq("owner_id", userId);
    if (data.scope === "upcoming") q = q.in("status", ["scheduled", "live"]);
    if (data.scope === "live") q = q.eq("status", "live");
    if (data.scope === "ended") q = q.eq("status", "ended");
    const { data: rows, error } = await q.limit(200);
    if (error) throw new Error(error.message);
    return (rows ?? []) as unknown as LessonLive[];
  });

export const getLesson = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: row, error } = await supabase
      .from("lessons_live")
      .select("*")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) throw new Error("Aula não encontrada");

    // Signed URL para a gravação se existir
    let recording_url: string | null = null;
    let recording_error: string | null = null;
    if (row.recording_path) {
      const { data: signed, error: signError } = await supabase.storage
        .from(BUCKET)
        .createSignedUrl(row.recording_path, 60 * 60);
      if (signError) {
        recording_error =
          "Não foi possível carregar a gravação (sem permissão de acesso ou arquivo indisponível).";
      } else {
        recording_url = signed?.signedUrl ?? null;
      }
    }
    return { lesson: row as unknown as LessonLive, recording_url, recording_error };
  });

// -------- Live controls --------

export const startLive = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { error } = await supabase
      .from("lessons_live")
      .update({ status: "live", started_at: new Date().toISOString() })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const endLive = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { error } = await supabase
      .from("lessons_live")
      .update({ status: "ended", ended_at: new Date().toISOString() })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// -------- Upload (signed URL para PUT direto no storage) --------

export const getRecordingUploadUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        lesson_id: z.string().uuid(),
        filename: z
          .string()
          .trim()
          .min(1)
          .max(200)
          .regex(/^[a-zA-Z0-9._-]+$/, "Nome de arquivo inválido"),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    // Verifica que é dono
    const { data: lesson, error: lerr } = await supabase
      .from("lessons_live")
      .select("id, owner_id")
      .eq("id", data.lesson_id)
      .maybeSingle();
    if (lerr) throw new Error(lerr.message);
    if (!lesson || lesson.owner_id !== userId) throw new Error("Sem permissão");

    const path = `${data.lesson_id}/${Date.now()}-${data.filename}`;
    const { data: signed, error } = await supabase.storage.from(BUCKET).createSignedUploadUrl(path);
    if (error) throw new Error(error.message);
    return { path, token: signed.token, signedUrl: signed.signedUrl };
  });

export const finalizeRecording = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        lesson_id: z.string().uuid(),
        recording_path: z.string().min(1).max(500),
        recording_mime: z.string().min(1).max(100).optional(),
        recording_size: z.number().int().nonnegative().optional(),
        mark_ended: z.boolean().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const patch: {
      recording_path: string;
      recording_mime: string | null;
      recording_size: number | null;
      status?: LessonStatus;
      ended_at?: string;
    } = {
      recording_path: data.recording_path,
      recording_mime: data.recording_mime ?? null,
      recording_size: data.recording_size ?? null,
    };
    if (data.mark_ended) {
      patch.status = "ended";
      patch.ended_at = new Date().toISOString();
    }
    const { error } = await supabase.from("lessons_live").update(patch).eq("id", data.lesson_id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// -------- IA pós-aula (resumo + flashcards) --------
// Aceita transcrição em texto OU tenta transcrever áudio do recording_path.
// Para arquivos grandes / sem áudio extraível, o caller deve enviar transcript.

const aiSchema = z.object({
  lesson_id: z.string().uuid(),
  transcript: z.string().trim().min(20).max(60_000).optional(),
});

type AiResult = { summary: string; flashcards: Array<{ q: string; a: string }> };

export const generateLessonAi = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => aiSchema.parse(d))
  .handler(async ({ data, context }): Promise<AiResult & { transcript: string }> => {
    const { supabase, userId } = context;

    const { data: lesson, error: lerr } = await supabase
      .from("lessons_live")
      .select("id, owner_id, title, recording_path")
      .eq("id", data.lesson_id)
      .maybeSingle();
    if (lerr) throw new Error(lerr.message);
    if (!lesson) throw new Error("Aula não encontrada");
    if (lesson.owner_id !== userId) throw new Error("Apenas o dono pode processar a aula");
    {
      const { enforceAiCooldown } = await import("./ai-cooldown.server");
      await enforceAiCooldown(userId, `lesson_ai:${lesson.id}`, 60);
    }

    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("LOVABLE_API_KEY ausente");

    let transcript = data.transcript?.trim() ?? "";

    // Se sem transcript e tem áudio, tenta enviar à IA multimodal.
    if (!transcript && lesson.recording_path) {
      const { data: signed } = await supabase.storage
        .from(BUCKET)
        .createSignedUrl(lesson.recording_path, 60 * 10);
      const url = signed?.signedUrl;
      if (url) {
        const resp = await fetch(url);
        const buf = new Uint8Array(await resp.arrayBuffer());
        if (buf.byteLength > 18 * 1024 * 1024) {
          throw new Error(
            "Arquivo muito grande para transcrição automática (máx ~18MB). Cole a transcrição manualmente.",
          );
        }
        const b64 = btoa(String.fromCharCode(...buf));
        const mime =
          (lesson.recording_path.endsWith(".mp3") && "audio/mpeg") ||
          (lesson.recording_path.endsWith(".wav") && "audio/wav") ||
          (lesson.recording_path.endsWith(".m4a") && "audio/mp4") ||
          (lesson.recording_path.endsWith(".webm") && "audio/webm") ||
          "audio/mpeg";

        const tResp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
          method: "POST",
          headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            model: "google/gemini-2.5-flash",
            messages: [
              {
                role: "user",
                content: [
                  {
                    type: "text",
                    text: "Transcreva integralmente este áudio em português do Brasil. Retorne apenas o texto transcrito, sem comentários.",
                  },
                  { type: "image_url", image_url: { url: `data:${mime};base64,${b64}` } },
                ],
              },
            ],
          }),
        });
        if (!tResp.ok) {
          const t = await tResp.text();
          throw new Error(`Falha ao transcrever áudio (${tResp.status}): ${t.slice(0, 200)}`);
        }
        const tJson = await tResp.json();
        transcript = (tJson.choices?.[0]?.message?.content ?? "").toString().trim();
      }
    }

    if (!transcript) {
      throw new Error("Sem transcrição. Envie uma gravação ou cole o texto da aula.");
    }

    // Resumo + flashcards via tool calling
    const aiResp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          {
            role: "system",
            content:
              "Você é um mentor de ENEM. Resuma a aula em markdown (visão geral, tópicos-chave, fórmulas, dicas) e gere flashcards de revisão (pergunta curta e resposta direta).",
          },
          {
            role: "user",
            content: `Título: ${lesson.title}\n\nTranscrição:\n${transcript.slice(0, 50_000)}`,
          },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "lesson_summary",
              description: "Retorne resumo e flashcards.",
              parameters: {
                type: "object",
                properties: {
                  summary: { type: "string" },
                  flashcards: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: { q: { type: "string" }, a: { type: "string" } },
                      required: ["q", "a"],
                      additionalProperties: false,
                    },
                  },
                },
                required: ["summary", "flashcards"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "lesson_summary" } },
      }),
    });
    if (!aiResp.ok) {
      const t = await aiResp.text();
      if (aiResp.status === 429)
        throw new Error("Limite de IA atingido. Tente novamente em instantes.");
      if (aiResp.status === 402)
        throw new Error("Créditos de IA esgotados. Adicione créditos no workspace.");
      throw new Error(`Falha na IA (${aiResp.status}): ${t.slice(0, 200)}`);
    }
    const aiJson = await aiResp.json();
    const args = aiJson.choices?.[0]?.message?.tool_calls?.[0]?.function?.arguments;
    if (!args) throw new Error("Resposta da IA inválida");
    const parsed = JSON.parse(args) as AiResult;

    const { error: upErr } = await supabase
      .from("lessons_live")
      .update({
        transcript,
        summary: parsed.summary,
        flashcards: parsed.flashcards,
        ai_processed_at: new Date().toISOString(),
      })
      .eq("id", data.lesson_id);
    if (upErr) throw new Error(upErr.message);

    return { summary: parsed.summary, flashcards: parsed.flashcards, transcript };
  });

// -------- Chat moderação (fixar / destacar) --------

export const moderateMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        is_pinned: z.boolean().optional(),
        is_highlighted: z.boolean().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const patch: { is_pinned?: boolean; is_highlighted?: boolean } = {};
    if (typeof data.is_pinned === "boolean") patch.is_pinned = data.is_pinned;
    if (typeof data.is_highlighted === "boolean") patch.is_highlighted = data.is_highlighted;
    const { error } = await supabase.from("lesson_messages").update(patch).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
