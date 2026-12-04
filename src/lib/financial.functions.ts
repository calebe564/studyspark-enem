// Módulo financeiro - agrega receita, assinaturas, ticket médio, LTV, cancelamentos.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { ensureAdmin } from "./role-guard.server";
import { extractAmountCents, resolvePlanSlug } from "./cakto-shared";

const DEFAULT_PRICE_CENTS: Record<string, number> = {
  premium_monthly: 3990,
  premium_annual: 29700,
  elite_monthly: 5990,
  elite_annual: 49700,
};
const FALLBACK_PRICE_CENTS = 4700;
const ACTIVE_STATUSES = new Set(["active", "trialing", "past_due"]);

function priceCents(plan: string | null | undefined) {
  if (!plan) return FALLBACK_PRICE_CENTS;
  return DEFAULT_PRICE_CENTS[plan] ?? FALLBACK_PRICE_CENTS;
}

function dayKey(d: Date) { return d.toISOString().slice(0, 10); }

export type FinancialReport = {
  generatedAt: string;
  kpis: {
    dayCents: number;
    weekCents: number;
    monthCents: number;
    yearCents: number;
    mrrCents: number;
    arpuCents: number;          // ticket médio (MRR / ativos)
    ltvCents: number;           // ARPU * (1/churn) - aproximado
    activeSubs: number;
    canceledSubs30d: number;
    refunds30d: number;
    refundedCents30d: number;
    /** De onde vieram os números de reembolso (dados reais, não estimativa). */
    refundsNote: string;
    churnRatePct: number;
  };
  series: {
    revenueDaily: Array<{ d: string; v: number }>;          // últimos 30 dias R$
    revenueMonthly: Array<{ m: string; v: number }>;        // últimos 12 meses R$
    subscriptionsByStatus: Array<{ name: string; value: number }>;
    revenueByPlan: Array<{ plan: string; v: number }>;
  };
  recentTransactions: Array<{
    id: string;
    user_email: string | null;
    plan: string | null;
    status: string;
    amount: number;       // R$
    created_at: string;
  }>;
};

