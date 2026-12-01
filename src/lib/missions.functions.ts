// Zuri Missions - Eventos sazonais + missões personalizadas + ranking.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const AI_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const MODEL = "google/gemini-3-flash-preview";

export type SeasonEvent = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  theme: string;
  banner_emoji: string;
  accent_color: string;
  starts_at: string;
  ends_at: string;
  is_active: boolean;
  reward_xp: number;
};

export type EventMission = {
  id: string;
  event_id: string;
  title: string;
  description: string | null;
  difficulty: string;
  category: string;
  target: number;
  progress: number;
  xp_reward: number;
  status: string;
  completed_at: string | null;
  created_at: string;
};

export function hasMissionBatchToday(
  missions: Array<Pick<EventMission, "created_at">>,
  now = new Date(),
): boolean {
  const startOfToday = new Date(now);
  startOfToday.setUTCHours(0, 0, 0, 0);
  return missions.some((m) => new Date(m.created_at).getTime() >= startOfToday.getTime());
}

export type EventParticipant = {
  id: string;
  event_id: string;
  user_id: string;
  score: number;
  missions_done: number;
  streak_in_event: number;
  joined_at: string;
};

export type RankingEntry = {
  user_id: string;
  display_name: string | null;
  avatar_url: string | null;
  score: number;
  missions_done: number;
  rank: number;
};

// ---------------- Zuri IA ----------------

const missionsToolSchema = {
  name: "criar_missoes_evento",
  description:
    "Crie 5 missões personalizadas e motivadoras para o aluno dentro de um evento sazonal ENEM.",
  parameters: {
    type: "object",
    properties: {
      missoes: {
        type: "array",
        minItems: 5,
        maxItems: 5,
        items: {
          type: "object",
          properties: {
            title: { type: "string", description: "Título curto, impactante, máx 60 chars" },
            description: { type: "string", description: "Instrução clara em 1 frase" },
            difficulty: { type: "string", enum: ["facil", "normal", "dificil", "epica"] },
            category: {
              type: "string",
              enum: ["estudo", "questoes", "redacao", "revisao", "simulado", "comunidade", "foco"],
            },
            target: { type: "integer", minimum: 1, maximum: 100 },
            xp_reward: { type: "integer", minimum: 30, maximum: 300 },
          },
          required: ["title", "description", "difficulty", "category", "target", "xp_reward"],
          additionalProperties: false,
        },
      },
    },
    required: ["missoes"],
    additionalProperties: false,
  },
};

async function generateMissionsWithAI(
  eventTitle: string,
  eventTheme: string,
  userContext: { xp: number; streak: number; recentDone: number },
): Promise<Array<{
  title: string;
  description: string;
  difficulty: string;
  category: string;
  target: number;
  xp_reward: number;
}>> {
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) throw new Error("LOVABLE_API_KEY ausente");

  const system =
    "Você é a Zuri, IA tutora do PROVAZ. Cria missões diárias dentro de eventos sazonais para alunos de ENEM. Tom motivador, gamer, premium. Português brasileiro. Variedade de categorias. Dificuldade calibrada ao histórico do aluno.";

  const user = `Evento: "${eventTitle}" (tema: ${eventTheme}).
Aluno: XP total ${userContext.xp}, streak ${userContext.streak} dias, ${userContext.recentDone} missões concluídas recentemente.
Crie EXATAMENTE 5 missões variadas para hoje. Misture dificuldade (1 fácil, 2 normais, 1 difícil, 1 épica). Recompensas proporcionais.`;

  const resp = await fetch(AI_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      tools: [{ type: "function", function: missionsToolSchema }],
      tool_choice: { type: "function", function: { name: missionsToolSchema.name } },
    }),
  });

  if (!resp.ok) {
    const txt = await resp.text();
    if (resp.status === 429) throw new Error("Zuri IA está sobrecarregada. Tente em 1 minuto.");
    if (resp.status === 402) throw new Error("Créditos da Zuri IA acabaram. Recarregue para continuar.");
    throw new Error(`Zuri IA falhou: ${resp.status} ${txt.slice(0, 200)}`);
  }
  const data = await resp.json();
  const call = data?.choices?.[0]?.message?.tool_calls?.[0];
  if (!call) throw new Error("Zuri IA não respondeu com missões.");
  const args = JSON.parse(call.function.arguments);
  return args.missoes as Array<{
    title: string;
    description: string;
    difficulty: string;
    category: string;
    target: number;
    xp_reward: number;
  }>;
}

