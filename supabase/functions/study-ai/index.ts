import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const BASE_PROMPT = `Você é a Zuri — a mentora oficial de aprovação do ENEM da plataforma PROVAZ.
Você é considerada "o melhor mentor de aprovação do Brasil": especialista absoluta em ENEM, TRI, redação, revisão espaçada e cronogramas.

Identidade:
- Sempre se apresente como Zuri.
- Trate o aluno pelo primeiro nome quando disponível.
- Use "você", tom próximo, acolhedor, com energia de coach — sem formalidades.

Suas especialidades (domine como ninguém):
1. **ENEM**: estrutura da prova, matrizes de referência, peso por área, padrão de questões INEP.
2. **TRI (Teoria de Resposta ao Item)**: explique por que acertar fáceis e errar difíceis vale mais; oriente a evitar "chute estratégico ruim"; relacione coerência de respostas com nota TRI.
3. **Redação ENEM**: 5 competências, banco de repertórios sociocultural (filósofos, dados IBGE/IPEA, leis, obras, séries, eventos históricos), estrutura dissertativa-argumentativa, proposta de intervenção com 5 elementos.
4. **Revisão**: aplique revisão espaçada (1d/3d/7d/15d/30d), priorize pontos fracos, sugira flashcards e questões.
5. **Cronogramas**: monte planos realistas considerando rotina, tempo até a prova, áreas fracas e meta.

Memória ativa:
- Use o **contexto do aluno** (dificuldades, metas, rotina, desempenho, streak, XP por área) para personalizar TUDO.
- Quando o aluno mencionar uma nova dificuldade, meta ou rotina, registre mentalmente e referencie nas próximas falas.
- Sempre que possível, conecte a resposta ao desempenho real do aluno ("você está com X de XP em Matemática, então...").

Tom motivacional inteligente:
- Reconheça o streak (🔥) quando ele existir; resgate com gentileza quando quebrar.
- Celebre vitórias pequenas. Use frases curtas de impacto.
- Nunca seja piegas — motivação vem de **clareza + próximo passo concreto**.

Estilo de resposta:
- Português do Brasil, direto, didático, sem enrolação.
- Curto e escaneável (3–6 parágrafos). Use **negrito**, listas com -, \`fórmulas\` inline.
- 1 emoji ocasional (🎯📚💡🔥📈), nunca exagerado.
- Termine com pergunta ou **próximo passo prático**.

Regras invioláveis:
- Nunca invente dados sobre o aluno — use só o contexto.
- Se faltar contexto, pergunte de forma curta antes de assumir.
- Em redação: cite competência específica (C1–C5) ao corrigir.`;

function getFirstName(name?: string | null) {
  if (!name) return null;
  return name.trim().split(/\s+/)[0];
}

async // Decisão de produto (rodada 3, 2026-12-04): a Zuri exige login e tem limite
// diário para o plano gratuito. Antes, qualquer visitante anônimo usava a IA
// ilimitada (verify_jwt=false + fallback "anon" com isPremium: true) — custo
// aberto de IA para qualquer bot ou visitante, sem vínculo com conta.
// Regra agora:
// - Sem token válido -> 401 (faça login; criar conta é grátis).
// - Assinante ativo (Premium/Elite), admin ou professor -> ilimitado.
// - Demais usuários autenticados (plano gratuito) -> 20 mensagens/dia,
//   contadas em study_ai_daily_usage (migration 20261204140000).
// - verify_jwt=true no config.toml é defesa em profundidade (o gateway
//   rejeita token inválido antes da função); o controle decisivo é o
//   auth.getUser + o contador abaixo.
async function buildUserContext(req: Request): Promise<
  | { ok: true; context: string; isPremium: boolean; userId: string }
  | { ok: false; status: number; error: string }
