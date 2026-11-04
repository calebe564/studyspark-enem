// IA para professores - copiloto PROVAZ.
// Gera questões, planos de aula, resumos e reescritas via Lovable AI Gateway.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireTeacherRole } from "./teacher-guard.server";
import { enforceAiCooldown } from "./ai-cooldown.server";

const AI_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const MODEL = "google/gemini-3-flash-preview";

async function callAI(
  apiKey: string,
  system: string,
  user: string,
  toolSchema: { name: string; description: string; parameters: Record<string, unknown> },
): Promise<Record<string, unknown>> {
  const resp = await fetch(AI_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      tools: [{ type: "function", function: toolSchema }],
      tool_choice: { type: "function", function: { name: toolSchema.name } },
    }),
  });
  if (!resp.ok) {
    const txt = await resp.text();
    if (resp.status === 429)
      throw new Response("A IA está em alta demanda. Tente novamente em alguns segundos.", { status: 429 });
    if (resp.status === 402)
      throw new Response("Créditos de IA esgotados. Avise um admin.", { status: 402 });
    console.error("[teacher-ai] error", resp.status, txt.slice(0, 400));
    throw new Response("A IA não conseguiu responder agora.", { status: 500 });
  }
  const json = await resp.json();
  const call = json?.choices?.[0]?.message?.tool_calls?.[0];
  const raw = call?.function?.arguments;
  if (!raw) throw new Response("Resposta inesperada da IA.", { status: 500 });
  try {
    return typeof raw === "string" ? JSON.parse(raw) : raw;
  } catch {
    throw new Response("Resposta da IA mal formatada.", { status: 500 });
  }
}

// -------------------- GERAR QUESTÕES --------------------

export type AIGeneratedQuestion = {
  statement: string;
  choices: { text: string; correct: boolean }[];
  explanation: string;
  difficulty: "facil" | "medio" | "dificil";
  tags: string[];
};

export const generateQuestions = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) =>
    z.object({
      topic: z.string().trim().min(3).max(500),
      quantity: z.number().int().min(1).max(10).default(5),
      difficulty: z.enum(["facil", "medio", "dificil", "mista"]).default("mista"),
      subject: z.string().trim().max(80).optional(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await enforceAiCooldown(context.userId, "generate_questions", 15);
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Response("IA indisponível.", { status: 500 });

    const ai = await callAI(
      apiKey,
      `Você é um elaborador de questões estilo ENEM em português do Brasil.
Cada questão deve ter enunciado contextualizado, 5 alternativas (A–E), apenas uma correta,
uma explicação clara do gabarito e tags de assunto. Nunca copie textos protegidos.`,
      JSON.stringify({
        materia: data.subject ?? null,
        topico: data.topic,
        quantidade: data.quantity,
        dificuldade: data.difficulty,
      }),
      {
        name: "salvar_questoes",
        description: "Retorna a lista de questões geradas.",
        parameters: {
          type: "object",
          properties: {
            questoes: {
              type: "array",
              minItems: 1,
              maxItems: 10,
              items: {
                type: "object",
                properties: {
                  enunciado: { type: "string" },
                  alternativas: {
                    type: "array",
                    minItems: 5,
                    maxItems: 5,
                    items: {
                      type: "object",
                      properties: {
                        texto: { type: "string" },
                        correta: { type: "boolean" },
                      },
                      required: ["texto", "correta"],
                    },
                  },
                  explicacao: { type: "string" },
                  dificuldade: { type: "string", enum: ["facil", "medio", "dificil"] },
                  tags: { type: "array", items: { type: "string" } },
                },
                required: ["enunciado", "alternativas", "explicacao", "dificuldade"],
              },
            },
          },
          required: ["questoes"],
        },
      },
    );

    const list = Array.isArray(ai.questoes) ? (ai.questoes as Array<Record<string, unknown>>) : [];
    const questions: AIGeneratedQuestion[] = list.map((q) => ({
      statement: String(q.enunciado ?? ""),
      choices: Array.isArray(q.alternativas)
        ? (q.alternativas as Array<Record<string, unknown>>).slice(0, 5).map((c) => ({
            text: String(c.texto ?? ""),
            correct: Boolean(c.correta),
          }))
        : [],
      explanation: String(q.explicacao ?? ""),
      difficulty: (["facil", "medio", "dificil"] as const).includes(q.dificuldade as never)
        ? (q.dificuldade as AIGeneratedQuestion["difficulty"])
        : "medio",
      tags: Array.isArray(q.tags) ? (q.tags as unknown[]).map((t) => String(t)).slice(0, 8) : [],
    }));

    return { questions };
  });

export const saveGeneratedQuestions = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) =>
    z.object({
      subject: z.string().trim().max(80).optional().nullable(),
      questions: z.array(
        z.object({
          statement: z.string().trim().min(3),
          choices: z.array(z.object({ text: z.string().min(1), correct: z.boolean() })).min(2).max(5),
          explanation: z.string().max(4000).optional().nullable(),
          difficulty: z.enum(["facil", "medio", "dificil"]),
          tags: z.array(z.string().max(40)).max(20).optional(),
        }),
      ).min(1).max(10),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const KEYS = ["A", "B", "C", "D", "E"];
    const DIFF: Record<string, string> = { facil: "facil", medio: "media", dificil: "dificil" };
    const rows = data.questions.map((q) => {
      const choices = q.choices.map((c, i) => ({ key: KEYS[i] ?? String(i + 1), text: c.text }));
      const correctIndex = q.choices.findIndex((c) => c.correct);
      return {
        teacher_id: userId,
        subject: data.subject ?? null,
        type: "multiple_choice",
        difficulty: DIFF[q.difficulty] ?? "media",
        statement: q.statement,
        explanation: q.explanation ?? null,
        choices: choices as never,
        correct_answer: correctIndex >= 0 ? (choices[correctIndex]?.key ?? null) : null,
        tags: q.tags ?? [],
        status: "draft",
      };
    });
    const { data: inserted, error } = await supabase
      .from("teacher_questions")
      .insert(rows)
      .select("id");
    if (error) throw new Response(error.message, { status: 500 });
    return { savedCount: inserted?.length ?? 0 };
  });

