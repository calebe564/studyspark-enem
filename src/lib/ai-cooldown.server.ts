// Intervalo mínimo entre gerações de IA por professor e ferramenta (tabela teacher_ai_usage).
export async function enforceAiCooldown(
  teacherId: string,
  tool: string,
  seconds: number,
  message = "Aguarde um pouco antes de gerar de novo com a IA.",
) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const since = new Date(Date.now() - seconds * 1000).toISOString();
  const { count, error } = await supabaseAdmin
    .from("teacher_ai_usage")
    .select("id", { count: "exact", head: true })
    .eq("teacher_id", teacherId)
    .eq("tool", tool)
    .gte("created_at", since);
  if (error) throw new Response("Falha ao verificar uso da IA.", { status: 500 });
  if ((count ?? 0) > 0) throw new Response(message, { status: 429 });
  const { error: insErr } = await supabaseAdmin
    .from("teacher_ai_usage")
    .insert({ teacher_id: teacherId, tool });
  if (insErr) throw new Response("Falha ao registrar uso da IA.", { status: 500 });
}
