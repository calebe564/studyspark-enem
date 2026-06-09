// In-app smart notifications — DB persisted with realtime + AI personalization
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const AI_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const MODEL = "google/gemini-3-flash-preview";

export type DbNotification = {
  id: string;
  type: string;
  title: string;
  body: string;
  icon: string | null;
  cta_label: string | null;
  cta_to: string | null;
  priority: "low" | "normal" | "high" | "urgent";
  read: boolean;
  metadata: Record<string, unknown>;
  created_at: string;
  read_at: string | null;
};

// ---------- LIST / MUTATIONS ----------

export const listNotifications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("notifications")
      .select("*")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw error;
    return { items: (data ?? []) as unknown as DbNotification[] };
  });

export const markNotificationRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await context.supabase
      .from("notifications")
      .update({ read: true, read_at: new Date().toISOString() })
      .eq("id", data.id)
      .eq("user_id", context.userId);
    return { ok: true };
  });

export const markAllNotificationsRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await context.supabase
      .from("notifications")
      .update({ read: true, read_at: new Date().toISOString() })
      .eq("user_id", context.userId)
      .eq("read", false);
    return { ok: true };
  });

export const deleteNotification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await context.supabase
      .from("notifications")
      .delete()
      .eq("id", data.id)
      .eq("user_id", context.userId);
    return { ok: true };
  });

export const clearAllNotifications = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await context.supabase
      .from("notifications")
      .delete()
      .eq("user_id", context.userId);
    return { ok: true };
  });

// ---------- SMART GENERATION ----------

const SmartInput = z.object({
  type: z.enum([
    "streak_risk",
    "mission_pending",
    "weekly_goal",
    "review_due",
    "ranking_move",
    "live_starting",
    "new_lesson",
    "friend_passed_you",
  ]),
  context: z.record(z.string(), z.any()).default({}),
});

const TEMPLATES: Record<string, { title: string; icon: string; cta_label: string; cta_to: string; priority: DbNotification["priority"]; system: string }> = {
  streak_risk: {
    title: "Sua chama está em risco 🔥",
    icon: "🔥",
    cta_label: "Estudar agora",
    cta_to: "/dashboard",
    priority: "high",
    system:
      "Escreva 1 frase curta (máx 110 caracteres) em PT-BR, tom amigo próximo, alertando que a sequência de estudos vai quebrar. Use dado real do contexto. Sem emojis no início. Sem aspas.",
  },
  mission_pending: {
    title: "Missões esperando você ⚡",
    icon: "⚡",
    cta_label: "Ver missões",
    cta_to: "/dashboard",
    priority: "normal",
    system:
      "1 frase curta (máx 110 chars), PT-BR, motivando a terminar missões pendentes. Mencione quantas faltam se vier no contexto. Sem aspas.",
  },
  weekly_goal: {
    title: "Meta da semana 📊",
    icon: "📊",
    cta_label: "Acelerar",
    cta_to: "/dashboard",
    priority: "normal",
    system:
      "1 frase curta (máx 110 chars), PT-BR, alertando que a meta semanal está abaixo do esperado e sugerindo retomar o ritmo. Sem aspas.",
  },
  review_due: {
    title: "Hora de revisar 🧠",
    icon: "🧠",
    cta_label: "Revisar",
    cta_to: "/revisoes",
    priority: "normal",
    system:
      "1 frase curta (máx 110 chars), PT-BR, lembrando da curva do esquecimento e que tem revisões pendentes. Sem aspas.",
  },
  ranking_move: {
    title: "Você subiu no ranking 🏆",
    icon: "🏆",
    cta_label: "Ver ranking",
    cta_to: "/ranking",
    priority: "normal",
    system:
      "1 frase curta (máx 110 chars), PT-BR, comemorando subida no ranking. Sem aspas.",
  },
  live_starting: {
    title: "Aula ao vivo agora 🎥",
    icon: "🎥",
    cta_label: "Entrar",
    cta_to: "/lives",
    priority: "high",
    system:
      "1 frase curta (máx 110 chars), PT-BR, avisando que a aula ao vivo está começando. Sem aspas.",
  },
  new_lesson: {
    title: "Nova aula disponível ✨",
    icon: "✨",
    cta_label: "Assistir",
    cta_to: "/aulas",
    priority: "low",
    system:
      "1 frase curta (máx 110 chars), PT-BR, anunciando aula nova relevante para o aluno. Sem aspas.",
  },
  friend_passed_you: {
    title: "Seu amigo te ultrapassou 👀",
    icon: "👀",
    cta_label: "Recuperar",
    cta_to: "/dashboard",
    priority: "normal",
    system:
      "1 frase curta (máx 110 chars), PT-BR, provocando saudável: um amigo ultrapassou no ranking, hora de revidar. Sem aspas.",
  },
};

