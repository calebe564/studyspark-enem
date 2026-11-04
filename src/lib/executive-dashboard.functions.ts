// Dashboard Executivo - métricas consolidadas para o Super Admin.
// Tudo em uma única chamada para minimizar round-trips. Atualizado
// periodicamente pelo cliente (refetchInterval) + realtime opcional.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { ensureSuperAdmin } from "./role-guard.server";

const DEFAULT_PRICE_CENTS: Record<string, number> = {
  premium_monthly: 3990,
  premium_annual: 29700,
  elite_monthly: 5990,
  elite_annual: 49700,
};
const FALLBACK_PRICE_CENTS = 4700;

const ACTIVE_STATUSES = new Set(["active", "trialing", "past_due"]);

export type ExecutiveDashboard = {
  generatedAt: string;
  users: {
    total: number;
    active: number;          // last_xp_date dentro de 30 dias
    inactive: number;
    newThisMonth: number;
    teachers: number;
  };
  subscriptions: {
    total: number;           // ativos
    canceled30d: number;
  };
  revenue: {
    dayCents: number;
    weekCents: number;
    monthCents: number;
    yearCents: number;
    mrrCents: number;
  };
  catalog: {
    courses: number;
    lessons: number;
    simulados: number;       // diagnostic_attempts
    redacoes: number;
  };
  series: {
    revenue: Array<{ d: string; v: number }>;          // últimos 30 dias (R$)
    users: Array<{ d: string; n: number }>;            // signups por dia
    conversion: Array<{ d: string; signups: number; subs: number; rate: number }>;
    engagement: Array<{ d: string; dau: number }>;     // xp_events distinct user/dia
    retention: Array<{ week: string; pct: number }>;   // últimas 8 semanas
  };
};

function dayKey(d: Date) { return d.toISOString().slice(0, 10); }

function priceCents(plan: string | null | undefined) {
  if (!plan) return FALLBACK_PRICE_CENTS;
  return DEFAULT_PRICE_CENTS[plan] ?? FALLBACK_PRICE_CENTS;
}

