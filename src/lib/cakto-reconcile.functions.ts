// Reconciliação de pagamentos Cakto + página de retorno pós-compra.
//
// Problema original: o webhook da Cakto identifica o comprador só pelo
// e-mail do pagamento. Se a pessoa pagava com outro e-mail, o acesso nunca
// era liberado (evento `skipped: user_not_found`) e não havia como recuperar.
//
// Hoje existem 3 caminhos, nesta ordem:
// 1) Token `callback` (desde esta rodada): o checkout gera um token opaco
//    ligado à conta e a Cakto o devolve no webhook — o acesso é liberado
//    mesmo com e-mail diferente, sem ação do usuário.
// 2) Reivindicação pelo aluno (abaixo): quem pagou com outro e-mail informa
//    esse e-mail em /assinatura e o pagamento pendente é vinculado à conta.
// 3) Reprocessamento pelo admin: o admin vê os pagamentos sem conta e
//    vincula manualmente a um usuário.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ensureAdmin } from "./role-guard.server";
import {
  GRANTING_EVENT_TYPES,
  PLAN_LABELS,
  computePeriodEnd,
  extractEmail,
  isValidCallbackToken,
  resolvePlanSlug,
} from "./cakto-shared";

type CaktoEventRow = {
  event_key: string;
  event_type: string;
  status: string;
  error_message: string | null;
  payload: Record<string, unknown> | null;
  created_at: string;
};

function eventPayloadData(row: CaktoEventRow): Record<string, unknown> {
  const payload = (row.payload ?? {}) as Record<string, unknown>;
  return (payload.data ?? payload) as Record<string, unknown>;
}

function eventPaymentEmail(row: CaktoEventRow): string | undefined {
  return extractEmail(eventPayloadData(row));
}

import type { SupabaseClient } from "@supabase/supabase-js";

async function grantSubscriptionFromEvent(
  supabaseAdmin: SupabaseClient,
  row: CaktoEventRow,
  userId: string,
) {
  const data = eventPayloadData(row);
  const planRef = resolvePlanSlug(data);
  const periodEnd = computePeriodEnd(data, planRef);
  const txId =
    (typeof data.transaction_id === "string" && data.transaction_id) ||
    (typeof data.id === "string" && data.id) ||
    row.event_key;
  const email = eventPaymentEmail(row);
  const { error } = await supabaseAdmin.from("subscriptions").upsert(
    {
      user_id: userId,
      cakto_transaction_id: txId,
      cakto_customer_email: email ?? null,
      plan: planRef ?? null,
      status: "active",
      current_period_end: periodEnd,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );
  if (error) throw new Error(`Falha ao liberar assinatura: ${error.message}`);
  return { plan: planRef ?? null, planLabel: PLAN_LABELS[planRef ?? ""] ?? planRef ?? "Premium", periodEnd };
}

async function getAdmin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

/**
 * Aluno reivindica um pagamento Cakto feito com outro e-mail.
 * Procura eventos de compra aprovada que ficaram `skipped: user_not_found`
 * com aquele e-mail e vincula o mais recente à conta logada.
 */
export const claimCaktoPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ paymentEmail: z.string().trim().toLowerCase().email().max(254) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const supabaseAdmin = await getAdmin();
    const { data: rows, error } = await supabaseAdmin
      .from("cakto_webhook_events")
      .select("event_key, event_type, status, error_message, payload, created_at")
      .eq("status", "skipped")
      .eq("error_message", "user_not_found")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw new Error("Não foi possível consultar os pagamentos pendentes.");

    const match = (rows as CaktoEventRow[] | null)?.find(
      (r) =>
        GRANTING_EVENT_TYPES.has(r.event_type) &&
        eventPaymentEmail(r)?.toLowerCase() === data.paymentEmail,
    );
    if (!match) {
      return {
        ok: false as const,
        reason: "not_found" as const,
        message:
          "Não encontramos uma compra aprovada com esse e-mail. Confira o e-mail usado no pagamento ou fale com o suporte.",
      };
    }

    const granted = await grantSubscriptionFromEvent(supabaseAdmin, match, context.userId);
    await supabaseAdmin
      .from("cakto_webhook_events")
      .update({
        status: "processed",
        error_message: `claimed_by:${context.userId}`,
        processed_at: new Date().toISOString(),
      })
      .eq("event_key", match.event_key);
    return { ok: true as const, ...granted };
  });

export type UnmatchedCaktoPayment = {
  eventKey: string;
  eventType: string;
  email: string | null;
  plan: string | null;
  planLabel: string;
  txId: string | null;
  createdAt: string;
};

