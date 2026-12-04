import { createFileRoute } from "@tanstack/react-router";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  type StripeEnv,
  type VerifiedStripeEvent,
  createStripeClient,
  verifyWebhook,
  WebhookConfigurationError,
  WebhookSignatureError,
} from "@/lib/stripe.server";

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

// ---------------- Logging estruturado ----------------

function log(
  level: "info" | "warn" | "error",
  msg: string,
  ctx: Record<string, unknown> = {},
) {
  const line = JSON.stringify({
    ts: new Date().toISOString(),
    scope: "stripe.webhook",
    level,
    msg,
    ...ctx,
  });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

// ---------------- Idempotência ----------------

type IdempotencyResult =
  | { kind: "new" }
  | { kind: "duplicate"; status: string };

/**
 * Insere o evento na tabela de idempotência. Se já existir, retorna `duplicate`
 * para que o handler responda 200 sem reprocessar.
 */
async function claimEvent(
  event: VerifiedStripeEvent,
  env: StripeEnv,
): Promise<IdempotencyResult> {
  const supabase = getSupabase();
  const { error } = await supabase.from("stripe_webhook_events").insert({
    event_id: event.id,
    type: event.type,
    environment: env,
    status: "received",
    payload: event as unknown as Record<string, unknown>,
  });

  if (!error) return { kind: "new" };

  // 23505 = unique_violation → duplicado
  // Pode vir como string em libs PostgREST.
  const code = (error as { code?: string }).code;
  if (code === "23505") {
    const { data } = await supabase
      .from("stripe_webhook_events")
      .select("status")
      .eq("event_id", event.id)
      .maybeSingle();
    return { kind: "duplicate", status: (data?.status as string) ?? "unknown" };
  }

  // Falha ao gravar (ex: tabela ausente). Não bloqueia o processamento, mas
  // logamos para auditoria - Stripe vai retentar se respondermos != 2xx.
  log("error", "failed_to_claim_event", { event_id: event.id, error: error.message });
  throw new Error(`Failed to record webhook event: ${error.message}`);
}

async function markEvent(
  eventId: string,
  status: "processed" | "failed" | "skipped",
  errorMessage?: string,
) {
  const { error } = await getSupabase()
    .from("stripe_webhook_events")
    .update({
      status,
      error_message: errorMessage ?? null,
      processed_at: new Date().toISOString(),
    })
    .eq("event_id", eventId);
  if (error) {
    log("warn", "failed_to_mark_event", { event_id: eventId, status, error: error.message });
  }
}

// ---------------- Handlers de domínio ----------------

async function handleSubscriptionCreated(subscription: any, env: StripeEnv) {
  const userId = subscription.metadata?.userId;
  if (!userId) {
    log("warn", "subscription_missing_user_metadata", {
      subscription_id: subscription.id,
    });
    return { skipped: "no_user_id" as const };
  }
  const item = subscription.items?.data?.[0];
  const priceId = item?.price?.lookup_key
    || item?.price?.metadata?.lovable_external_id
    || item?.price?.id;
  const productId = item?.price?.product;
  const periodStart = item?.current_period_start ?? subscription.current_period_start;
  const periodEnd = item?.current_period_end ?? subscription.current_period_end;

  const { error } = await getSupabase().from("subscriptions").upsert(
    {
      user_id: userId,
      stripe_subscription_id: subscription.id,
      stripe_customer_id: subscription.customer,
      product_id: productId,
      price_id: priceId,
      status: subscription.status,
      current_period_start: periodStart ? new Date(periodStart * 1000).toISOString() : null,
      current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
      environment: env,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "stripe_subscription_id" },
  );
  if (error) throw new Error(`upsert subscriptions failed: ${error.message}`);

  // Auto-matrícula em turmas vinculadas ao plano comprado.
  // O slug do plano pode vir em metadata.plan_slug (preferencial) ou no
  // lookup_key do preço (fallback).
  const planSlug =
    (subscription.metadata?.plan_slug as string | undefined) ||
    (item?.price?.lookup_key as string | undefined) ||
    null;
  if (planSlug) {
    const { data: enrolled, error: rpcErr } = await getSupabase().rpc(
      "auto_enroll_user_in_plan_classes",
      { _user_id: userId, _plan_slug: planSlug },
    );
    if (rpcErr) {
      log("warn", "auto_enroll_failed", {
        user_id: userId,
        plan_slug: planSlug,
        error: rpcErr.message,
      });
    } else {
      log("info", "auto_enrolled_in_classes", {
        user_id: userId,
        plan_slug: planSlug,
        count: enrolled ?? 0,
      });
    }
  }
  return { ok: true as const };
}

async function handleSubscriptionUpdated(subscription: any, env: StripeEnv) {
  const item = subscription.items?.data?.[0];
  const priceId = item?.price?.lookup_key
    || item?.price?.metadata?.lovable_external_id
    || item?.price?.id;
  const productId = item?.price?.product;
  const periodStart = item?.current_period_start ?? subscription.current_period_start;
  const periodEnd = item?.current_period_end ?? subscription.current_period_end;

  const { error } = await getSupabase()
    .from("subscriptions")
    .update({
      status: subscription.status,
      product_id: productId,
      price_id: priceId,
      current_period_start: periodStart ? new Date(periodStart * 1000).toISOString() : null,
      current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
      cancel_at_period_end: subscription.cancel_at_period_end || false,
      updated_at: new Date().toISOString(),
    })
    .eq("stripe_subscription_id", subscription.id)
    .eq("environment", env);
  if (error) throw new Error(`update subscriptions failed: ${error.message}`);
  return { ok: true as const };
}

async function handleSubscriptionDeleted(subscription: any, env: StripeEnv) {
  const { error } = await getSupabase()
    .from("subscriptions")
    .update({
      status: "canceled",
      updated_at: new Date().toISOString(),
    })
    .eq("stripe_subscription_id", subscription.id)
    .eq("environment", env);
  if (error) throw new Error(`cancel subscription failed: ${error.message}`);
  return { ok: true as const };
}

/** Comissão da plataforma sobre vendas de cursos de professores (20%). */
const COURSE_PLATFORM_FEE = 0.2;

async function handleCoursePurchase(session: any) {
  const m = session.metadata ?? {};
  if (m.kind !== "course") return { skipped: "not_course" as const };
  if (session.payment_status === "unpaid") return { skipped: "unpaid" as const };
  if (!m.userId || !m.courseId || !m.teacherId) {
    log("warn", "course_purchase_missing_metadata", { session_id: session.id });
    return { skipped: "missing_metadata" as const };
  }
  const gross = Number(session.amount_total ?? 0);
  const fee = Math.round(gross * COURSE_PLATFORM_FEE);
  const supabase = getSupabase();
  const { error } = await supabase.from("teacher_sales").insert({
    teacher_id: m.teacherId,
    course_id: m.courseId,
    student_id: m.userId,
    gross_cents: gross,
    discount_cents: 0,
    platform_fee_cents: fee,
    net_cents: gross - fee,
    status: "paid",
    external_ref: session.id,
  } as never);
  if (error && error.code !== "23505") throw new Error(`course sale insert failed: ${error.message}`);
  if (!error) {
    const { data: c } = await supabase.from("courses").select("total_students").eq("id", m.courseId).maybeSingle();
    await supabase.from("courses")
      .update({ total_students: ((c as { total_students?: number } | null)?.total_students ?? 0) + 1 } as never)
      .eq("id", m.courseId);
  }
  return { ok: true as const };
}

/**
 * Revoga o acesso a um curso comprado quando o pagamento é reembolsado
 * (`charge.refunded`) ou contestado (`charge.dispute.created`). Antes, o
 * status `refunded` existia no schema mas nenhum caminho o escrevia — o
 * aluno reembolsado mantinha o acesso vitalício.
 *
 * O charge não carrega o id da sessão de checkout (gravado como
 * `external_ref` em `teacher_sales`), então a sessão é localizada pelo
 * `payment_intent` do charge.
 */
async function handleCourseRefund(charge: any, env: StripeEnv) {
  const paymentIntent = typeof charge?.payment_intent === "string"
    ? charge.payment_intent
    : charge?.payment_intent?.id;
  if (!paymentIntent) {
    log("warn", "course_refund_no_payment_intent", { charge_id: charge?.id });
    return { skipped: "no_payment_intent" as const };
  }
  const stripe = createStripeClient(env);
  const sessions = await stripe.checkout.sessions.list({ payment_intent: paymentIntent, limit: 1 });
  const session = sessions.data[0];
  if (!session || (session.metadata as Record<string, string> | null)?.kind !== "course") {
    return { skipped: "not_course" as const };
  }
  const supabase = getSupabase();
  const { data: sale } = await supabase.from("teacher_sales")
    .select("id, course_id, status").eq("external_ref", session.id).maybeSingle();
  if (!sale) {
    log("warn", "course_refund_sale_not_found", { session_id: session.id });
    return { skipped: "sale_not_found" as const };
  }
  if ((sale as { status?: string }).status === "refunded") return { ok: true as const };
  const { error } = await supabase.from("teacher_sales")
    .update({ status: "refunded" } as never)
    .eq("id", (sale as { id: string }).id);
  if (error) throw new Error(`course refund update failed: ${error.message}`);
  const { data: c } = await supabase.from("courses")
    .select("total_students").eq("id", (sale as { course_id: string }).course_id).maybeSingle();
  const total = (c as { total_students?: number } | null)?.total_students ?? 0;
  await supabase.from("courses")
    .update({ total_students: Math.max(0, total - 1) } as never)
    .eq("id", (sale as { course_id: string }).course_id);
  log("info", "course_access_revoked", { session_id: session.id });
  return { ok: true as const };
}

async function dispatch(event: VerifiedStripeEvent, env: StripeEnv) {
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
      return handleCoursePurchase(event.data.object);
    case "charge.refunded":
    case "charge.dispute.created":
      return handleCourseRefund(event.data.object, env);
    case "customer.subscription.created":
      return handleSubscriptionCreated(event.data.object, env);
    case "customer.subscription.updated":
      return handleSubscriptionUpdated(event.data.object, env);
    case "customer.subscription.deleted":
      return handleSubscriptionDeleted(event.data.object, env);
    default:
      log("info", "event_unhandled", { event_id: event.id, type: event.type });
      return { skipped: "unhandled_type" as const };
  }
}