// -------------------- PLANO DE AULA --------------------

export const generateLessonPlan = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) =>
    z.object({
      topic: z.string().trim().min(3).max(500),
      duration: z.number().int().min(20).max(240).default(50),
      audience: z.string().trim().max(160).optional(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await enforceAiCooldown(context.userId, "generate_lesson_plan", 15);
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Response("IA indisponível.", { status: 500 });

    const ai = await callAI(
      apiKey,
      `Você é um planejador de aulas para o ensino médio e pré-vestibular no padrão ENEM.
Monte um plano de aula completo, prático e realista em português do Brasil.`,
      JSON.stringify({
        topico: data.topic,
        duracao_min: data.duration,
        publico: data.audience ?? "3º ano do ensino médio",
      }),
      {
        name: "salvar_plano",
        description: "Retorna um plano de aula estruturado.",
        parameters: {
          type: "object",
          properties: {
            titulo: { type: "string" },
            objetivos: { type: "array", items: { type: "string" }, minItems: 2 },
            recursos: { type: "array", items: { type: "string" } },
            etapas: {
              type: "array",
              minItems: 3,
              items: {
                type: "object",
                properties: {
                  nome: { type: "string" },
                  minutos: { type: "integer", minimum: 2, maximum: 120 },
                  descricao: { type: "string" },
                },
                required: ["nome", "minutos", "descricao"],
              },
            },
            atividade_pratica: { type: "string" },
            tarefa_casa: { type: "string" },
            avaliacao: { type: "string" },
          },
          required: ["titulo", "objetivos", "etapas"],
        },
      },
    );

    return {
      plan: {
        titulo: String(ai.titulo ?? ""),
        objetivos: Array.isArray(ai.objetivos) ? (ai.objetivos as unknown[]).map((v) => String(v)) : [],
        recursos: Array.isArray(ai.recursos) ? (ai.recursos as unknown[]).map((v) => String(v)) : [],
        etapas: Array.isArray(ai.etapas)
          ? (ai.etapas as Array<Record<string, unknown>>).map((e) => ({
              nome: String(e.nome ?? ""),
              minutos: Number(e.minutos ?? 0),
              descricao: String(e.descricao ?? ""),
            }))
          : [],
        atividade_pratica: String(ai.atividade_pratica ?? ""),
        tarefa_casa: String(ai.tarefa_casa ?? ""),
        avaliacao: String(ai.avaliacao ?? ""),
      },
    };
  });

// -------------------- REESCRITA / SIMPLIFICAÇÃO --------------------

export const simplifyExplanation = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) =>
    z.object({
      text: z.string().trim().min(10).max(6000),
      level: z.enum(["fundamental", "medio", "vestibular"]).default("medio"),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await enforceAiCooldown(context.userId, "simplify_explanation", 15);
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Response("IA indisponível.", { status: 500 });

    const ai = await callAI(
      apiKey,
      `Você reescreve explicações didáticas em português do Brasil, mantendo o rigor conceitual
mas usando linguagem simples, analogias do cotidiano e frases curtas.`,
      JSON.stringify({ nivel: data.level, texto: data.text }),
      {
        name: "salvar_reescrita",
        description: "Retorna a versão simplificada.",
        parameters: {
          type: "object",
          properties: {
            resumo: { type: "string" },
            versao_simples: { type: "string" },
            analogia: { type: "string" },
            pontos_chave: { type: "array", items: { type: "string" } },
          },
          required: ["versao_simples", "pontos_chave"],
        },
      },
    );

    return {
      summary: String(ai.resumo ?? ""),
      simplified: String(ai.versao_simples ?? ""),
      analogy: String(ai.analogia ?? ""),
      keyPoints: Array.isArray(ai.pontos_chave) ? (ai.pontos_chave as unknown[]).map((p) => String(p)) : [],
    };
  });
