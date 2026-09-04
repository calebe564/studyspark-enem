// Leitura dos erros registrados automaticamente pelo error-logging.ts.
// Acesso restrito a admin (a RLS da tabela já reforça isso no banco também).
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

// Tabelas criadas por migração e ainda ausentes nos tipos gerados do banco.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabaseAdmin as any;
import { ensureAdmin } from "./role-guard.server";

export type AppErrorLogRow = {
  id: string;
  message: string;
  stack: string | null;
  source: string;
  url: string | null;
  user_agent: string | null;
  user_id: string | null;
  created_at: string;
};

export const listAppErrorLogs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureAdmin(context.userId, { resource: "admin:error-logs" });

    const { data, error } = await db
      .from("app_error_logs")
      .select("id, message, stack, source, url, user_agent, user_id, created_at")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw new Response(error.message, { status: 500 });

    return { logs: (data ?? []) as unknown as AppErrorLogRow[] };
  });