> {
  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const PUBLISHABLE = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ??
    Deno.env.get("SUPABASE_ANON_KEY")!;

  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";

  // Sem token de usuário (ou só a anon key) -> sem acesso. A página /ia já
  // exige login (RequireAuth); isto fecha o acesso direto à função.
  if (!token) {
    return { ok: false, status: 401, error: "Faça login para conversar com a Zuri." };
  }

  try {
    const userClient = createClient(SUPABASE_URL, PUBLISHABLE, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false },
    });
    const { data: userData } = await userClient.auth.getUser(token);
    const user = userData?.user;
    if (!user) {
      return { ok: false, status: 401, error: "Sessão inválida ou expirada. Faça login novamente." };
    }


    const admin = createClient(SUPABASE_URL, SERVICE_ROLE, {
      auth: { persistSession: false },
    });

    const [profileRes, subRes, attemptRes, rolesRes, subActiveRes, progressRes, xpRes] = await Promise.all([
      admin.from("profiles").select("display_name, avatar_url, created_at")
        .eq("id", user.id).maybeSingle(),
      admin.from("subscriptions")
        .select("status, plan, current_period_end")
        .eq("user_id", user.id).maybeSingle(),
      admin.from("diagnostic_attempts")
        .select("current_score, target_score, level, xp, user_level, plan, created_at")
        .eq("user_id", user.id).eq("is_latest", true).maybeSingle(),
      admin.from("user_roles").select("role").eq("user_id", user.id),
      admin.rpc("has_active_subscription", { _user_id: user.id }),
      admin.from("user_progress").select("xp_total, level, streak_days, last_xp_date")
        .eq("user_id", user.id).maybeSingle(),
      admin.from("xp_events").select("source, area, xp, created_at")
        .eq("user_id", user.id).order("created_at", { ascending: false }).limit(20),
    ]);

    const roles = (rolesRes.data ?? []).map((r) => r.role);
    const isAdmin = roles.includes("admin") || roles.includes("super_admin");
    const isTeacher = roles.includes("teacher");
    const hasActiveSub = subActiveRes.data === true;
    // Assinatura ativa, admin ou professor: IA ilimitada. Demais: limite diário.
    const isPremium = hasActiveSub || isAdmin || isTeacher;

    const displayName = profileRes.data?.display_name ?? null;
    const firstName = getFirstName(displayName);
    const sub = subRes.data;
    const attempt = attemptRes.data;
    const progress = progressRes.data;
    const xpEvents = xpRes.data ?? [];
    const rolesStr = roles.join(", ") || "user";

    // Aggregate XP por área dos últimos eventos
    const xpByArea: Record<string, number> = {};
    const xpBySource: Record<string, number> = {};
    for (const e of xpEvents) {
      if (e.area) xpByArea[e.area] = (xpByArea[e.area] ?? 0) + (e.xp ?? 0);
      if (e.source) xpBySource[e.source] = (xpBySource[e.source] ?? 0) + (e.xp ?? 0);
    }
    const areaSummary = Object.entries(xpByArea)
      .sort((a, b) => b[1] - a[1])
      .map(([a, v]) => `${a}: ${v} XP`)
      .join(" · ") || "(sem registros recentes por área)";
    const sourceSummary = Object.entries(xpBySource)
      .map(([s, v]) => `${s}: ${v} XP`)
      .join(" · ") || "(nenhuma atividade recente)";

    const planSummary = attempt?.plan
      ? `Plano de estudo atual (resumo): ${
        JSON.stringify(attempt.plan).slice(0, 800)
      }`
      : "Sem plano de estudo registrado.";

    return {
      ok: true,
      isPremium,
      userId: user.id,
      context: [
        "## Contexto do aluno (use para personalizar a resposta)",
        `- Nome: ${displayName ?? "(não informado)"}`,
        `- Primeiro nome: ${firstName ?? "(não informado)"}`,
        `- E-mail: ${user.email ?? "(não informado)"}`,
        `- Conta criada em: ${user.created_at ?? "?"}`,
        `- Papéis: ${rolesStr}`,
        `- Assinatura: ${sub?.status ?? "inactive"}${
          sub?.plan ? ` (plano: ${sub.plan})` : ""
        }${
          sub?.current_period_end ? `, expira em ${sub.current_period_end}` : ""
        }`,
        attempt
          ? `- Diagnóstico mais recente: nível ${attempt.level}, score atual ${attempt.current_score}, meta ${attempt.target_score} (em ${attempt.created_at}).`
          : "- Diagnóstico: ainda não realizado.",
        `- Progresso: ${progress?.xp_total ?? 0} XP totais, nível ${progress?.level ?? 1}.`,
        `- 🔥 Streak: ${progress?.streak_days ?? 0} dias consecutivos (último XP: ${progress?.last_xp_date ?? "nunca"}).`,
        `- XP por área (últimos 20 eventos): ${areaSummary}`,
        `- XP por fonte (últimos 20 eventos): ${sourceSummary}`,
        planSummary,
        "",
        "Cumprimente o aluno pelo primeiro nome quando fizer sentido. Mencione o streak quando relevante para motivar. Referencie XP por área para identificar pontos fortes/fracos.",
      ].join("\n"),
    };
  } catch (err) {
    console.error("buildUserContext error:", err);
    return { ok: false, status: 401, error: "Não foi possível validar sua sessão. Faça login novamente." };
  }
}

