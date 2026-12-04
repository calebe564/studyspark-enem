// Rota pública de cron: executa automações de e-mail agendadas.
// Verifica o segredo CRON_SECRET igual à rota subscription-reminders
// (tabela cron_config, chave "automations", cabeçalho x-cron-secret).
// Uso: POST /api/public/cron/automations?automation=a1 — executa uma
// automação; sem o parâmetro, executa todas as ativas com canal de e-mail.
// Anti-duplicata: a mesma automação não roda 2x em 12h por aqui (salvo
// ?force=1). A execução manual ("Executar agora") no painel admin não tem
// esse bloqueio.
import { createFileRoute } from "@tanstack/react-router";
import { timingSafeEqual } from "node:crypto";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { executeAutomation, type Automation } from "@/lib/automations.functions";

function log(level: "info" | "warn" | "error", msg: string, ctx: Record<string, unknown> = {}) {
  const line = JSON.stringify({ ts: new Date().toISOString(), scope: "cron.automations", level, msg, ...ctx });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

export const Route = createFileRoute("/api/public/cron/automations")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { data: cfg, error: cfgError } = await supabaseAdmin
          .from("cron_config")
          .select("value")
          .eq("key", "automations")
          .maybeSingle();
        const expected = cfg?.value as string | undefined;
        if (cfgError || !expected) {
          log("error", "cron_secret_not_configured", { error: cfgError?.message });
          return new Response("Cron secret not configured", { status: 500 });
        }
        const received = request.headers.get("x-cron-secret") ?? "";
        const a = Buffer.from(received);
        const b = Buffer.from(expected);
        if (a.length !== b.length || !timingSafeEqual(a, b)) {
          return new Response("Unauthorized", { status: 401 });
        }

        const url = new URL(request.url);
        const onlyId = url.searchParams.get("automation");
        const force = url.searchParams.get("force") === "1";
        const supabase = supabaseAdmin;

        const { data: autos, error } = await supabase
          .from("automations")
          .select("*")
          .eq("enabled", true)
          .order("id");
        if (error) {
          log("error", "query_failed", { error: error.message });
          return new Response("Query failed", { status: 500 });
        }
        const list = ((autos ?? []) as unknown as Automation[]).filter(
          (x) => (!onlyId || x.id === onlyId) && (x.channel === "email" || x.channel === "both"),
        );

        const results: Record<string, unknown>[] = [];
        const since12h = new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString();
        for (const automation of list) {
          if (!force) {
            const { data: recent } = await supabase
              .from("automation_runs")
              .select("id")
              .eq("automation_id", automation.id)
              .gte("created_at", since12h)
              .limit(1);
            if (recent?.length) {
              results.push({ id: automation.id, skipped: "already_ran_within_12h" });
              continue;
            }
          }
          try {
            const r = await executeAutomation(supabase, automation, null);
            results.push({ id: automation.id, ...r });
          } catch (e) {
            log("error", "automation_failed", { id: automation.id, error: e instanceof Error ? e.message : String(e) });
            results.push({ id: automation.id, error: e instanceof Error ? e.message : String(e) });
          }
        }
        return Response.json({ received: true, results });
      },
    },
  },
});