export const getExecutiveDashboard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ExecutiveDashboard> => {
    await ensureSuperAdmin(context.userId, { resource: "super-admin:executive-dashboard" });

    const now = new Date();
    const startOfDay = new Date(now); startOfDay.setUTCHours(0, 0, 0, 0);
    const start7 = new Date(now); start7.setUTCDate(start7.getUTCDate() - 7);
    const start30 = new Date(now); start30.setUTCDate(start30.getUTCDate() - 30);
    const start365 = new Date(now); start365.setUTCDate(start365.getUTCDate() - 365);
    const start8w = new Date(now); start8w.setUTCDate(start8w.getUTCDate() - 56);
    const startMonth = new Date(now.getUTCFullYear(), now.getUTCMonth(), 1);

    const [
      profilesAll,
      profilesNewMonth,
      progressAll,
      teachersCnt,
      subs,
      subsRange,
      coursesCnt,
      lessonsCnt,
      simuladosCnt,
      signupsRange,
      xpRange,
      essaysCnt,
    ] = await Promise.all([
      supabaseAdmin.from("profiles").select("id", { count: "exact", head: true }),
      supabaseAdmin.from("profiles").select("id", { count: "exact", head: true })
        .gte("created_at", startMonth.toISOString()),
      supabaseAdmin.from("user_progress").select("user_id, last_xp_date"),
      supabaseAdmin.from("user_roles").select("user_id", { count: "exact", head: true }).eq("role", "teacher"),
      supabaseAdmin.from("subscriptions").select("status, plan, current_period_end, created_at"),
      supabaseAdmin.from("subscriptions").select("created_at, plan, status")
        .gte("created_at", start30.toISOString()),
      supabaseAdmin.from("courses").select("id", { count: "exact", head: true }),
      supabaseAdmin.from("lessons_live").select("id", { count: "exact", head: true }),
      supabaseAdmin.from("diagnostic_attempts").select("id", { count: "exact", head: true }),
      supabaseAdmin.from("profiles").select("created_at").gte("created_at", start30.toISOString()),
      supabaseAdmin.from("xp_events").select("user_id, created_at")
        .gte("created_at", start30.toISOString()),
      supabaseAdmin.from("essays").select("id", { count: "exact", head: true }),
    ]);

    // ===== Users
    const totalUsers = profilesAll.count ?? 0;
    const cutoff = new Date(now); cutoff.setUTCDate(cutoff.getUTCDate() - 30);
    const activeUsers = (progressAll.data ?? []).filter((p) =>
      p.last_xp_date && new Date(p.last_xp_date as string) >= cutoff,
    ).length;
    const inactiveUsers = Math.max(0, totalUsers - activeUsers);

    // ===== Subscriptions / Revenue
    const allSubs = subs.data ?? [];
    const activeSubs = allSubs.filter((s) => ACTIVE_STATUSES.has(s.status as string));
    const mrrCents = activeSubs.reduce((sum, s) => sum + priceCents(s.plan as string), 0);

    const canceled30d = allSubs.filter((s) =>
      s.status === "canceled" && s.current_period_end &&
      new Date(s.current_period_end as string) >= start30,
    ).length;

    const revCents = (since: Date) =>
      (subsRange.data ?? [])
        .filter((s) => new Date(s.created_at as string) >= since)
        .reduce((sum, s) => sum + priceCents(s.plan as string), 0);

    const yearRows = allSubs.filter((s) => new Date(s.created_at as string) >= start365);
    const yearCents = yearRows.reduce((sum, s) => sum + priceCents(s.plan as string), 0);

    // ===== Series (30d)
    const revMap = new Map<string, number>();
    const sigMap = new Map<string, number>();
    const subMap = new Map<string, number>();
    const dauMap = new Map<string, Set<string>>();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now); d.setUTCDate(d.getUTCDate() - i);
      const k = dayKey(d);
      revMap.set(k, 0); sigMap.set(k, 0); subMap.set(k, 0); dauMap.set(k, new Set());
    }
    for (const s of subsRange.data ?? []) {
      const k = (s.created_at as string).slice(0, 10);
      if (revMap.has(k)) revMap.set(k, (revMap.get(k) ?? 0) + priceCents(s.plan as string));
      if (subMap.has(k)) subMap.set(k, (subMap.get(k) ?? 0) + 1);
    }
    for (const r of signupsRange.data ?? []) {
      const k = (r.created_at as string).slice(0, 10);
      if (sigMap.has(k)) sigMap.set(k, (sigMap.get(k) ?? 0) + 1);
    }
    for (const e of xpRange.data ?? []) {
      const k = (e.created_at as string).slice(0, 10);
      const set = dauMap.get(k);
      if (set) set.add(e.user_id as string);
    }

    const revenueSeries = Array.from(revMap.entries()).map(([d, v]) => ({ d: d.slice(5), v: v / 100 }));
    const usersSeries = Array.from(sigMap.entries()).map(([d, n]) => ({ d: d.slice(5), n }));
    const conversionSeries = Array.from(sigMap.entries()).map(([d, signups]) => {
      const subs = subMap.get(d) ?? 0;
      return { d: d.slice(5), signups, subs, rate: signups > 0 ? +(subs / signups * 100).toFixed(1) : 0 };
    });
    const engagementSeries = Array.from(dauMap.entries()).map(([d, set]) => ({ d: d.slice(5), dau: set.size }));

    // ===== Retention (proxy: % de assinaturas que continuam ativas X semanas após criação)
    const retentionSeries: Array<{ week: string; pct: number }> = [];
    for (let w = 7; w >= 0; w--) {
      const wStart = new Date(start8w); wStart.setUTCDate(wStart.getUTCDate() + w * 7);
      const wEnd = new Date(wStart); wEnd.setUTCDate(wEnd.getUTCDate() + 7);
      const cohort = allSubs.filter((s) => {
        const c = new Date(s.created_at as string);
        return c >= wStart && c < wEnd;
      });
      const retained = cohort.filter((s) => ACTIVE_STATUSES.has(s.status as string)).length;
      const pct = cohort.length ? +(retained / cohort.length * 100).toFixed(1) : 0;
      retentionSeries.push({ week: `S${8 - w}`, pct });
    }

    return {
      generatedAt: now.toISOString(),
      users: {
        total: totalUsers,
        active: activeUsers,
        inactive: inactiveUsers,
        newThisMonth: profilesNewMonth.count ?? 0,
        teachers: teachersCnt.count ?? 0,
      },
      subscriptions: {
        total: activeSubs.length,
        canceled30d,
      },
      revenue: {
        dayCents: revCents(startOfDay),
        weekCents: revCents(start7),
        monthCents: revCents(startMonth),
        yearCents,
        mrrCents,
      },
      catalog: {
        courses: coursesCnt.count ?? 0,
        lessons: lessonsCnt.count ?? 0,
        simulados: simuladosCnt.count ?? 0,
        redacoes: essaysCnt.count ?? 0,
      },
      series: {
        revenue: revenueSeries,
        users: usersSeries,
        conversion: conversionSeries,
        engagement: engagementSeries,
        retention: retentionSeries,
      },
    };
  });