// ---------------- Server Functions ----------------

export const listActiveEvents = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context;
    const { data, error } = await supabase
      .from("season_events")
      .select("*")
      .eq("is_active", true)
      .gte("ends_at", new Date().toISOString())
      .order("starts_at", { ascending: true });
    if (error) throw new Error(error.message);
    return { events: (data ?? []) as SeasonEvent[] };
  });

export const getEventDetail = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ slug: z.string().min(1).max(80) }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: event, error } = await supabase
      .from("season_events")
      .select("*")
      .eq("slug", data.slug)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!event) throw new Error("Evento não encontrado");

    const { data: participant } = await supabase
      .from("event_participants")
      .select("*")
      .eq("event_id", event.id)
      .eq("user_id", userId)
      .maybeSingle();

    return {
      event: event as SeasonEvent,
      participant: (participant ?? null) as EventParticipant | null,
    };
  });

export const joinEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ eventId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: existing } = await supabase
      .from("event_participants")
      .select("id")
      .eq("event_id", data.eventId)
      .eq("user_id", userId)
      .maybeSingle();
    if (existing) return { ok: true, alreadyJoined: true };
    const { error } = await supabase
      .from("event_participants")
      .insert({ event_id: data.eventId, user_id: userId });
    if (error) throw new Error(error.message);
    return { ok: true, alreadyJoined: false };
  });

export const getMyEventMissions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ eventId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    // Ensure participation
    await supabase
      .from("event_participants")
      .insert({ event_id: data.eventId, user_id: userId })
      .select()
      .maybeSingle();

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: existing, error } = await supabase
      .from("event_missions")
      .select("*")
      .eq("event_id", data.eventId)
      .eq("user_id", userId)
      .order("created_at", { ascending: true });
    if (error) throw new Error(error.message);

    // If user has at least 1 pending mission, return what we have.
    const hasActive = (existing ?? []).some((m) => m.status === "pending");
    if (hasActive) return { missions: (existing ?? []) as EventMission[] };

    // No máximo um lote novo por dia, usuário e evento. Mesmo depois de
    // concluir todas as missões, o aluno só recebe outro lote no dia seguinte.
    if (hasMissionBatchToday(existing ?? [])) {
      return { missions: (existing ?? []) as EventMission[] };
    }

    // Otherwise generate a fresh batch with Zuri IA
    const { data: event } = await supabase
      .from("season_events")
      .select("title, theme")
      .eq("id", data.eventId)
      .maybeSingle();
    if (!event) throw new Error("Evento não encontrado");

    const { data: progress } = await supabase
      .from("user_progress")
      .select("xp_total, streak_days")
      .eq("user_id", userId)
      .maybeSingle();

    const generated = await generateMissionsWithAI(event.title, event.theme, {
      xp: progress?.xp_total ?? 0,
      streak: progress?.streak_days ?? 0,
      recentDone: (existing ?? []).filter((m) => m.status === "completed").length,
    });

    const rows = generated.map((m) => ({
      event_id: data.eventId,
      user_id: userId,
      title: m.title.slice(0, 200),
      description: m.description.slice(0, 500),
      difficulty: m.difficulty,
      category: m.category,
      target: Math.max(1, Math.min(100, m.target)),
      progress: 0,
      xp_reward: Math.max(30, Math.min(300, m.xp_reward)),
      status: "pending",
      ai_meta: { generated_at: new Date().toISOString() },
    }));

    // Server-controlled insert: users no longer have direct INSERT on event_missions.
    const { data: inserted, error: insErr } = await supabaseAdmin
      .from("event_missions")
      .insert(rows)
      .select("*");
    if (insErr) throw new Error(insErr.message);

    return { missions: [...(existing ?? []), ...(inserted ?? [])] as EventMission[] };
  });

