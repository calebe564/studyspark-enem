// "Saúde do sistema" do painel super-admin — antes era um texto estático
// ("ainda não está integrado. Em breve."). Agora cada linha é uma checagem
// real no banco ao vivo: banco de dados, webhooks Cakto/Stripe (falhas nas
// últimas 24h) e erros da aplicação.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ensureSuperAdmin } from "./role-guard.server";

export type HealthStatus = "ok" | "warn" | "error";
export type HealthCheck = {
  service: string;
  status: HealthStatus;
  detail: string;
};

export const getSystemHealth = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ checks: HealthCheck[]; checkedAt: string }> => {
    await ensureSuperAdmin(context.userId, { resource: "super-admin:system-health" });
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const checks: HealthCheck[] = [];

    // Banco de dados + volume
    try {
      const [profiles, subs] = await Promise.all([
        supabaseAdmin.from("profiles").select("id", { count: "exact", head: true }),
        supabaseAdmin
          .from("subscriptions")
          .select("id", { count: "exact", head: true })
          .in("status", ["active", "trialing"]),
      ]);
      if (profiles.error || subs.error) throw new Error(profiles.error?.message ?? subs.error?.message);
      checks.push({
        service: "Banco de dados",
        status: "ok",
        detail: `Respondendo · ${profiles.count ?? 0} usuários · ${subs.count ?? 0} assinaturas ativas`,
      });
    } catch (e) {
      checks.push({
        service: "Banco de dados",
        status: "error",
        detail: `Falha na consulta: ${e instanceof Error ? e.message : String(e)}`,
      });
    }

    // Webhook Cakto — falhas e pagamentos sem conta (últimas 24h)
    try {
      const [failed, unmatched] = await Promise.all([
        supabaseAdmin
          .from("cakto_webhook_events")
          .select("id", { count: "exact", head: true })
          .eq("status", "failed")
          .gte("created_at", since24h),
        supabaseAdmin
          .from("cakto_webhook_events")
          .select("id", { count: "exact", head: true })
          .eq("status", "skipped")
          .eq("error_message", "user_not_found")
          .gte("created_at", since24h),
      ]);
      const failedCount = failed.count ?? 0;
      const unmatchedCount = unmatched.count ?? 0;
      checks.push({
        service: "Webhook Cakto",
        status: failedCount > 0 ? "error" : unmatchedCount > 0 ? "warn" : "ok",
        detail:
          failedCount > 0
            ? `${failedCount} evento(s) com falha nas últimas 24h`
            : unmatchedCount > 0
              ? `${unmatchedCount} pagamento(s) sem conta vinculada nas últimas 24h — ver Assinaturas`
              : "Sem falhas nas últimas 24h",
      });
    } catch (e) {
      checks.push({
        service: "Webhook Cakto",
        status: "error",
        detail: `Falha na consulta: ${e instanceof Error ? e.message : String(e)}`,
      });
    }

    // Webhook Stripe — falhas nas últimas 24h
    try {
      const { count, error } = await supabaseAdmin
        .from("stripe_webhook_events")
        .select("id", { count: "exact", head: true })
        .eq("status", "failed")
        .gte("created_at", since24h);
      if (error) throw new Error(error.message);
      checks.push({
        service: "Webhook Stripe",
        status: (count ?? 0) > 0 ? "error" : "ok",
        detail: (count ?? 0) > 0 ? `${count} evento(s) com falha nas últimas 24h` : "Sem falhas nas últimas 24h",
      });
    } catch (e) {
      checks.push({
        service: "Webhook Stripe",
        status: "error",
        detail: `Falha na consulta: ${e instanceof Error ? e.message : String(e)}`,
      });
    }

    // Erros da aplicação — últimas 24h
    try {
      const { count, error } = await supabaseAdmin
        .from("app_error_logs")
        .select("id", { count: "exact", head: true })
        .gte("created_at", since24h);
      if (error) throw new Error(error.message);
      const n = count ?? 0;
      checks.push({
        service: "Erros da aplicação",
        status: n === 0 ? "ok" : n > 50 ? "error" : "warn",
        detail: n === 0 ? "Nenhum erro registrado nas últimas 24h" : `${n} erro(s) nas últimas 24h`,
      });
    } catch (e) {
      checks.push({
        service: "Erros da aplicação",
        status: "error",
        detail: `Falha na consulta: ${e instanceof Error ? e.message : String(e)}`,
      });
    }

    return { checks, checkedAt: new Date().toISOString() };
  });
