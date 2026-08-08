// Zuri IA — Cronograma inteligente.
// Geração + reorganização adaptativa + previsão TRI via Lovable AI Gateway.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const AI_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const MODEL = "google/gemini-3-flash-preview";

export type StudyPlan = {
  id: string;
  user_id: string;
  goal_course: string | null;
  goal_university: string | null;
  target_score: number;
  exam_date: string | null;
  daily_minutes: number;
  intensity: "leve" | "normal" | "intenso";
  routine_notes: string | null;
  weak_subjects: string[];
  strong_subjects: string[];
  available_days: string[];
  status: "active" | "paused" | "archived";
  ai_meta: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
};

export type StudyTask = {
  id: string;
  plan_id: string;
  user_id: string;
  scheduled_date: string;
  start_time: string | null;
  duration_minutes: number;
  area: string | null;
  topic: string;
  kind: "study" | "review" | "simulado" | "pausa" | "redacao";
  difficulty: "facil" | "medio" | "dificil" | null;
  priority: number;
  status: "pending" | "done" | "skipped" | "rescheduled";
  completed_at: string | null;
  xp_reward: number;
  notes: string | null;
};

export type TriPrediction = {
  id: string;
  predicted_score: number;
  approval_chance: number;
  weak_topics: Array<{ topic: string; reason?: string }>;
  strengths: string[];
  advice: string | null;
  trend: "subindo" | "estavel" | "caindo" | null;
  created_at: string;
};

// ---------------- helpers ----------------

async function callZuriAI(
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
    if (resp.status === 429) throw new Error("A Zuri IA está em alta demanda. Tente novamente em alguns segundos.");
    if (resp.status === 402) throw new Error("Créditos de IA esgotados. Avise um admin.");
    console.error("[cronograma] zuri ai error", resp.status, txt.slice(0, 400));
    throw new Error("A Zuri IA não conseguiu responder agora.");
  }
  const json = await resp.json();
  const call = json?.choices?.[0]?.message?.tool_calls?.[0];
  const raw = call?.function?.arguments;
  if (!raw) throw new Error("Resposta inesperada da Zuri IA.");
  try {
    return typeof raw === "string" ? JSON.parse(raw) : raw;
  } catch {
    throw new Error("Resposta da Zuri IA mal formatada.");
  }
}

const AREAS = ["matematica", "linguagens", "humanas", "natureza", "redacao"] as const;

// ---------------- GET ACTIVE PLAN ----------------

export const getActivePlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;

    const { data: plan } = await supabase
      .from("study_plans")
      .select("*")
      .eq("user_id", userId)
      .in("status", ["active", "paused"])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!plan) return { plan: null, tasks: [] as never[], prediction: null };

    const today = new Date();
    const from = new Date(today);
    from.setDate(today.getDate() - 3);
    const to = new Date(today);
    to.setDate(today.getDate() + 21);

    const { data: tasks } = await supabase
      .from("study_tasks")
      .select("*")
      .eq("plan_id", plan.id)
      .gte("scheduled_date", from.toISOString().slice(0, 10))
      .lte("scheduled_date", to.toISOString().slice(0, 10))
      .order("scheduled_date", { ascending: true })
      .order("start_time", { ascending: true, nullsFirst: false });

    const { data: prediction } = await supabase
      .from("tri_predictions")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    return {
      plan,
      tasks: tasks ?? [],
      prediction: prediction ?? null,
    };
  });

// ---------------- GENERATE PLAN ----------------

const generateSchema = z.object({
  goal_course: z.string().trim().min(2).max(80),
  goal_university: z.string().trim().max(120).optional().default(""),
  target_score: z.number().int().min(300).max(1000),
  exam_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  daily_minutes: z.number().int().min(30).max(720),
  intensity: z.enum(["leve", "normal", "intenso"]),
  routine_notes: z.string().trim().max(1000).optional().default(""),
  weak_subjects: z.array(z.string().trim().min(1).max(60)).max(15).default([]),
  strong_subjects: z.array(z.string().trim().min(1).max(60)).max(15).default([]),
  available_days: z.array(z.enum(["mon", "tue", "wed", "thu", "fri", "sat", "sun"])).min(1).max(7),
});