async function aiPersonalize(systemPrompt: string, ctx: Record<string, unknown>, fallback: string): Promise<string> {
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) return fallback;
  try {
    const resp = await fetch(AI_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: "Contexto JSON: " + JSON.stringify(ctx) },
        ],
        max_tokens: 80,
        temperature: 0.8,
      }),
    });
    if (!resp.ok) return fallback;
    const json = await resp.json();
    const txt = json?.choices?.[0]?.message?.content?.trim?.();
    if (!txt) return fallback;
    return txt.replace(/^["']|["']$/g, "").slice(0, 180);
  } catch {
    return fallback;
  }
}

const FALLBACK_BODIES: Record<string, (ctx: any) => string> = {
  streak_risk: (c) => `Você está há ${c?.days ?? 1} dia(s) sem estudar — não perca sua sequência!`,
  mission_pending: (c) => `Faltam ${c?.pending ?? 1} missões hoje. 10 minutinhos resolvem.`,
  weekly_goal: () => "Seu ritmo da semana caiu. Bora retomar hoje pra não atrasar o plano.",
  review_due: (c) => `${c?.due ?? 1} revisões te esperando. Revise antes de esquecer!`,
  ranking_move: (c) => `Você subiu ${c?.positions ?? 1} posições no ranking. Continua assim!`,
  live_starting: (c) => `${c?.title ?? "Uma aula ao vivo"} começa agora. Vem que tá rolando!`,
  new_lesson: (c) => `Nova aula de ${c?.subject ?? "estudos"} disponível pra você.`,
  friend_passed_you: (c) => `${c?.friend ?? "Seu amigo"} acabou de te ultrapassar no ranking. Revanche?`,
};

export const createSmartNotification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => SmartInput.parse(d))
  .handler(async ({ data, context }) => {
    // dedupe: don't insert same type within last 6h
    const sixHoursAgo = new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString();
    const { data: recent } = await context.supabase
      .from("notifications")
      .select("id")
      .eq("user_id", context.userId)
      .eq("type", data.type)
      .gte("created_at", sixHoursAgo)
      .limit(1);
    if (recent && recent.length > 0) return { ok: true, skipped: "deduped" };

    const tpl = TEMPLATES[data.type];
    const fallback = FALLBACK_BODIES[data.type](data.context);
    const body = await aiPersonalize(tpl.system, data.context, fallback);

    const { data: inserted, error } = await context.supabase
      .from("notifications")
      .insert({
        user_id: context.userId,
        type: data.type,
        title: tpl.title,
        body,
        icon: tpl.icon,
        cta_label: tpl.cta_label,
        cta_to: tpl.cta_to,
        priority: tpl.priority,
        metadata: data.context as any,
      })
      .select("*")
      .single();
    if (error) throw error;
    return { ok: true, notification: inserted as unknown as DbNotification };
  });

export const unreadCount = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { count } = await context.supabase
      .from("notifications")
      .select("*", { count: "exact", head: true })
      .eq("user_id", context.userId)
      .eq("read", false);
    return { count: count ?? 0 };
  });