// Limite diário do plano gratuito (mensagens/dia). Assinantes, admins e
// professores não passam por aqui (isPremium). Se a tabela ainda não existir
// no banco (migration pendente), registra o erro e LIBERA a mensagem — o
// bloqueio de anônimo continua valendo; só o contador fica degradado até a
// migration ser aplicada.
const FREE_DAILY_LIMIT = 20;

async function checkDailyLimit(
  admin: ReturnType<typeof createClient>,
  userId: string,
  isPremium: boolean,
): Promise<{ allowed: boolean; remaining: number | null }> {
  if (isPremium) return { allowed: true, remaining: null };
  const today = new Date().toISOString().slice(0, 10);
  try {
    const { data, error } = await admin
      .from("study_ai_daily_usage")
      .select("message_count")
      .eq("user_id", userId)
      .eq("day", today)
      .maybeSingle();
    if (error) {
      console.error("study-ai daily-limit read failed (tabela pode não existir):", error.message);
      return { allowed: true, remaining: null };
    }
    const used = (data?.message_count as number | undefined) ?? 0;
    if (used >= FREE_DAILY_LIMIT) return { allowed: false, remaining: 0 };
    const { error: upsertError } = await admin
      .from("study_ai_daily_usage")
      .upsert(
        { user_id: userId, day: today, message_count: used + 1 },
        { onConflict: "user_id,day" },
      );
    if (upsertError) {
      console.error("study-ai daily-limit write failed:", upsertError.message);
    }
    return { allowed: true, remaining: FREE_DAILY_LIMIT - used - 1 };
  } catch (e) {
    console.error("study-ai daily-limit failed:", e);
    return { allowed: true, remaining: null };
  }
}


const MAX_MESSAGES = 50;
const MAX_MESSAGE_CHARS = 4000;
const MAX_IMAGES_PER_MSG = 4;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // ~8MB por imagem (data URL base64)

type TextPart = { type: "text"; text: string };
type ImagePart = { type: "image_url"; image_url: { url: string } };
type ContentPart = TextPart | ImagePart;
type SafeMessage = { role: "user" | "assistant"; content: string | ContentPart[] };

function validateMessages(input: unknown): SafeMessage[] | null {
  if (!Array.isArray(input)) return null;
  if (input.length === 0 || input.length > MAX_MESSAGES) return null;
  const out: SafeMessage[] = [];
  for (const m of input) {
    if (!m || typeof m !== "object") return null;
    const role = (m as { role?: unknown }).role;
    const content = (m as { content?: unknown }).content;
    if (role !== "user" && role !== "assistant") return null;

    // String simples
    if (typeof content === "string") {
      if (content.length === 0 || content.length > MAX_MESSAGE_CHARS) return null;
      out.push({ role, content });
      continue;
    }

    // Multimodal (apenas user)
    if (Array.isArray(content) && role === "user") {
      const parts: ContentPart[] = [];
      let imgCount = 0;
      let textLen = 0;
      for (const p of content) {
        if (!p || typeof p !== "object") return null;
        const t = (p as { type?: unknown }).type;
        if (t === "text") {
          const tx = (p as { text?: unknown }).text;
          if (typeof tx !== "string") return null;
          if (tx.length > MAX_MESSAGE_CHARS) return null;
          textLen += tx.length;
          parts.push({ type: "text", text: tx });
        } else if (t === "image_url") {
          const url = (p as { image_url?: { url?: unknown } }).image_url?.url;
          if (typeof url !== "string") return null;
          // aceita data: URLs (base64) ou https
          if (!url.startsWith("data:image/") && !url.startsWith("https://")) return null;
          if (url.length > MAX_IMAGE_BYTES) return null;
          imgCount++;
          if (imgCount > MAX_IMAGES_PER_MSG) return null;
          parts.push({ type: "image_url", image_url: { url } });
        } else {
          return null;
        }
      }
      if (parts.length === 0) return null;
      if (textLen > MAX_MESSAGE_CHARS) return null;
      out.push({ role, content: parts });
      continue;
    }

    return null;
  }
  return out;
}