/** Admin: lista pagamentos Cakto aprovados que não encontraram conta. */
export const listUnmatchedCaktoPayments = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ payments: UnmatchedCaktoPayment[] }> => {
    await ensureAdmin(context.userId, { resource: "admin:cakto:unmatched" });
    const supabaseAdmin = await getAdmin();
    const { data: rows, error } = await supabaseAdmin
      .from("cakto_webhook_events")
      .select("event_key, event_type, status, error_message, payload, created_at")
      .eq("status", "skipped")
      .eq("error_message", "user_not_found")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error("Não foi possível listar os pagamentos pendentes.");
    const payments = ((rows ?? []) as CaktoEventRow[])
      .filter((r) => GRANTING_EVENT_TYPES.has(r.event_type))
      .map((r) => {
        const d = eventPayloadData(r);
        const plan = resolvePlanSlug(d) ?? null;
        return {
          eventKey: r.event_key,
          eventType: r.event_type,
          email: eventPaymentEmail(r) ?? null,
          plan,
          planLabel: PLAN_LABELS[plan ?? ""] ?? plan ?? "—",
          txId:
            (typeof d.transaction_id === "string" && d.transaction_id) ||
            (typeof d.id === "string" && d.id) ||
            null,
          createdAt: r.created_at,
        };
      });
    return { payments };
  });

/**
 * Admin: vincula um pagamento pendente a um usuário (por e-mail da conta).
 * Resolve o usuário pelo e-mail e concede a assinatura do evento.
 */
export const reprocessCaktoEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        eventKey: z.string().min(1).max(500),
        accountEmail: z.string().trim().toLowerCase().email().max(254),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId, { resource: "admin:cakto:reprocess" });
    const supabaseAdmin = await getAdmin();
    const { data: row, error } = await supabaseAdmin
      .from("cakto_webhook_events")
      .select("event_key, event_type, status, error_message, payload, created_at")
      .eq("event_key", data.eventKey)
      .maybeSingle();
    if (error || !row) throw new Error("Evento não encontrado.");
    const event = row as CaktoEventRow;
    if (event.status !== "skipped" && event.status !== "failed") {
      throw new Error("Este evento já foi processado.");
    }
    if (!GRANTING_EVENT_TYPES.has(event.event_type)) {
      throw new Error("Este evento não concede acesso.");
    }
    const { data: userId, error: rpcError } = await supabaseAdmin.rpc("get_user_id_by_email", {
      _email: data.accountEmail,
    });
    if (rpcError || !userId) throw new Error("Nenhuma conta encontrada com esse e-mail.");
    const granted = await grantSubscriptionFromEvent(supabaseAdmin, event, userId as string);
    await supabaseAdmin
      .from("cakto_webhook_events")
      .update({
        status: "processed",
        error_message: `reconciled_by_admin:${context.userId}`,
        processed_at: new Date().toISOString(),
      })
      .eq("event_key", data.eventKey);
    return { ok: true as const, ...granted, accountEmail: data.accountEmail };
  });

export type CaktoReturnStatus =
  | { kind: "active"; plan: string | null; planLabel: string; periodEnd: string | null }
  | { kind: "pending"; plan: string | null; planLabel: string }
  | { kind: "mismatch" }
  | { kind: "unknown" };

/**
 * Status da compra para a página de retorno da Cakto
 * (/checkout/cakto-return). O token `callback` identifica a sessão de
 * checkout; sem ele, verifica a assinatura da conta logada. A página NUNCA
 * concede acesso — só lê: a liberação real vem do webhook.
 */
export const getCaktoReturnStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ callback: z.string().max(255).optional() }).parse(d),
  )
  .handler(async ({ data, context }): Promise<CaktoReturnStatus> => {
    const supabaseAdmin = await getAdmin();
    let plan: string | null = null;

    if (data.callback) {
      if (!isValidCallbackToken(data.callback)) return { kind: "unknown" };
      const { data: cb } = await supabaseAdmin
        .from("cakto_callbacks")
        .select("user_id, plan")
        .eq("token", data.callback)
        .maybeSingle();
      if (!cb) return { kind: "unknown" };
      if (cb.user_id !== context.userId) return { kind: "mismatch" };
      plan = (cb.plan as string | null) ?? null;
    }

    const { data: sub } = await supabaseAdmin
      .from("subscriptions")
      .select("plan, status, current_period_end")
      .eq("user_id", context.userId)
      .maybeSingle();
    const active =
      sub &&
      (sub.status === "active" || sub.status === "trialing") &&
      (!sub.current_period_end || new Date(sub.current_period_end as string) > new Date());
    if (active) {
      const planSlug = (sub.plan as string | null) ?? plan;
      return {
        kind: "active",
        plan: planSlug,
        planLabel: PLAN_LABELS[planSlug ?? ""] ?? planSlug ?? "Premium",
        periodEnd: (sub.current_period_end as string | null) ?? null,
      };
    }
    return {
      kind: "pending",
      plan,
      planLabel: PLAN_LABELS[plan ?? ""] ?? plan ?? "Premium",
    };
  });
