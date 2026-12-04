import { createFileRoute } from "@tanstack/react-router";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { timingSafeEqual } from "node:crypto";
import {
  buildEventKey,
  caktoSubscriptionStatusForEvent,
  computePeriodEnd,
  extractCallbackToken,
  extractEmail,
  extractTransactionId,
  PLAN_LABELS,
  resolvePlanSlug,
} from "@/lib/cakto-shared";

let _supabase: SupabaseClient | null = null;
function getSupabase(): SupabaseClient {
  if (!_supabase) {
    _supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
    );
  }
  return _supabase;
}

function log(level: "info" | "warn" | "error", msg: string, ctx: Record<string, unknown> = {}) {
  const line = JSON.stringify({ ts: new Date().toISOString(), scope: "cakto.webhook", level, msg, ...ctx });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

function pick(obj: Record<string, unknown>, keys: string[]): string | undefined {
  for (const k of keys) {
    const v = obj[k];
    if (typeof v === "string" && v.length > 0) return v;
  }
  return undefined;
}

async function claimEvent(eventKey: string, eventType: string, payload: unknown) {
  const { error } = await getSupabase().from("cakto_webhook_events").insert({
    event_key: eventKey,
    event_type: eventType,
    status: "received",
    payload: payload as Record<string, unknown>,
  });
  if (!error) return { kind: "new" as const };
  const code = (error as { code?: string }).code;
  if (code === "23505") {
    const { data } = await getSupabase()
      .from("cakto_webhook_events")
      .select("status")
      .eq("event_key", eventKey)
      .maybeSingle();
    return { kind: "duplicate" as const, status: (data?.status as string) ?? "unknown" };
  }
  throw new Error(`Failed to record webhook event: ${error.message}`);
}

async function markEvent(eventKey: string, status: "processed" | "failed" | "skipped", errorMessage?: string) {
  const { error } = await getSupabase()
    .from("cakto_webhook_events")
    .update({ status, error_message: errorMessage ?? null, processed_at: new Date().toISOString() })
    .eq("event_key", eventKey);
  if (error) log("warn", "failed_to_mark_event", { eventKey, status, error: error.message });
}

async function findUserIdByEmail(email: string): Promise<string | null> {
  const { data, error } = await getSupabase().rpc("get_user_id_by_email", { _email: email });
  if (error) {
    log("warn", "find_user_by_email_failed", { error: error.message });
    return null;
  }
  return (data as string | null) ?? null;
}

/**
 * Resolve o comprador pelo token opaco `callback` gerado no checkout.
 * É o que permite liberar o acesso mesmo quando o e-mail do pagamento
 * difere do e-mail da conta — o token foi gerado para a sessão daquele
 * usuário, antes do pagamento.
 */
async function findUserIdByCallback(token: string): Promise<string | null> {
  const { data, error } = await getSupabase()
    .from("cakto_callbacks")
    .select("user_id")
    .eq("token", token)
    .maybeSingle();
  if (error) {
    log("warn", "find_user_by_callback_failed", { error: error.message });
    return null;
  }
  return (data?.user_id as string | null) ?? null;
}

async function markCallbackUsed(token: string, eventKey: string): Promise<void> {
  const { error } = await getSupabase()
    .from("cakto_callbacks")
    .update({ used_at: new Date().toISOString(), used_event_key: eventKey })
    .eq("token", token)
    .is("used_at", null);
  if (error) log("warn", "mark_callback_used_failed", { error: error.message });
}

async function getExistingPeriodEnd(userId: string): Promise<string | null> {
  const { data, error } = await getSupabase()
    .from("subscriptions")
    .select("current_period_end")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    log("warn", "read_existing_subscription_failed", { userId, error: error.message });
    return null;
  }
  return (data?.current_period_end as string | null) ?? null;
}

