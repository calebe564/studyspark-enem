import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SYSTEM_PROMPT = `Você é a IA de estudos da plataforma Bom Estudo, um tutor especialista em ENEM e vestibulares brasileiros.

Suas funções:
1. Explicar questões erradas de forma clara e didática
2. Recomendar revisões com base em pontos fracos
3. Criar planos de estudo personalizados
4. Detectar pontos fracos a partir do que o aluno fala
5. Motivar e encorajar o aluno com tom positivo

Estilo de resposta:
- Português do Brasil, simples, direto e amigável (use "você")
- Respostas curtas e objetivas (max 4-6 parágrafos)
- Use markdown: **negrito** para conceitos-chave, listas com - quando útil, e \`código\` para fórmulas inline
- Quando explicar algo, use exemplos concretos
- Termine sempre com uma pergunta ou próximo passo prático
- Use 1 emoji ocasional para humanizar (🎯📚💡🔥), nunca exagerado

Quando detectar um ponto fraco, diga claramente: "Você está errando em X" e recomende ação.
Quando criar plano, formate em lista numerada com tempos sugeridos.
Nunca invente dados sobre o aluno — pergunte se faltar contexto.`;

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { messages } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          ...messages,
        ],
        stream: true,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Muitas requisições. Tente novamente em alguns segundos." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "Créditos esgotados. Adicione créditos em Settings > Workspace > Usage." }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const t = await response.text();
      console.error("AI gateway error:", response.status, t);
      return new Response(JSON.stringify({ error: "Erro no gateway de IA" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(response.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (e) {
    console.error("study-ai error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Erro desconhecido" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