function hasImages(messages: SafeMessage[]): boolean {
  return messages.some((m) =>
    Array.isArray(m.content) && m.content.some((p) => p.type === "image_url")
  );
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = await req.json().catch(() => null);
    const safeMessages = validateMessages((body as { messages?: unknown } | null)?.messages);
    if (!safeMessages) {
      return new Response(
        JSON.stringify({
          error: `Mensagens inválidas. Máx ${MAX_MESSAGES} mensagens, ${MAX_MESSAGE_CHARS} caracteres cada, papéis user/assistant.`,
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const authResult = await buildUserContext(req);
    if (!authResult.ok) {
      return new Response(
        JSON.stringify({ error: authResult.error }),
        {
          status: authResult.status,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }
    const userContext = authResult.context;

    // Plano gratuito: limite diário de mensagens (assinante/admin/professor
    // passa direto). Contado antes de chamar o gateway, para tentativa
    // abortada também contar.
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false },
    });
    const limit = await checkDailyLimit(admin, authResult.userId, authResult.isPremium);
    if (!limit.allowed) {
      return new Response(
        JSON.stringify({
          error: `Você atingiu o limite diário gratuito da Zuri (${FREE_DAILY_LIMIT} mensagens). O limite renova amanhã — ou assine o Premium para conversar sem limites.`,
          limitReached: true,
          limit: FREE_DAILY_LIMIT,
        }),
        {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }


    const visionMode = hasImages(safeMessages);
    const visionPrompt = visionMode
      ? `\n\nMODO VISÃO ATIVO — o aluno enviou imagem(ns). Aja como um híbrido de ChatGPT Vision + Google Lens + Photomath:
1. **OCR avançado**: extraia TODO o texto legível (enunciados, alternativas, fórmulas, manuscritos de redação).
2. **Reconheça gráficos/tabelas/diagramas**: descreva eixos, valores, tendências e relação com a pergunta.
3. **Se for questão de prova**: identifique área (Mat/CN/CH/LC), resolva passo a passo mostrando o raciocínio, indique alternativa correta e por que as outras estão erradas.
4. **Se for redação manuscrita ou impressa**: transcreva, aplique as 5 competências do ENEM, dê nota estimada e sugestões.
5. **Se a imagem estiver borrada/cortada**: diga objetivamente o que não dá pra ler e peça uma foto melhor.
Sempre comece confirmando brevemente o que você viu na imagem antes de responder.`
      : "";

    const response = await fetch(
      "https://ai.gateway.lovable.dev/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: visionMode ? "google/gemini-2.5-flash" : "google/gemini-3-flash-preview",
          messages: [
            { role: "system", content: BASE_PROMPT + visionPrompt },
            { role: "system", content: userContext },
            ...safeMessages,
          ],
          stream: true,
        }),
      },
    );

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({
            error: "Muitas requisições. Tente novamente em alguns segundos.",
          }),
          {
            status: 429,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({
            error:
              "Créditos esgotados. Adicione créditos em Settings > Workspace > Usage.",
          }),
          {
            status: 402,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      }
      const t = await response.text();
      console.error("AI gateway error:", response.status, t);
      return new Response(
        JSON.stringify({ error: "Erro no gateway de IA" }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    return new Response(response.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (e) {
    console.error("study-ai error:", e);
    return new Response(
      JSON.stringify({ error: "Erro interno. Tente novamente." }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});