export const generatePlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => generateSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("Zuri IA indisponível no momento.");

    // Arquiva planos antigos
    await supabase
      .from("study_plans")
      .update({ status: "archived" })
      .eq("user_id", userId)
      .in("status", ["active", "paused"]);

    const { data: plan, error: planErr } = await supabase
      .from("study_plans")
      .insert({
        user_id: userId,
        goal_course: data.goal_course,
        goal_university: data.goal_university || null,
        target_score: data.target_score,
        exam_date: data.exam_date ?? null,
        daily_minutes: data.daily_minutes,
        intensity: data.intensity,
        routine_notes: data.routine_notes || null,
        weak_subjects: data.weak_subjects,
        strong_subjects: data.strong_subjects,
        available_days: data.available_days,
        status: "active",
      })
      .select("*")
      .single();
    if (planErr || !plan) {
      console.error("[cronograma] insert plan", planErr);
      throw new Error("Não foi possível salvar o plano.");
    }

    // Última diagnose do aluno (se houver) — entra como contexto da IA.
    const { data: diag } = await supabase
      .from("diagnostic_attempts")
      .select("level, current_score, target_score, user_level")
      .eq("user_id", userId)
      .eq("is_latest", true)
      .maybeSingle();

    const today = new Date();
    const startISO = today.toISOString().slice(0, 10);

    const ai = await callZuriAI(
      apiKey,
      `Você é a Zuri IA, uma mentora de aprovação no ENEM extremamente personalizada.
Monte um cronograma de 14 dias, realista, com repetição espaçada, alternando áreas,
priorizando matérias fracas e os assuntos mais cobrados no ENEM.
Inclua pelo menos 1 simulado curto por semana, blocos de revisão e uma sessão de redação por semana.
Respeite os dias disponíveis do aluno e o tempo diário total.
Cada tarefa tem 25–60 min. Use sempre português do Brasil.`,
      JSON.stringify({
        hoje: startISO,
        aluno: {
          curso: data.goal_course,
          faculdade: data.goal_university || null,
          nota_alvo: data.target_score,
          minutos_por_dia: data.daily_minutes,
          intensidade: data.intensity,
          dias_disponiveis: data.available_days,
          rotina: data.routine_notes || null,
          fracas: data.weak_subjects,
          fortes: data.strong_subjects,
        },
        diagnostico: diag ?? null,
      }),
      {
        name: "salvar_cronograma",
        description: "Salva o cronograma personalizado de 14 dias do aluno.",
        parameters: {
          type: "object",
          properties: {
            resumo: { type: "string", description: "Frase motivacional curta sobre o plano." },
            tarefas: {
              type: "array",
              minItems: 10,
              maxItems: 80,
              items: {
                type: "object",
                properties: {
                  data: { type: "string", description: "YYYY-MM-DD" },
                  hora_inicio: { type: "string", description: "HH:MM" },
                  duracao_min: { type: "integer", minimum: 15, maximum: 120 },
                  area: { type: "string", enum: [...AREAS] },
                  topico: { type: "string" },
                  tipo: { type: "string", enum: ["study", "review", "simulado", "redacao", "pausa"] },
                  dificuldade: { type: "string", enum: ["facil", "medio", "dificil"] },
                  prioridade: { type: "integer", minimum: 1, maximum: 5 },
                },
                required: ["data", "duracao_min", "topico", "tipo"],
              },
            },
          },
          required: ["resumo", "tarefas"],
        },
      },
    );

    const tarefas = Array.isArray(ai.tarefas) ? (ai.tarefas as Array<Record<string, unknown>>) : [];
    const rows = tarefas
      .map((t) => {
        const date = String(t.data ?? "");
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
        const kind = (["study", "review", "simulado", "redacao", "pausa"] as const).includes(t.tipo as never)
          ? (t.tipo as StudyTask["kind"])
          : "study";
        return {
          plan_id: plan.id,
          user_id: userId,
          scheduled_date: date,
          start_time: typeof t.hora_inicio === "string" && /^\d{2}:\d{2}/.test(t.hora_inicio) ? t.hora_inicio : null,
          duration_minutes: Math.max(15, Math.min(120, Number(t.duracao_min) || 30)),
          area: typeof t.area === "string" ? t.area : null,
          topic: String(t.topico ?? "Estudo").slice(0, 200),
          kind,
          difficulty: (["facil", "medio", "dificil"] as const).includes(t.dificuldade as never)
            ? (t.dificuldade as StudyTask["difficulty"])
            : "medio",
          priority: Math.max(1, Math.min(5, Number(t.prioridade) || 3)),
          xp_reward: kind === "simulado" ? 50 : kind === "redacao" ? 40 : kind === "review" ? 20 : 15,
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);

    if (rows.length > 0) {
      const { error: tErr } = await supabase.from("study_tasks").insert(rows);
      if (tErr) {
        console.error("[cronograma] insert tasks", tErr);
        throw new Error("Falha ao salvar tarefas.");
      }
    }

    await supabase
      .from("study_plans")
      .update({ ai_meta: { resumo: String(ai.resumo ?? ""), gerado_em: new Date().toISOString() } as never })
      .eq("id", plan.id);

    return { planId: plan.id, totalTasks: rows.length, resumo: String(ai.resumo ?? "") };
  });

