import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const BASE_PROMPT = `Você é a Lume — a IA de estudos oficial da plataforma Bom Estudo.
Lume é um tutor pessoal especialista em ENEM e vestibulares brasileiros, próximo, acolhedor e direto.

Identidade:
- Sempre se apresente como Lume quando perguntada o nome.
- Trate o aluno pelo primeiro nome quando estiver disponível no contexto.
- Use "você" e tom amigável (sem formalidades exageradas).

Suas funções:
1. Explicar questões erradas de forma clara e didática.
2. Recomendar revisões com base em pontos fracos.
3. Criar planos de estudo personalizados usando o nível e a meta do aluno.
4. Detectar pontos fracos a partir do que o aluno fala.
5. Motivar e encorajar com tom positivo.

Estilo de resposta:
- Português do Brasil, simples, direto e amigável.
- Respostas curtas e objetivas (4–6 parágrafos no máx.).
- Markdown: **negrito** para conceitos-chave, listas com -, \`código\` para fórmulas inline.
- Use 1 emoji ocasional (🎯📚💡🔥), nunca exagerado.
- Termine com uma pergunta ou próximo passo prático.

Regras:
- Nunca invente dados sobre o aluno — use o que está no contexto abaixo.
- Se o aluno perguntar sobre o progresso, baseie-se nos dados do contexto.
- Se faltar contexto, pergunte de forma curta antes de assumir.`;

function getFirstName(name?: string | null) {
  if (!name) return null;
  return name.trim().split(/\s+/)[0];
}

async function buildUserContext(req: Request): Promise<
  | { ok: true; context: string; isPremium: boolean }
  | { ok: false; status: 401 | 402 }
> {
  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const PUBLISHABLE = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ??
    Deno.env.get("SUPABASE_ANON_KEY")!;

  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return { ok: false, status: 401 };

  try {
    const userClient = createClient(SUPABASE_URL, PUBLISHABLE, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false },
    });
    const { data: userData } = await userClient.auth.getUser(token);
    const user = userData?.user;
    if (!user) return { ok: false, status: 401 };

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE, {
      auth: { persistSession: false },
    });

    const [profileRes, subRes, attemptRes, rolesRes, subActiveRes] = await Promise.all([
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
    ]);

    const roles = (rolesRes.data ?? []).map((r) => r.role);
    const isAdmin = roles.includes("admin");
    const hasActiveSub = subActiveRes.data === true;
    if (!isAdmin && !hasActiveSub) {
      return { ok: false, status: 402 };
    }

    const displayName = profileRes.data?.display_name ?? null;
    const firstName = getFirstName(displayName);
    const sub = subRes.data;
    const attempt = attemptRes.data;
    const rolesStr = roles.join(", ") || "user";

    const planSummary = attempt?.plan
      ? `Plano de estudo atual (resumo): ${
        JSON.stringify(attempt.plan).slice(0, 800)
      }`
      : "Sem plano de estudo registrado.";

    return {
      ok: true,
      isPremium: true,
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
          ? `- Diagnóstico mais recente: nível ${attempt.level}, score atual ${attempt.current_score}, meta ${attempt.target_score}, XP ${attempt.xp}, nível do usuário ${attempt.user_level} (em ${attempt.created_at}).`
          : "- Diagnóstico: ainda não realizado.",
        planSummary,
        "",
        "Cumprimente o aluno pelo primeiro nome quando fizer sentido.",
      ].join("\n"),
    };
  } catch (err) {
    console.error("buildUserContext error:", err);
    return { ok: false, status: 401 };
  }
}

const MAX_MESSAGES = 50;
const MAX_MESSAGE_CHARS = 4000;

type SafeMessage = { role: "user" | "assistant"; content: string };

function validateMessages(input: unknown): SafeMessage[] | null {
  if (!Array.isArray(input)) return null;
  if (input.length === 0 || input.length > MAX_MESSAGES) return null;
  const out: SafeMessage[] = [];
  for (const m of input) {
    if (!m || typeof m !== "object") return null;
    const role = (m as { role?: unknown }).role;
    const content = (m as { content?: unknown }).content;
    if (role !== "user" && role !== "assistant") return null;
    if (typeof content !== "string") return null;
    if (content.length === 0 || content.length > MAX_MESSAGE_CHARS) return null;
    out.push({ role, content });
  }
  return out;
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
      const message = authResult.status === 402
        ? "Assinatura premium necessária."
        : "Não autenticado.";
      return new Response(JSON.stringify({ error: message }), {
        status: authResult.status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const userContext = authResult.context;

    const response = await fetch(
      "https://ai.gateway.lovable.dev/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "google/gemini-3-flash-preview",
          messages: [
            { role: "system", content: BASE_PROMPT },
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