// ---------------- Route ----------------

export const Route = createFileRoute("/api/public/payments/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const startedAt = Date.now();
        const rawEnv = new URL(request.url).searchParams.get("env");
        if (rawEnv !== "sandbox" && rawEnv !== "live") {
          log("warn", "invalid_env_param", { rawEnv });
          // 400: requisição malformada do lado do chamador (não retentar).
          return new Response("Invalid env query parameter", { status: 400 });
        }
        const env: StripeEnv = rawEnv;

        // 1) Verificação de assinatura (HMAC + timestamp ≤ 5min).
        let event: VerifiedStripeEvent;
        try {
          event = await verifyWebhook(request, env);
        } catch (e) {
          if (e instanceof WebhookConfigurationError) {
            log("error", "webhook_secret_missing", { env, error: e.message });
            // 500 → Stripe retenta; permite consertar a env var sem perder eventos.
            return new Response("Webhook secret not configured", { status: 500 });
          }
          if (e instanceof WebhookSignatureError) {
            log("warn", "invalid_signature", {
              env,
              error: e.message,
              ip: request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for"),
              ua: request.headers.get("user-agent"),
            });
            // 401 → assinatura ruim; Stripe NÃO retenta erros 4xx exceto 408/429.
            return new Response("Invalid signature", { status: 401 });
          }
          log("error", "verify_unexpected_error", {
            env,
            error: e instanceof Error ? e.message : String(e),
          });
          return new Response("Verification failed", { status: 400 });
        }

        const baseCtx = {
          env,
          event_id: event.id,
          type: event.type,
          livemode: event.livemode,
        };

        // O `env` vem da query string e o evento é autenticado pelo segredo
        // daquele ambiente — mas nada garantia que o `livemode` do evento
        // batia com o `env`: um evento de teste podia ativar assinatura real.
        if (event.livemode !== (env === "live")) {
          log("warn", "livemode_mismatch", { env, livemode: event.livemode });
          return new Response("livemode does not match env", { status: 400 });
        }

        // 2) Idempotência via tabela stripe_webhook_events.
        let claim: IdempotencyResult;
        try {
          claim = await claimEvent(event, env);
        } catch (e) {
          // Falha ao gravar a claim → 500, Stripe retenta.
          log("error", "claim_failed", {
            ...baseCtx,
            error: e instanceof Error ? e.message : String(e),
          });
          return new Response("Idempotency store unavailable", { status: 500 });
        }

        if (claim.kind === "duplicate") {
          // Se a tentativa anterior falhou, permitimos reprocessar e
          // sobrescrever o status; caso contrário retornamos 200.
          if (claim.status === "failed") {
            log("info", "event_retry_after_failure", { ...baseCtx });
          } else {
            log("info", "event_duplicate_ignored", { ...baseCtx, prior_status: claim.status });
            return Response.json({ received: true, duplicate: true });
          }
        }

        // 3) Processamento + atualização do status.
        try {
          const result = await dispatch(event, env);
          const skipped = "skipped" in result ? result.skipped : null;
          await markEvent(event.id, skipped ? "skipped" : "processed", skipped ?? undefined);
          log("info", "event_processed", {
            ...baseCtx,
            duration_ms: Date.now() - startedAt,
            skipped,
          });
          return Response.json({ received: true, skipped: skipped ?? false });
        } catch (e) {
          const message = e instanceof Error ? e.message : String(e);
          await markEvent(event.id, "failed", message);
          log("error", "event_processing_failed", {
            ...baseCtx,
            duration_ms: Date.now() - startedAt,
            error: message,
          });
          // 500 → Stripe retenta com backoff exponencial até 3 dias.
          return new Response("Webhook processing failed", { status: 500 });
        }
      },
    },
  },
});