// ---------------- COMPLETE / SKIP TASK ----------------

export const completeTask = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const { data: task, error } = await supabase
      .from("study_tasks")
      .update({ status: "done", completed_at: new Date().toISOString() })
      .eq("id", data.id)
      .eq("user_id", userId)
      .eq("status", "pending")
      .select("xp_reward, area, kind")
      .maybeSingle();

    if (error) {
      console.error("[cronograma] complete", error);
      throw new Error("Não foi possível concluir a tarefa.");
    }
    if (!task) return { ok: true, xp: 0 };

    // dispara XP via tabela xp_events (trigger apply_xp_event soma e atualiza streak)
    {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin.from("xp_events").insert({
        user_id: userId,
        xp: task.xp_reward,
        source: "cronograma",
        area: task.area,
        metadata: { kind: task.kind },
      });
    }

    return { ok: true, xp: task.xp_reward };
  });

export const skipTask = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("study_tasks")
      .update({ status: "skipped" })
      .eq("id", data.id)
      .eq("user_id", userId);
    if (error) {
      console.error("[cronograma] skip", error);
      throw new Error("Não foi possível pular a tarefa.");
    }
    return { ok: true };
  });

export const updateTaskSchedule = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        scheduled_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        start_time: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("study_tasks")
      .update({
        scheduled_date: data.scheduled_date,
        start_time: data.start_time ?? null,
        status: "pending",
      })
      .eq("id", data.id)
      .eq("user_id", userId);
    if (error) {
      console.error("[cronograma] reschedule", error);
      throw new Error("Não foi possível mover a tarefa.");
    }
    return { ok: true };
  });

// ---------------- REORGANIZE (adaptativo) ----------------

export const reorganizePlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("Zuri IA indisponível.");

    const { data: plan } = await supabase
      .from("study_plans")
      .select("*")
      .eq("user_id", userId)
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .maybeSingle();
    if (!plan) throw new Error("Nenhum plano ativo.");

    const today = new Date().toISOString().slice(0, 10);

    const { data: overdue } = await supabase
      .from("study_tasks")
      .select("id, topic, area, kind, duration_minutes, difficulty, priority, scheduled_date")
      .eq("plan_id", plan.id)
      .eq("status", "pending")
      .lt("scheduled_date", today);

    const { data: upcoming } = await supabase
      .from("study_tasks")
      .select("scheduled_date, duration_minutes")
      .eq("plan_id", plan.id)
      .eq("status", "pending")
      .gte("scheduled_date", today);

    if (!overdue || overdue.length === 0) {
      return { ok: true, moved: 0, message: "Tudo em dia! Nada para reorganizar." };
    }

    const ai = await callZuriAI(
      apiKey,
      `Você é a Zuri IA. O aluno perdeu algumas tarefas. Redistribua as tarefas atrasadas
nos próximos 7 dias, respeitando o tempo diário (${plan.daily_minutes} min) e os dias disponíveis (${plan.available_days.join(",")}).
Não acumule mais de 130% do tempo diário em um único dia. Priorize as tarefas com maior 'prioridade'.`,
      JSON.stringify({
        hoje: today,
        carga_atual_por_dia: upcoming,
        atrasadas: overdue,
      }),
      {
        name: "redistribuir",
        description: "Redistribui as tarefas atrasadas.",
        parameters: {
          type: "object",
          properties: {
            mensagem: { type: "string" },
            movimentos: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  id: { type: "string" },
                  nova_data: { type: "string", description: "YYYY-MM-DD" },
                  nova_hora: { type: "string", description: "HH:MM, opcional" },
                },
                required: ["id", "nova_data"],
              },
            },
          },
          required: ["mensagem", "movimentos"],
        },
      },
    );

    const moves = Array.isArray(ai.movimentos) ? (ai.movimentos as Array<Record<string, unknown>>) : [];
    let count = 0;
    for (const m of moves) {
      const id = String(m.id ?? "");
      const newDate = String(m.nova_data ?? "");
      if (!id || !/^\d{4}-\d{2}-\d{2}$/.test(newDate)) continue;
      const newTime = typeof m.nova_hora === "string" && /^\d{2}:\d{2}/.test(m.nova_hora) ? m.nova_hora : null;
      const { error } = await supabase
        .from("study_tasks")
        .update({ scheduled_date: newDate, start_time: newTime, status: "pending" })
        .eq("id", id)
        .eq("user_id", userId);
      if (!error) count++;
    }

    return { ok: true, moved: count, message: String(ai.mensagem ?? "Cronograma reorganizado.") };
  });