export const getFinancialReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<FinancialReport> => {
    await ensureAdmin(context.userId, { resource: "admin:financial:report" });

    const now = new Date();
    const startDay = new Date(now); startDay.setUTCHours(0, 0, 0, 0);
    const start7 = new Date(now); start7.setUTCDate(start7.getUTCDate() - 7);
    const start30 = new Date(now); start30.setUTCDate(start30.getUTCDate() - 30);
    const start365 = new Date(now); start365.setUTCDate(start365.getUTCDate() - 365);
    const startMonth = new Date(now.getUTCFullYear(), now.getUTCMonth(), 1);
    const start12mo = new Date(now.getUTCFullYear(), now.getUTCMonth() - 11, 1);

    const [allSubsR, recentR] = await Promise.all([
      supabaseAdmin
        .from("subscriptions")
        .select("id, user_id, plan, status, created_at, updated_at, current_period_end, cancel_at_period_end"),
      supabaseAdmin
        .from("subscriptions")
        .select("id, user_id, plan, status, created_at, updated_at")
        .order("updated_at", { ascending: false })
        .limit(20),
    ]);

    if (allSubsR.error) throw new Response(allSubsR.error.message, { status: 500 });

    const allSubs = allSubsR.data ?? [];
    const active = allSubs.filter((s) => ACTIVE_STATUSES.has(s.status));
    const canceledRange30 = allSubs.filter(
      (s) => s.status === "canceled" && new Date(s.updated_at) >= start30
    );

    const mrrCents = active.reduce((a, s) => a + priceCents(s.plan), 0);
    const arpuCents = active.length ? Math.round(mrrCents / active.length) : 0;

    // churn mensal aproximado = cancelados últimos 30d / (ativos + cancelados)
    const churnDen = active.length + canceledRange30.length;
    const churnRate = churnDen ? canceledRange30.length / churnDen : 0;
    const ltvCents = churnRate > 0 ? Math.round(arpuCents / churnRate) : arpuCents * 24;

    // Receita por intervalo: usa created_at como proxy de cobrança inicial.
    const sumIn = (from: Date) =>
      allSubs
        .filter((s) => new Date(s.created_at) >= from && ACTIVE_STATUSES.has(s.status))
        .reduce((a, s) => a + priceCents(s.plan), 0);

    const dayCents = sumIn(startDay);
    const weekCents = sumIn(start7);
    const monthCents = sumIn(startMonth);
    const yearCents = sumIn(start365);

    // Série diária últimos 30 dias
    const revMap = new Map<string, number>();
    for (let i = 0; i < 30; i++) {
      const d = new Date(now); d.setUTCDate(d.getUTCDate() - i); d.setUTCHours(0, 0, 0, 0);
      revMap.set(dayKey(d), 0);
    }
    for (const s of allSubs) {
      const k = dayKey(new Date(s.created_at));
      if (revMap.has(k) && ACTIVE_STATUSES.has(s.status)) revMap.set(k, (revMap.get(k) ?? 0) + priceCents(s.plan));
    }
    const revenueDaily = Array.from(revMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([d, v]) => ({ d: d.slice(5), v: v / 100 }));

    // Série mensal últimos 12 meses
    const mMap = new Map<string, number>();
    for (let i = 0; i < 12; i++) {
      const d = new Date(now.getUTCFullYear(), now.getUTCMonth() - i, 1);
      mMap.set(d.toISOString().slice(0, 7), 0);
    }
    for (const s of allSubs) {
      const k = new Date(s.created_at).toISOString().slice(0, 7);
      if (mMap.has(k) && new Date(s.created_at) >= start12mo) {
        mMap.set(k, (mMap.get(k) ?? 0) + priceCents(s.plan));
      }
    }
    const revenueMonthly = Array.from(mMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([m, v]) => ({ m, v: v / 100 }));

    // Status pie
    const statusMap = new Map<string, number>();
    for (const s of allSubs) statusMap.set(s.status, (statusMap.get(s.status) ?? 0) + 1);
    const subscriptionsByStatus = Array.from(statusMap.entries()).map(([name, value]) => ({ name, value }));

    // Receita por plano (MRR breakdown)
    const planMap = new Map<string, number>();
    for (const s of active) {
      const p = s.plan ?? "sem_plano";
      planMap.set(p, (planMap.get(p) ?? 0) + priceCents(s.plan));
    }
    const revenueByPlan = Array.from(planMap.entries()).map(([plan, v]) => ({ plan, v: v / 100 }));

    // Transações recentes - hidrata e-mails via auth admin
    const recent = recentR.data ?? [];
    const transactions: FinancialReport["recentTransactions"] = [];
    if (recent.length) {
      const emailMap = new Map<string, string | null>();
      // pega só os user_ids únicos
      const ids = Array.from(new Set(recent.map((r) => r.user_id)));
      await Promise.all(
        ids.map(async (id) => {
          const { data } = await supabaseAdmin.auth.admin.getUserById(id);
          emailMap.set(id, data.user?.email ?? null);
        })
      );
      for (const r of recent) {
        transactions.push({
          id: r.id,
          user_email: emailMap.get(r.user_id) ?? null,
          plan: r.plan,
          status: r.status,
          amount: priceCents(r.plan) / 100,
          created_at: r.created_at,
        });
      }
    }

    // Reembolsos — DADOS REAIS, não estimativa a partir de cancelamentos:
    // 1) eventos `refund`/`chargeback` da Cakto processados nos últimos 30d
    //    (valor do payload quando informado, senão preço do plano);
    // 2) vendas de cursos com status `refunded` (valor líquido da venda).
    // Cancelamento sem reembolso (ex.: fim de ciclo) NÃO conta aqui.
    const [caktoRefundsR, courseRefundsR] = await Promise.all([
      supabaseAdmin
        .from("cakto_webhook_events")
        .select("event_type, payload, created_at")
        .in("event_type", ["refund", "chargeback"])
        .eq("status", "processed")
        .gte("created_at", start30.toISOString()),
      supabaseAdmin
        .from("teacher_sales")
        .select("net_cents, created_at")
        .eq("status", "refunded")
        .gte("created_at", start30.toISOString()),
    ]);
    const caktoRefunds = caktoRefundsR.data ?? [];
    const courseRefunds = courseRefundsR.data ?? [];
    const caktoRefundedCents = caktoRefunds.reduce((a, r) => {
      const payload = (r.payload ?? {}) as Record<string, unknown>;
      const data = (payload.data ?? payload) as Record<string, unknown>;
      return a + (extractAmountCents(data) ?? priceCents(resolvePlanSlug(data)));
    }, 0);
    const courseRefundedCents = courseRefunds.reduce(
      (a, r) => a + ((r.net_cents as number | null) ?? 0),
      0,
    );
    const refunds30d = caktoRefunds.length + courseRefunds.length;
    const refundedCents30d = caktoRefundedCents + courseRefundedCents;
    const refundsNote =
      `Reembolsos reais dos últimos 30 dias: ${caktoRefunds.length} via Cakto (refund/chargeback) + ` +
      `${courseRefunds.length} curso(s) reembolsado(s) via Stripe. ` +
      `Cancelamentos sem reembolso não entram nesta conta.`;

    return {
      generatedAt: new Date().toISOString(),
      kpis: {
        dayCents, weekCents, monthCents, yearCents, mrrCents,
        arpuCents, ltvCents,
        activeSubs: active.length,
        canceledSubs30d: canceledRange30.length,
        refunds30d,
        refundedCents30d,
        refundsNote,
        churnRatePct: +(churnRate * 100).toFixed(2),
      },
      series: { revenueDaily, revenueMonthly, subscriptionsByStatus, revenueByPlan },
      recentTransactions: transactions,
    };
  });
