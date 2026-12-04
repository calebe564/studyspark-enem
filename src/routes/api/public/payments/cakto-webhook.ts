import { createFileRoute } from "@tanstack/react-router";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { timingSafeEqual } from "node:crypto";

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

function extractEmail(data: Record<string, unknown>): string | undefined {
  const customer = (data.customer ?? data.buyer ?? data.client) as Record<string, unknown> | undefined;
  return (
    pick(data, ["customer_email", "buyer_email", "email"]) ??
    (customer ? pick(customer, ["email"]) : undefined)
  );
}

function extractTransactionId(data: Record<string, unknown>): string | undefined {
  return pick(data, ["id", "transaction_id", "order_id", "subscription_id", "sale_id"]);
}

function extractPlanRef(data: Record<string, unknown>): string | undefined {
  const product = (data.product ?? data.offer) as Record<string, unknown> | undefined;
  return (
    pick(data, ["product_id", "offer_id"]) ??
    (product ? pick(product, ["id", "short_id"]) : undefined)
  );
}

const PLAN_LABELS: Record<string, string> = {
  premium_monthly: "Premium mensal",
  premium_annual: "Premium anual",
  premium_yearly: "Premium anual",
  elite_monthly: "Elite mensal",
  elite_annual: "Elite anual",
  elite_yearly: "Elite anual",
  pro_monthly: "Premium mensal",
  pro_yearly: "Premium anual",
};

const KNOWN_PLAN_SLUGS = new Set([
  "premium_monthly",
  "premium_annual",
  "premium_yearly",
  "elite_monthly",
  "elite_annual",
  "elite_yearly",
  "pro_monthly",
  "pro_yearly",
]);

/**
 * Converte a referência crua da Cakto (product_id/offer_id/nome) em um slug
 * de plano reconhecido pelo app (ex.: "premium_annual"). Sem isso, o campo
 * subscriptions.plan guarda um código interno e quebra tier, label e receita.
 */
function resolvePlanSlug(data: Record<string, unknown>): string | undefined {
  const product = (data.product ?? data.offer) as Record<string, unknown> | undefined;
  const candidates: string[] = [];
  const push = (v: unknown) => {
    if (typeof v === "string" && v.length > 0) candidates.push(v);
  };
  push(data.plan);
  push(data.plan_name);
  push(data.product_id);
  push(data.offer_id);
  if (product) {
    push(product.slug);
    push(product.name);
    push(product.id);
    push(product.short_id);
  }

  const normalized = candidates.map((c) => c.toLowerCase().trim());
  for (const c of normalized) {
    if (KNOWN_PLAN_SLUGS.has(c)) return c;
  }

  for (const c of normalized) {
    const tier = c.includes("elite") ? "elite" : c.includes("premium") || c.includes("pro") ? "premium" : undefined;
    if (!tier) continue;
    const isAnnual = /anual|annual|year|ano/.test(c);
    const isMonthly = /mensal|monthly|month|m[eê]s/.test(c);
    if (isAnnual) return `${tier}_annual`;
    if (isMonthly) return `${tier}_monthly`;
    return tier;
  }

  return extractPlanRef(data);
}

function buildEventKey(eventType: string, data: Record<string, unknown>): string {
  const txId = extractTransactionId(data) ?? "no-tx-id";
  const period = pick(data, ["current_period_end", "renewed_at", "created_at"]) ?? "";
  return `${eventType}:${txId}:${period}`;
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
  email: string;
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
      cakto_customer_email: opts.email,
      plan: opts.planRef ?? null,
      status: opts.status,
      current_period_end: periodEnd,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );
  if (error) throw new Error(`upsert subscriptions failed: ${error.message}`);
}

// Fim do ciclo pago: usa a data da próxima cobrança informada pela Cakto;
// senão deriva do ciclo do plano (anual = +1 ano, demais = +1 mês) a partir
// da data de pagamento (ou agora).
function computePeriodEnd(data: Record<string, unknown>, planSlug: string | null | undefined): string {
  const sub = (data.subscription ?? {}) as Record<string, unknown>;
  const explicit = [sub.next_payment_date, sub.nextPaymentDate, sub.current_period_end, data.next_payment_date]
    .find((v) => typeof v === "string" && !Number.isNaN(Date.parse(v as string))) as string | undefined;
  if (explicit) return new Date(explicit).toISOString();
  const paidRaw = [data.paidAt, data.paid_at, data.createdAt, data.created_at]
    .find((v) => typeof v === "string" && !Number.isNaN(Date.parse(v as string))) as string | undefined;
  const base = paidRaw ? new Date(paidRaw) : new Date();
  const annual = /annual|yearly/.test(planSlug ?? "");
  const end = new Date(base);
  if (annual) end.setUTCFullYear(end.getUTCFullYear() + 1);
  else end.setUTCMonth(end.getUTCMonth() + 1);
  return end.toISOString();
}

export function caktoSubscriptionStatusForEvent(
  eventType: string,
): "active" | "canceled" | "past_due" | null {
  if (["purchase_approved", "subscription_created", "subscription_renewed"].includes(eventType)) {
    return "active";
  }
  if (["subscription_canceled", "refund", "chargeback"].includes(eventType)) return "canceled";
  if (["subscription_delayed", "subscription_renewal_refused", "purchase_refused"].includes(eventType)) {
    return "past_due";
  }
  return null;
}

async function dispatch(eventType: string, data: Record<string, unknown>) {
  const email = extractEmail(data);
  const txId = extractTransactionId(data) ?? "unknown";
  const planRef = resolvePlanSlug(data);

  if (!email) {
    log("warn", "no_email_in_payload", { eventType, txId });
    return { skipped: "no_email_found" as const };
  }

  const userId = await findUserIdByEmail(email);
  if (!userId) {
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
    // E-mail de confirmação: melhor esforço, nunca derruba o webhook.
    // A idempotência do evento (claimEvent) garante envio único por compra.
    try {
      const { sendGmailEmail, subscriptionConfirmedEmail } = await import("@/lib/gmail.server");
      const planLabel = PLAN_LABELS[planRef ?? ""] ?? planRef ?? "Premium";
      const tpl = subscriptionConfirmedEmail({ name: email.split("@")[0], planLabel, periodEnd });
      await sendGmailEmail({ to: email, subject: tpl.subject, text: tpl.text, html: tpl.html });
    } catch (e) {
      log("warn", "confirmation_email_failed", { txId, error: e instanceof Error ? e.message : String(e) });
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