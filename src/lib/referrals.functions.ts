// Sistema de indicação viral — server functions.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const AI_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const MODEL = "google/gemini-3-flash-preview";

export type ReferralDashboard = {
  code: string;
  link: string;
  stats: {
    total_invites: number;
    total_converted: number;
    total_xp: number;
    current_streak_days: number;
    weekly_converted: number;
    badges: string[];
  };
  recent: Array<{
    id: string;
    status: string;
    created_at: string;
    converted_at: string | null;
    xp_awarded: number;
    invited_name: string | null;
  }>;
  tiers: Array<{ req: number; label: string; reward: string; unlocked: boolean }>;
};

export type RankingRow = {
  user_id: string;
  display_name: string | null;
  avatar_url: string | null;
  total_converted: number;
  weekly_converted: number;
  total_xp: number;
  badges: string[];
};

const TIERS = [
  { req: 1, label: "Recrutador", reward: "+100 moedas" },
  { req: 3, label: "Acelerador", reward: "Avatar exclusivo" },
  { req: 5, label: "Embaixador", reward: "1 mês Premium" },
  { req: 10, label: "Influencer ENEM", reward: "3 meses Premium" },
  { req: 25, label: "Elite Convites", reward: "Premium vitalício" },
];

// ---------------- DASHBOARD ----------------
export const getMyReferralDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ReferralDashboard> => {
    const { supabase, userId } = context;

    // garantir código
    const { data: codeRow } = await supabase
      .from("referral_codes")
      .select("code")
      .eq("user_id", userId)
      .maybeSingle();

    let code = codeRow?.code as string | undefined;
    if (!code) {
      const { data: rpcCode, error: rpcErr } = await supabase.rpc("ensure_referral_code", { _user_id: userId });
      if (rpcErr) throw rpcErr;
      code = rpcCode as string;
    }

    const { data: stats } = await supabase
      .from("referral_stats")
      .select("total_invites,total_converted,total_xp,current_streak_days,weekly_converted,badges")
      .eq("user_id", userId)
      .maybeSingle();

    // PII columns (invited_email, ip_address, device_hash, user_agent) are
    // intentionally excluded — the referrer must never read them. Reads go
    // through the service-role client because referrers no longer have RLS
    // SELECT access to the referrals table directly.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: recent } = await supabaseAdmin
      .from("referrals")
      .select("id,status,created_at,converted_at,xp_awarded,invited_user_id")
      .eq("referrer_id", userId)
      .order("created_at", { ascending: false })
      .limit(20);

    // join nomes manualmente
    const invitedIds = (recent ?? []).map(r => r.invited_user_id).filter(Boolean) as string[];
    const names: Record<string, string | null> = {};
    if (invitedIds.length) {
      const { data: profs } = await supabase.from("profiles").select("id,display_name").in("id", invitedIds);
      for (const p of profs ?? []) names[p.id] = p.display_name;
    }

    const totalConv = stats?.total_converted ?? 0;
    return {
      code: code!,
      link: `${process.env.SITE_URL ?? "https://studyspark-enem.lovable.app"}/invite/${code}`,
      stats: {
        total_invites: stats?.total_invites ?? 0,
        total_converted: totalConv,
        total_xp: stats?.total_xp ?? 0,
        current_streak_days: stats?.current_streak_days ?? 0,
        weekly_converted: stats?.weekly_converted ?? 0,
        badges: (stats?.badges as string[]) ?? [],
      },
      recent: (recent ?? []).map(r => ({
        id: r.id,
        status: r.status,
        created_at: r.created_at,
        converted_at: r.converted_at,
        xp_awarded: r.xp_awarded,
        invited_name: r.invited_user_id ? names[r.invited_user_id] ?? null : null,
      })),
      tiers: TIERS.map(t => ({ ...t, unlocked: totalConv >= t.req })),
    };
  });

// ---------------- LOOKUP CODE (público) ----------------
export const getReferrerByCode = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ code: z.string().min(3).max(16) }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin
      .from("referral_codes")
      .select("user_id, code")
      .eq("code", data.code.toUpperCase())
      .maybeSingle();
    if (!row) return null;
    const { data: prof } = await supabaseAdmin
      .from("profiles")
      .select("display_name,avatar_url")
      .eq("id", row.user_id)
      .maybeSingle();
    const { data: stats } = await supabaseAdmin
      .from("referral_stats")
      .select("total_converted,badges")
      .eq("user_id", row.user_id)
      .maybeSingle();
    return {
      code: row.code,
      display_name: prof?.display_name ?? "Estudante Norta Academy",
      avatar_url: prof?.avatar_url ?? null,
      total_converted: stats?.total_converted ?? 0,
      badges: (stats?.badges as string[]) ?? [],
    };
  });