export const claimMission = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ missionId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: mission, error } = await supabase
      .from("event_missions")
      .select("*")
      .eq("id", data.missionId)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!mission) throw new Error("Missão não encontrada");
    if (mission.status === "completed") return { ok: true, alreadyClaimed: true };

    const now = new Date().toISOString();
    // Estas missões são autodeclaradas pelo botão "Marcar concluída". Como não
    // existe uma fonte automática de progresso para os objetivos gerados pela IA,
    // o resgate confirma o objetivo e conclui a missão em uma única operação.
    const { data: claimed, error: upErr } = await supabaseAdmin
      .from("event_missions")
      .update({
        progress: mission.target,
        status: "completed",
        completed_at: now,
      })
      .eq("id", mission.id)
      .eq("user_id", userId)
      .eq("status", "pending")
      .select("id")
      .maybeSingle();
    if (upErr) throw new Error(upErr.message);
    if (!claimed) return { ok: true, alreadyClaimed: true };

    // XP centralizado: referência única por missão e teto diário da fonte.
    const { awardXpChecked } = await import("./xp-award.server");
    const award = await awardXpChecked({
      userId,
      source: "mission",
      area: "event_mission",
      ref: mission.id,
      metadata: { kind: "event_mission", mission_id: mission.id, title: mission.title },
    });
    const xpAwarded = award.ok ? award.xp : 0;

    // Increment participant score
    const { data: participant } = await supabase
      .from("event_participants")
      .select("id, score, missions_done")
      .eq("event_id", mission.event_id)
      .eq("user_id", userId)
      .maybeSingle();
    if (participant) {
      await supabaseAdmin
        .from("event_participants")
        .update({
          score: participant.score + xpAwarded,
          missions_done: participant.missions_done + 1,
          last_activity_at: now,
        })
        .eq("id", participant.id)
        .eq("user_id", userId);
    } else {
      await supabaseAdmin.from("event_participants").insert({
        event_id: mission.event_id,
        user_id: userId,
        score: xpAwarded,
        missions_done: 1,
      });
    }

    return { ok: true, xpAwarded };
  });

export const regenerateMissions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ eventId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Server-controlled delete: users no longer have direct DELETE on event_missions.
    await supabaseAdmin
      .from("event_missions")
      .delete()
      .eq("event_id", data.eventId)
      .eq("user_id", userId)
      .eq("status", "pending");
    return { ok: true };
  });

export const getEventRanking = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ eventId: z.string().uuid(), limit: z.number().int().min(5).max(100).default(50) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: rows, error } = await supabase
      .from("event_participants")
      .select("user_id, score, missions_done")
      .eq("event_id", data.eventId)
      .order("score", { ascending: false })
      .order("missions_done", { ascending: false })
      .limit(data.limit);
    if (error) throw new Error(error.message);

    const ids = (rows ?? []).map((r) => r.user_id);
    let profiles: Record<string, { display_name: string | null; avatar_url: string | null }> = {};
    if (ids.length) {
      const { data: profRows } = await supabase
        .from("profiles")
        .select("id, display_name, avatar_url")
        .in("id", ids);
      profiles = Object.fromEntries(
        (profRows ?? []).map((p) => [p.id, { display_name: p.display_name, avatar_url: p.avatar_url }]),
      );
    }

    const ranking: RankingEntry[] = (rows ?? []).map((r, i) => ({
      user_id: r.user_id,
      display_name: profiles[r.user_id]?.display_name ?? "Estudante",
      avatar_url: profiles[r.user_id]?.avatar_url ?? null,
      score: r.score,
      missions_done: r.missions_done,
      rank: i + 1,
    }));

    const myRank = ranking.find((r) => r.user_id === userId) ?? null;
    return { ranking, myRank };
  });
