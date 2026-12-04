// Helpers compartilhados da integração Cakto — usados pelo webhook
// (src/routes/api/public/payments/cakto-webhook.ts) e pelas funções de
// reconciliação/retorno (src/lib/cakto-reconcile.functions.ts).
// Manter a lógica aqui, em um só lugar: o webhook concede acesso e a
// reconciliação reusa exatamente a mesma resolução de plano, período e e-mail.

export function pick(obj: Record<string, unknown>, keys: string[]): string | undefined {
  for (const k of keys) {
    const v = obj[k];
    if (typeof v === "string" && v.length > 0) return v;
  }
  return undefined;
}

export function extractEmail(data: Record<string, unknown>): string | undefined {
  const customer = (data.customer ?? data.buyer ?? data.client) as Record<string, unknown> | undefined;
  return (
    pick(data, ["customer_email", "buyer_email", "email"]) ??
    (customer ? pick(customer, ["email"]) : undefined)
  );
}

export function extractTransactionId(data: Record<string, unknown>): string | undefined {
  return pick(data, ["id", "transaction_id", "order_id", "subscription_id", "sale_id"]);
}

export function extractPlanRef(data: Record<string, unknown>): string | undefined {
  const product = (data.product ?? data.offer) as Record<string, unknown> | undefined;
  return (
    pick(data, ["product_id", "offer_id"]) ??
    (product ? pick(product, ["id", "short_id"]) : undefined)
  );
}

export function extractCallbackToken(data: Record<string, unknown>): string | undefined {
  // A Cakto devolve no webhook o mesmo `callback` que foi enviado no link
  // do checkout (?callback=<token>). É um identificador opaco, sem dado pessoal.
  return pick(data, ["callback"]);
}

export const PLAN_LABELS: Record<string, string> = {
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
export function resolvePlanSlug(data: Record<string, unknown>): string | undefined {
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

export function buildEventKey(eventType: string, data: Record<string, unknown>): string {
  const txId = extractTransactionId(data) ?? "no-tx-id";
  const period = pick(data, ["current_period_end", "renewed_at", "created_at"]) ?? "";
  return `${eventType}:${txId}:${period}`;
}

// Fim do ciclo pago: usa a data da próxima cobrança informada pela Cakto;
// senão deriva do ciclo do plano (anual = +1 ano, demais = +1 mês) a partir
// da data de pagamento (ou agora).
export function computePeriodEnd(data: Record<string, unknown>, planSlug: string | null | undefined): string {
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

/** Eventos que concedem (ou renovam) acesso pago. */
export const GRANTING_EVENT_TYPES = new Set([
  "purchase_approved",
  "subscription_created",
  "subscription_renewed",
]);

/**
 * Token opaco do redirect pós-pagamento da Cakto (?callback=<token>).
 * Sem dado pessoal: só identifica a sessão de checkout. Charset aceito pela
 * Cakto: letras, números e `. _ ~ -`, até 255 caracteres.
 */
export function newCallbackToken(): string {
  const hex = crypto.randomUUID().replace(/-/g, "");
  return `cb_${hex}`;
}

export function isValidCallbackToken(token: unknown): token is string {
  return typeof token === "string" && /^[A-Za-z0-9._~-]{1,255}$/.test(token);
}

/** Extrai o valor pago (em centavos) do payload, quando a Cakto o informa. */
export function extractAmountCents(data: Record<string, unknown>): number | undefined {
  const asCents = (v: unknown): number | undefined => {
    if (typeof v === "number" && Number.isFinite(v) && v > 0) return Math.round(v);
    if (typeof v === "string" && /^\d+$/.test(v.trim())) return Number(v);
    return undefined;
  };
  const asReais = (v: unknown): number | undefined => {
    if (typeof v === "number" && Number.isFinite(v) && v > 0) return Math.round(v * 100);
    if (typeof v === "string" && /^\d+(\.\d{1,2})?$/.test(v.trim())) return Math.round(Number(v) * 100);
    return undefined;
  };
  // Campos explícitos em centavos primeiro.
  for (const v of [data.amount_cents, data.price_cents, data.total_cents]) {
    const c = asCents(v);
    if (c !== undefined) return c;
  }
  const product = data.product as Record<string, unknown> | undefined;
  if (product) {
    for (const v of [product.price_cents, product.amount_cents]) {
      const c = asCents(v);
      if (c !== undefined) return c;
    }
  }
  // `amount` genérico: a Cakto o informa em reais.
  return asReais(data.amount) ?? (product ? asReais(product.amount) : undefined);
}