// ---------------- REGISTRAR + CONVERTER ----------------
// Chamado após signup. Idempotente.
export const claimReferral = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      code: z.string().min(3).max(16),
      device_hash: z.string().max(128).optional(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // pegar IP/UA via headers
    const { getRequestHeader, getRequestIP } = await import("@tanstack/react-start/server");
    const ip = getRequestIP({ xForwardedFor: true }) ?? "";
    const ua = (getRequestHeader("user-agent") ?? "").slice(0, 500);

    const code = data.code.toUpperCase();
    // register (cria pendente ou flag fraude)
    const { data: regId, error: regErr } = await supabaseAdmin.rpc("register_referral", {
      _code: code,
      _invited_user: userId,
      _ip: ip ?? "",
      _device: data.device_hash ?? "",
      _ua: ua ?? "",
    });
    if (regErr) throw regErr;
    if (!regId) return { ok: false, reason: "invalid_code" };

    // converte
    const { data: result, error: convErr } = await supabaseAdmin.rpc("convert_referral", {
      _invited_user: userId,
    });
    if (convErr) throw convErr;
    return { ok: true, result };
  });

// ---------------- RANKING ----------------
export const getReferralRanking = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) =>
    z.object({ scope: z.enum(["weekly", "all_time"]).default("weekly") }).parse(d ?? {}),
  )
  .handler(async ({ data }): Promise<RankingRow[]> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const col = data.scope === "weekly" ? "weekly_converted" : "total_converted";
    const { data: rows } = await supabaseAdmin
      .from("referral_stats")
      .select("user_id,total_converted,weekly_converted,total_xp,badges")
      .gt(col, 0)
      .order(col, { ascending: false })
      .limit(50);
    const ids = (rows ?? []).map(r => r.user_id);
    if (!ids.length) return [];
    const { data: profs } = await supabaseAdmin
      .from("profiles")
      .select("id,display_name,avatar_url")
      .in("id", ids);
    const profMap = new Map((profs ?? []).map(p => [p.id, p]));
    return (rows ?? []).map(r => ({
      user_id: r.user_id,
      display_name: profMap.get(r.user_id)?.display_name ?? "Estudante",
      avatar_url: profMap.get(r.user_id)?.avatar_url ?? null,
      total_converted: r.total_converted,
      weekly_converted: r.weekly_converted,
      total_xp: r.total_xp,
      badges: (r.badges as string[]) ?? [],
    }));
  });

// ---------------- IA: sugestões de mensagem ----------------
export const aiSuggestInviteMessages = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) return { messages: fallbackMessages() };

    const { data: prof } = await supabase
      .from("profiles")
      .select("display_name")
      .eq("id", userId)
      .maybeSingle();
    const name = prof?.display_name ?? "Estudante";

    const prompt = `Você é Lume IA do Norta Academy, plataforma EdTech para o ENEM.
Gere 3 mensagens curtas (máx 240 caracteres cada) de convite que ${name} pode enviar para amigos.
- Tom: jovem, animado, brasileiro, emoji.
- Mensagem 1: WhatsApp (pessoal, urgente).
- Mensagem 2: Instagram/TikTok (chamativa, com hashtags).
- Mensagem 3: genérica (educada, para qualquer canal).
Use {{LINK}} como placeholder do link.
Responda APENAS JSON: {"messages":[{"channel":"whatsapp","text":"..."},{"channel":"social","text":"..."},{"channel":"generico","text":"..."}]}`;

    try {
      const res = await fetch(AI_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: MODEL,
          messages: [{ role: "user", content: prompt }],
          response_format: { type: "json_object" },
        }),
      });
      if (!res.ok) return { messages: fallbackMessages() };
      const json = await res.json();
      const content = json.choices?.[0]?.message?.content ?? "{}";
      const parsed = JSON.parse(content);
      if (Array.isArray(parsed.messages)) return { messages: parsed.messages.slice(0, 3) };
      return { messages: fallbackMessages() };
    } catch {
      return { messages: fallbackMessages() };
    }
  });

function fallbackMessages() {
  return [
    { channel: "whatsapp", text: "🚀 Tô estudando pro ENEM no Norta Academy e tá MUITO bom! Bora junto? Use meu link e ganha bônus: {{LINK}}" },
    { channel: "social", text: "Quem tá na correria do ENEM 2026 precisa conhecer isso 👇 plano de estudos com IA, simulados e ranking. Entra pelo meu link: {{LINK}} #ENEM2026 #NortaAcademy" },
    { channel: "generico", text: "Oi! Encontrei uma plataforma top pra estudar pro ENEM, com IA personalizada. Usa meu convite que liberamos benefícios extras: {{LINK}}" },
  ];
}