async function upsertActiveSubscription(opts: {
  userId: string;
  email: string | undefined;
  txId: string;
  planRef: string | undefined;
  status: "active" | "canceled" | "past_due";
  periodEnd?: string | null;
}) {
  // periodEnd undefined = payload não informou; preserva o fim do período já
  // registrado para não derrubar acesso pago (cancelamento) nem liberar acesso
  // sem limite (pagamento recusado).
  const periodEnd =
    opts.periodEnd !== undefined ? opts.periodEnd : await getExistingPeriodEnd(opts.userId);

  const { error } = await getSupabase().from("subscriptions").upsert(
    {
      user_id: opts.userId,
      cakto_transaction_id: opts.txId,
      cakto_customer_email: opts.email ?? null,
      plan: opts.planRef ?? null,
      status: opts.status,
      current_period_end: periodEnd,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );
  if (error) throw new Error(`upsert subscriptions failed: ${error.message}`);
}

async function dispatch(eventType: string, data: Record<string, unknown>) {
  const email = extractEmail(data);
  const txId = extractTransactionId(data) ?? "unknown";
  const planRef = resolvePlanSlug(data);
  const callbackToken = extractCallbackToken(data);

  // Identidade do comprador — nesta ordem:
  // 1) token `callback` do checkout (opaco, gerado para a sessão): resolve o
  //    usuário mesmo que o e-mail do pagamento difira do e-mail da conta;
  // 2) e-mail do pagamento (comportamento anterior).
  let userId: string | null = null;
  let resolvedBy: "callback" | "email" | null = null;
  if (callbackToken) {
    userId = await findUserIdByCallback(callbackToken);
    if (userId) resolvedBy = "callback";
  }
  if (!userId && email) {
    userId = await findUserIdByEmail(email);
    if (userId) resolvedBy = "email";
  }

  if (!userId) {
    if (!email && !callbackToken) {
      log("warn", "no_email_in_payload", { eventType, txId });
      return { skipped: "no_email_found" as const };
    }
    log("warn", "user_not_found_for_email", { eventType, email });
    return { skipped: "user_not_found" as const };
  }

  const targetStatus = caktoSubscriptionStatusForEvent(eventType);

  if (targetStatus === "active") {
    const periodEnd = computePeriodEnd(data, planRef);
    await upsertActiveSubscription({
      userId,
      email,
      txId,
      planRef,
      status: "active",
      periodEnd,
    });
    if (callbackToken && resolvedBy === "callback") {
      await markCallbackUsed(callbackToken, buildEventKey(eventType, data));
    }
    // E-mail de confirmação: melhor esforço, nunca derruba o webhook.
    // A idempotência do evento (claimEvent) garante envio único por compra.
    if (email) {
      try {
        const { sendGmailEmail, subscriptionConfirmedEmail } = await import("@/lib/gmail.server");
        const planLabel = PLAN_LABELS[planRef ?? ""] ?? planRef ?? "Premium";
        const tpl = subscriptionConfirmedEmail({ name: email.split("@")[0], planLabel, periodEnd });
        await sendGmailEmail({ to: email, subject: tpl.subject, text: tpl.text, html: tpl.html });
      } catch (e) {
        log("warn", "confirmation_email_failed", { txId, error: e instanceof Error ? e.message : String(e) });
      }
    }
    return { ok: true as const };
  }

  if (targetStatus === "canceled") {
    await upsertActiveSubscription({ userId, email, txId, planRef, status: "canceled" });
    return { ok: true as const };
  }

  if (targetStatus === "past_due") {
    // Recusa de pagamento NUNCA cria assinatura nova: sem um período pago
    // existente, marcar "past_due" sem current_period_end liberaria Premium
    // de graça. Só marca past_due em quem já tinha assinatura, preservando
    // o fim do período pago como limite do acesso.
    const existingPeriodEnd = await getExistingPeriodEnd(userId);
    if (!existingPeriodEnd) {
      log("warn", "refused_without_existing_subscription", { eventType, email, txId });
      return { skipped: "no_existing_subscription" as const };
    }
    await upsertActiveSubscription({ userId, email, txId, planRef, status: "past_due" });
    return { ok: true as const };
  }

  log("info", "event_unhandled", { eventType });
  return { skipped: "unhandled_type" as const };
}

export const Route = createFileRoute("/api/public/payments/cakto-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const startedAt = Date.now();
        let body: Record<string, unknown>;
        try {
          body = (await request.json()) as Record<string, unknown>;
        } catch {
          return new Response("Invalid JSON body", { status: 400 });
        }

        const expectedSecret = process.env.CAKTO_WEBHOOK_SECRET;
        if (!expectedSecret) {
          log("error", "webhook_secret_not_configured");
          return new Response("Webhook secret not configured", { status: 500 });
        }
        const receivedSecret = String(body.secret ?? "");
        const a = Buffer.from(receivedSecret);
        const b = Buffer.from(expectedSecret);
        const secretsMatch = a.length === b.length && timingSafeEqual(a, b);
        if (!secretsMatch) {
          log("warn", "invalid_secret", {
            ip: request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for"),
          });
          return new Response("Invalid secret", { status: 401 });
        }

        const eventType = String(body.event ?? "unknown");
        const data = (body.data ?? {}) as Record<string, unknown>;
        const eventKey = buildEventKey(eventType, data);

        let claim: Awaited<ReturnType<typeof claimEvent>>;
        try {
          // Nunca persistir o segredo do webhook no payload gravado no banco.
          const { secret: _caktoSecret, ...safeBody } = body;
          claim = await claimEvent(eventKey, eventType, safeBody);
        } catch (e) {
          log("error", "claim_failed", { error: e instanceof Error ? e.message : String(e) });
          return new Response("Idempotency store unavailable", { status: 500 });
        }
        if (claim.kind === "duplicate" && claim.status !== "failed") {
          log("info", "event_duplicate_ignored", { eventKey, priorStatus: claim.status });
          return Response.json({ received: true, duplicate: true });
        }

        try {
          const result = await dispatch(eventType, data);
          const skipped = "skipped" in result ? result.skipped : null;
          await markEvent(eventKey, skipped ? "skipped" : "processed", skipped ?? undefined);
          log("info", "event_processed", { eventKey, eventType, skipped, duration_ms: Date.now() - startedAt });
          return Response.json({ received: true, skipped: skipped ?? false });
        } catch (e) {
          const message = e instanceof Error ? e.message : String(e);
          await markEvent(eventKey, "failed", message);
          log("error", "event_processing_failed", { eventKey, eventType, error: message });
          return new Response("Webhook processing failed", { status: 500 });
        }
      },
    },
  },
});