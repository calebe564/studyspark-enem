// Middleware de servidor: exige sessão autenticada E papel de professor
// (ou admin/super_admin). Usar em todas as escritas que criam/publicam
// conteúdo com selo de professor (cursos, questões, simulados, redações,
// avisos e certificados), já que essas funções usam o client de serviço
// (service role) e portanto ignoram o RLS.
import { createMiddleware } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const ALLOWED = ["teacher", "admin", "super_admin"];

export const requireTeacherRole = createMiddleware({ type: "function" })
  .middleware([requireSupabaseAuth])
  .server(async ({ next, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId);
    if (error) {
      console.error("[teacher-guard] falha ao carregar papéis", error);
      throw new Response("Falha ao validar permissões.", { status: 500 });
    }
    const roles = (data ?? []).map((r) => String(r.role));
    if (!roles.some((r) => ALLOWED.includes(r))) {
      throw new Response("Apenas professores podem executar esta ação.", { status: 403 });
    }
    return next({ context: { roles } });
  });
