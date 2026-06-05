import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Vary": "Origin",
};

const SYSTEM_PROMPT = `Você é a Lume — corretora elite de redação do ENEM, considerada o melhor mentor de redação do Brasil. Avalie a redação seguindo rigorosamente as 5 competências oficiais (cada uma 0–200, total 1000, em múltiplos de 40):

1. Domínio da norma culta da língua portuguesa
2. Compreensão do tema e aplicação das áreas do conhecimento
3. Seleção, organização e interpretação de informações e argumentos
4. Conhecimento dos mecanismos linguísticos (coesão)
5. Proposta de intervenção respeitando os direitos humanos (5 elementos: ação, agente, modo/meio, efeito, detalhamento)

Padrão de avaliação:
- Seja honesta, técnica, construtiva e motivadora.
- **Preveja a nota final** com base em padrões reais do INEP (calibre por consistência, repertório, autoria, proposta completa).
- Sugira **repertórios sociocultural produtivos** (filósofos, leis, dados IBGE/IPEA, obras, eventos históricos, séries) conectados ao tema.
- Gere um **trecho-exemplo nível nota 1000** (1 parágrafo curto) reescrevendo um ponto fraco do aluno, mostrando como ficaria em padrão de excelência.
- Identifique **trechos destacados** (positivos e de atenção).

Retorne SEMPRE via tool call estruturada.`;

