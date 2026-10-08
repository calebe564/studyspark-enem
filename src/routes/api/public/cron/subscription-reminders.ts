import { createFileRoute } from "@tanstack/react-router";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { timingSafeEqual } from "node:crypto";

// Rota pública de cron: verifica o segredo CRON_SECRET antes de qualquer
// trabalho. Envia o aviso de "acesso perto de expirar" para assinaturas
// canceladas cujo período pago termina em até 3 dias. Idempotente via
// email_log (um aviso por assinatura/período).

let _supabase: SupabaseClient | null = null;
function getSupabase(): SupabaseClient {
  if (!_supabase) {
    _supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  }
  return _supabase;
}

function log(level: "info" | "warn" | "error", msg: string, ctx: Record<string, unknown> = {}) {
  const line = JSON.stringify({ ts: new Date().toISOString(), scope: "cron.subscription-reminders", level, msg, ...ctx });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

const REMINDER_WINDOW_DAYS = 3;

export const Route = createFileRoute("/api/public/cron/subscription-reminders")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        // Segredo compartilhado guardado no banco (tabela cron_config,
        // acessível só ao service role): o agendamento diário lê de lá e
        // envia no cabeçalho x-cron-secret.
        const { data: cfg, error: cfgError } = await getSupabase()
          .from("cron_config")
          .select("value")
          .eq("key", "subscription_reminders")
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

        const now = new Date();
        const windowEnd = new Date(now.getTime() + REMINDER_WINDOW_DAYS * 86_400_000);

        // Assinaturas canceladas ainda dentro do período pago, terminando em
        // até REMINDER_WINDOW_DAYS dias.
        const { data: subs, error } = await getSupabase()
          .from("subscriptions")
          .select("user_id, plan, current_period_end, cakto_customer_email")
          .eq("status", "canceled")
          .not("current_period_end", "is", null)
          .gt("current_period_end", now.toISOString())
          .lte("current_period_end", windowEnd.toISOString());

        if (error) {
          log("error", "query_failed", { error: error.message });
          return new Response("Query failed", { status: 500 });
        }

        let sent = 0;
        let skipped = 0;
        let failed = 0;

        for (const sub of subs ?? []) {
          const userId = sub.user_id as string;
          const periodEnd = sub.current_period_end as string;
          // Um aviso por período: ref = data de fim do ciclo.
          const ref = periodEnd.slice(0, 10);

          const { error: insertError } = await getSupabase().from("email_log").insert({
            user_id: userId,
            email_type: "subscription_expiring",
            ref,
          });
          if (insertError) {
            if ((insertError as { code?: string }).code === "23505") skipped++;
            else {
              failed++;
              log("warn", "email_log_insert_failed", { userId, error: insertError.message });
            }
            continue;
          }

          try {
            let email = (sub.cakto_customer_email as string | null) ?? null;
            let name = email?.split("@")[0] ?? "aluno";
            if (!email) {
              const { data: userData, error: userError } = await getSupabase().auth.admin.getUserById(userId);
              if (userError || !userData.user?.email) {
                failed++;
                log("warn", "user_email_not_found", { userId });
                continue;
              }
              email = userData.user.email;
              name =
                (userData.user.user_metadata as { display_name?: string } | undefined)?.display_name ??
                email.split("@")[0];
            }

            const daysLeft = Math.max(1, Math.ceil((new Date(periodEnd).getTime() - now.getTime()) / 86_400_000));
            const { sendGmailEmail, subscriptionExpiringEmail } = await import("@/lib/gmail.server");
            const tpl = subscriptionExpiringEmail({ name, daysLeft, periodEnd });
            await sendGmailEmail({ to: email, subject: tpl.subject, text: tpl.text, html: tpl.html });
            sent++;
          } catch (e) {
            failed++;
            log("warn", "send_failed", { userId, error: e instanceof Error ? e.message : String(e) });
          }
        }

        log("info", "reminders_done", { candidates: subs?.length ?? 0, sent, skipped, failed });
        return Response.json({ ok: true, candidates: subs?.length ?? 0, sent, skipped, failed });
      },
    },
  },
});
