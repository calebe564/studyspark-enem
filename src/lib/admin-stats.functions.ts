// Estatísticas globais para o painel administrativo. Apenas admins.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { ensureAdmin } from "./role-guard.server";

const RangeInput = z
  .object({ rangeDays: z.number().int().min(1).max(365).default(30) })
  .default({ rangeDays: 30 });

export type AdminOverview = {
  totals: {
    users: number;
    activeSubscriptions: number;
    canceledLastPeriod: number;
    newUsersInRange: number;
    newSubsInRange: number;
    mrrCents: number;
  };
  trends: {
    usersGrowthPct: number;
    subsGrowthPct: number;
    churnPct: number;
    retentionPct: number;
  };
  series: {
    signupsDaily: Array<{ day: string; count: number }>;
    revenueDaily: Array<{ day: string; count: number }>;
  };
  recent: Array<{
    id: string;
    display_name: string | null;
    created_at: string;
  }>;
  plans: Array<{ plan: string; count: number }>;
};

// MRR aproximado: somatório simples - usamos R$ 47/mês como preço base
// padrão quando o `plan` não tem mapeamento de preço (mesmo valor exibido
// no marketing). Ajustar quando integrar tabela de planos.
const DEFAULT_PRICE_CENTS: Record<string, number> = {
  premium_monthly: 3990,
  premium_annual: 29700,
  elite_monthly: 5990,
  elite_annual: 49700,
};
const FALLBACK_PRICE_CENTS = 4700;

function dayKey(d: Date) {
  return d.toISOString().slice(0, 10);
}

function buildDailySeries(rows: Array<{ created_at: string }>, days: number) {
  const map = new Map<string, number>();
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setUTCDate(d.getUTCDate() - i);
    map.set(dayKey(d), 0);
  }
  for (const r of rows) {
    const k = r.created_at.slice(0, 10);
    if (map.has(k)) map.set(k, (map.get(k) ?? 0) + 1);
  }
  return Array.from(map.entries()).map(([day, count]) => ({ day, count }));
}

export const getAdminOverview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => RangeInput.parse(d ?? {}))
  .handler(async ({ context, data }): Promise<AdminOverview> => {
    await ensureAdmin(context.userId, { resource: "admin:overview" });

    const now = new Date();
    const rangeStart = new Date(now);
    rangeStart.setUTCDate(rangeStart.getUTCDate() - data.rangeDays);
    const prevStart = new Date(rangeStart);
    prevStart.setUTCDate(prevStart.getUTCDate() - data.rangeDays);

    const [profilesAll, profilesRange, profilesPrev, subs, subsRange, subsPrev, recent] =
      await Promise.all([
        supabaseAdmin.from("profiles").select("id", { count: "exact", head: true }),
        supabaseAdmin
          .from("profiles")
          .select("id, created_at")
          .gte("created_at", rangeStart.toISOString()),
        supabaseAdmin
          .from("profiles")
          .select("id", { count: "exact", head: true })
          .gte("created_at", prevStart.toISOString())
          .lt("created_at", rangeStart.toISOString()),
        supabaseAdmin.from("subscriptions").select("status, plan, current_period_end"),
        supabaseAdmin
          .from("subscriptions")
          .select("created_at, plan, status")
          .gte("created_at", rangeStart.toISOString()),
        supabaseAdmin
          .from("subscriptions")
          .select("id", { count: "exact", head: true })
          .gte("created_at", prevStart.toISOString())
          .lt("created_at", rangeStart.toISOString()),
        supabaseAdmin
          .from("profiles")
          .select("id, display_name, created_at")
          .order("created_at", { ascending: false })
          .limit(8),
      ]);

    const activeStatuses = new Set(["active", "trialing", "past_due"]);
    const active = (subs.data ?? []).filter((s) => activeStatuses.has(s.status as string));
    const canceledRecent = (subs.data ?? []).filter(
      (s) =>
        s.status === "canceled" &&
        s.current_period_end &&
        new Date(s.current_period_end) >= rangeStart,
    ).length;

    const mrrCents = active.reduce((sum, s) => {
      const key = (s.plan ?? "").toString();
      return sum + (DEFAULT_PRICE_CENTS[key] ?? FALLBACK_PRICE_CENTS);
    }, 0);

    const planCounts = new Map<string, number>();
    for (const s of active) {
      const k = (s.plan as string) ?? "premium";
      planCounts.set(k, (planCounts.get(k) ?? 0) + 1);
    }

    const newUsersInRange = profilesRange.data?.length ?? 0;
    const newSubsInRange = subsRange.data?.length ?? 0;
    const prevUsers = profilesPrev.count ?? 0;
    const prevSubs = subsPrev.count ?? 0;

    const totalUsers = profilesAll.count ?? 0;
    const totalActive = active.length;

    const churnPct =
      totalActive + canceledRecent > 0
        ? (canceledRecent / (totalActive + canceledRecent)) * 100
        : 0;

    return {
      totals: {
        users: totalUsers,
        activeSubscriptions: totalActive,
        canceledLastPeriod: canceledRecent,
        newUsersInRange,
        newSubsInRange,
        mrrCents,
      },
      trends: {
        usersGrowthPct: prevUsers > 0 ? ((newUsersInRange - prevUsers) / prevUsers) * 100 : 0,
        subsGrowthPct: prevSubs > 0 ? ((newSubsInRange - prevSubs) / prevSubs) * 100 : 0,
        churnPct,
        retentionPct: Math.max(0, 100 - churnPct),
      },
      series: {
        signupsDaily: buildDailySeries(profilesRange.data ?? [], data.rangeDays),
        revenueDaily: buildDailySeries(
          (subsRange.data ?? []).map((s) => ({ created_at: s.created_at as string })),
          data.rangeDays,
        ),
      },
      recent: (recent.data ?? []).map((r) => ({
        id: r.id,
        display_name: r.display_name,
        created_at: r.created_at,
      })),
      plans: Array.from(planCounts.entries())
        .map(([plan, count]) => ({ plan, count }))
        .sort((a, b) => b.count - a.count),
    };
  });