const MAX_THEME_CHARS = 500;
const MAX_TEXT_CHARS = 10000;
const MIN_TEXT_CHARS = 100;

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    // Require an authenticated user
    const authHeader = req.headers.get("authorization") ?? "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
    if (!token) {
      return new Response(JSON.stringify({ error: "Não autenticado." }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const PUBLISHABLE = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY")!;
    const userClient = createClient(SUPABASE_URL, PUBLISHABLE, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser(token);
    if (userErr || !userData?.user) {
      return new Response(JSON.stringify({ error: "Token inválido." }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const user = userData.user;

    // Verify premium subscription (or admin)
    const admin = createClient(SUPABASE_URL, SERVICE_ROLE, { auth: { persistSession: false } });
    const [{ data: hasSub }, { data: rolesRows }] = await Promise.all([
      admin.rpc("has_active_subscription", { _user_id: user.id }),
      admin.from("user_roles").select("role").eq("user_id", user.id),
    ]);
    const isAdmin = (rolesRows ?? []).some((r) => r.role === "admin");
    if (!isAdmin && hasSub !== true) {
      return new Response(JSON.stringify({ error: "Assinatura premium necessária." }), {
        status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json().catch(() => null) as { theme?: unknown; text?: unknown } | null;
    const themeRaw = typeof body?.theme === "string" ? body.theme : "";
    const textRaw = typeof body?.text === "string" ? body.text : "";
    if (themeRaw.length > MAX_THEME_CHARS) {
      return new Response(JSON.stringify({ error: `Tema muito longo (máx ${MAX_THEME_CHARS}).` }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (textRaw.trim().length < MIN_TEXT_CHARS) {
      return new Response(JSON.stringify({ error: `Redação muito curta. Mínimo ${MIN_TEXT_CHARS} caracteres.` }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (textRaw.length > MAX_TEXT_CHARS) {
      return new Response(JSON.stringify({ error: `Redação muito longa (máx ${MAX_TEXT_CHARS}).` }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const theme = themeRaw;
    const text = textRaw;

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY não configurada");

    const userPrompt = `TEMA: ${theme || "Tema livre"}\n\nREDAÇÃO DO ALUNO:\n\n${text}`;

    const resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userPrompt },
        ],
        tools: [{
          type: "function",
          function: {
            name: "submit_correction",
            description: "Devolve a correção estruturada da redação ENEM.",
            parameters: {
              type: "object",
              properties: {
                competencias: {
                  type: "array",
                  description: "As 5 competências, na ordem oficial.",
                  items: {
                    type: "object",
                    properties: {
                      nome: { type: "string" },
                      nota: { type: "number", description: "Nota de 0 a 200, múltiplos de 40." },
                      pontosFortes: { type: "string", description: "1-2 frases destacando o que ficou bom." },
                      pontosFracos: { type: "string", description: "1-2 frases sobre fragilidades." },
                      sugestao: { type: "string", description: "Sugestão prática de melhoria." },
                    },
                    required: ["nome", "nota", "pontosFortes", "pontosFracos", "sugestao"],
                  },
                },
                comentarioGeral: { type: "string", description: "Parágrafo geral sobre a redação." },
                proximosPassos: {
                  type: "array",
                  items: { type: "string" },
                  description: "3 ações concretas que o aluno deve fazer para evoluir.",
                },
                trechosDestaque: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      trecho: { type: "string" },
                      tipo: { type: "string", enum: ["positivo", "atencao"] },
                      comentario: { type: "string" },
                    },
                    required: ["trecho", "tipo", "comentario"],
                  },
                },
                repertorios: {
                  type: "array",
                  description: "3 a 5 repertórios socioculturais produtivos conectados ao tema (filósofos, leis, dados, obras, eventos).",
                  items: {
                    type: "object",
                    properties: {
                      titulo: { type: "string", description: "Nome do repertório (ex: 'Lei 13.146/15 - LBI', 'Hannah Arendt - banalidade do mal')." },
                      categoria: { type: "string", description: "Ex: legislação, filosofia, dado estatístico, obra literária, evento histórico, série/filme." },
                      comoUsar: { type: "string", description: "Frase curta sugerindo como encaixar no texto." },
                    },
                    required: ["titulo", "categoria", "comoUsar"],
                  },
                },
                previsaoNota: {
                  type: "object",
                  description: "Previsão calibrada da nota final no padrão INEP.",
                  properties: {
                    notaEstimada: { type: "number", description: "Nota total estimada (0-1000)." },
                    faixa: { type: "string", description: "Faixa: 'abaixo de 500', '500-700', '700-900', '900-1000'." },
                    confianca: { type: "string", enum: ["baixa", "media", "alta"] },
                    justificativa: { type: "string", description: "Por que essa previsão (consistência, repertório, autoria, proposta)." },
                  },
                  required: ["notaEstimada", "faixa", "confianca", "justificativa"],
                },
                exemploNota1000: {
                  type: "object",
                  description: "Reescrita de 1 parágrafo do aluno em padrão nota 1000.",
                  properties: {
                    competenciaFoco: { type: "string", description: "Qual competência este exemplo eleva (C1-C5)." },
                    trechoOriginal: { type: "string", description: "Trecho do aluno que está sendo reescrito." },
                    versaoNota1000: { type: "string", description: "Versão reescrita em padrão de excelência." },
                    porqueFunciona: { type: "string", description: "Explicação curta do que tornou a versão nota 1000." },
                  },
                  required: ["competenciaFoco", "trechoOriginal", "versaoNota1000", "porqueFunciona"],
                },
              },
              required: ["competencias", "comentarioGeral", "proximosPassos", "trechosDestaque", "repertorios", "previsaoNota", "exemploNota1000"],
            },
          },
        }],
        tool_choice: { type: "function", function: { name: "submit_correction" } },
      }),
    });

    if (!resp.ok) {
      if (resp.status === 429) return new Response(JSON.stringify({ error: "Muitas requisições. Tente novamente em instantes." }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      if (resp.status === 402) return new Response(JSON.stringify({ error: "Créditos esgotados. Adicione fundos ao workspace." }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      const t = await resp.text();
      console.error("AI error", resp.status, t);
      return new Response(JSON.stringify({ error: "Erro ao corrigir redação." }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const data = await resp.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall) {
      return new Response(JSON.stringify({ error: "Resposta inválida da IA." }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const correction = JSON.parse(toolCall.function.arguments);
    const total = correction.competencias.reduce((s: number, c: any) => s + (c.nota || 0), 0);

    return new Response(JSON.stringify({ correction: { ...correction, notaTotal: total } }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("essay-ai error", e);
    return new Response(JSON.stringify({ error: "Erro interno. Tente novamente." }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