// ---------------- TRI PREDICTION ----------------

export const predictTri = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("Zuri IA indisponível.");

    const { data: plan } = await supabase
      .from("study_plans")
      .select("target_score, goal_course, weak_subjects, strong_subjects, exam_date, intensity")
      .eq("user_id", userId)
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .maybeSingle();

    const { data: diag } = await supabase
      .from("diagnostic_attempts")
      .select("level, current_score, target_score, user_level")
      .eq("user_id", userId)
      .eq("is_latest", true)
      .maybeSingle();

    const { data: progress } = await supabase
      .from("user_progress")
      .select("xp_total, level, streak_days")
      .eq("user_id", userId)
      .maybeSingle();

    const { data: stats } = await supabase
      .from("study_tasks")
      .select("status, kind")
      .eq("user_id", userId);

    const counts = (stats ?? []).reduce(
      (acc, t) => {
        acc.total++;
        if (t.status === "done") acc.done++;
        if (t.status === "skipped") acc.skipped++;
        if (t.kind === "simulado") acc.simulados++;
        return acc;
      },
      { total: 0, done: 0, skipped: 0, simulados: 0 },
    );

    const { data: prevPred } = await supabase
      .from("tri_predictions")
      .select("predicted_score, approval_chance")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const ai = await callZuriAI(
      apiKey,
      `Você é a Zuri IA, especialista em TRI do ENEM. Estime a nota TRI provável do aluno (0–1000),
a chance de aprovação no curso desejado (0–100%), liste pontos fracos críticos, fortalezas
e um conselho curto e motivador. Seja realista e baseado em dados.`,
      JSON.stringify({
        plano: plan ?? null,
        diagnostico: diag ?? null,
        progresso: progress ?? null,
        execucao_cronograma: counts,
        previsao_anterior: prevPred ?? null,
      }),
      {
        name: "prever_tri",
        description: "Devolve a previsão TRI do aluno.",
        parameters: {
          type: "object",
          properties: {
            nota_prevista: { type: "integer", minimum: 0, maximum: 1000 },
            chance_aprovacao: { type: "integer", minimum: 0, maximum: 100 },
            tendencia: { type: "string", enum: ["subindo", "estavel", "caindo"] },
            pontos_fracos: {
              type: "array",
              items: {
                type: "object",
                properties: { topico: { type: "string" }, motivo: { type: "string" } },
                required: ["topico"],
              },
            },
            fortalezas: { type: "array", items: { type: "string" } },
            conselho: { type: "string" },
          },
          required: ["nota_prevista", "chance_aprovacao", "tendencia", "conselho"],
        },
      },
    );

    const { data: row, error } = await supabase
      .from("tri_predictions")
      .insert({
        user_id: userId,
        predicted_score: Math.max(0, Math.min(1000, Number(ai.nota_prevista) || 500)),
        approval_chance: Math.max(0, Math.min(100, Number(ai.chance_aprovacao) || 30)),
        trend: ["subindo", "estavel", "caindo"].includes(String(ai.tendencia))
          ? (ai.tendencia as TriPrediction["trend"])
          : "estavel",
        weak_topics: Array.isArray(ai.pontos_fracos) ? ai.pontos_fracos : [],
        strengths: Array.isArray(ai.fortalezas) ? ai.fortalezas : [],
        advice: String(ai.conselho ?? ""),
      })
      .select("*")
      .single();

    if (error) {
      console.error("[cronograma] predict insert", error);
      throw new Error("Não foi possível salvar a previsão.");
    }
    return row as unknown as TriPrediction;
  });

// ---------------- PAUSE / RESUME / INTENSITY ----------------

export const updatePlanSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        status: z.enum(["active", "paused", "archived"]).optional(),
        intensity: z.enum(["leve", "normal", "intenso"]).optional(),
        daily_minutes: z.number().int().min(30).max(720).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const patch: { status?: "active" | "paused" | "archived"; intensity?: "leve" | "normal" | "intenso"; daily_minutes?: number } = {};
    if (data.status) patch.status = data.status;
    if (data.intensity) patch.intensity = data.intensity;
    if (data.daily_minutes) patch.daily_minutes = data.daily_minutes;
    if (Object.keys(patch).length === 0) return { ok: true };
    const { error } = await supabase
      .from("study_plans")
      .update(patch)
      .eq("user_id", userId)
      .in("status", ["active", "paused"]);
    if (error) {
      console.error("[cronograma] settings", error);
      throw new Error("Não foi possível atualizar.");
    }
    return { ok: true };
  });
