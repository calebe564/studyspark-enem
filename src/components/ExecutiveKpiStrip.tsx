import { useMemo } from "react";
import {
  DollarSign, Users, Crown, Activity, Target, MailOpen,
  UserPlus, TrendingDown, type LucideIcon,
} from "lucide-react";
import { useRoles } from "@/hooks/useRoles";
import type { AdminOverview } from "@/lib/admin-stats.functions";

type Kpi = {
  label: string;
  value: string;
  hint: string;
  icon: LucideIcon;
  color: string;
  trend?: number;
};

function fmtBRL(cents: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  }).format(cents / 100);
}
function fmtNum(n: number) {
  return new Intl.NumberFormat("pt-BR").format(n);
}
function fmtPct(n: number, digits = 1) {
  const v = Number.isFinite(n) ? n : 0;
  return `${v.toFixed(digits)}%`;
}

/**
 * Strip de KPIs contextuais renderizado ao lado do banner de boas-vindas.
 * CEO vê receita, MRR e retenção; CMO vê métricas de aquisição/funil.
 */
export function ExecutiveKpiStrip({ data }: { data: AdminOverview | undefined }) {
  const { primary, loading } = useRoles();
  const isExecutive = primary === "super_admin" || primary === "admin";
  const isCEO = primary === "super_admin";

  const kpis = useMemo<Kpi[]>(() => {
    if (!data) return [];
    if (isCEO) {
      return [
        {
          label: "MRR estimado",
          value: fmtBRL(data.totals.mrrCents),
          hint: "Receita recorrente mensal",
          icon: DollarSign,
          color: "from-emerald-400 to-cyan-500",
          trend: data.trends.subsGrowthPct,
        },
        {
          label: "Assinaturas ativas",
          value: fmtNum(data.totals.activeSubscriptions),
          hint: `${fmtNum(data.totals.newSubsInRange)} novas no período`,
          icon: Crown,
          color: "from-amber-400 to-orange-500",
          trend: data.trends.subsGrowthPct,
        },
        {
          label: "Usuários totais",
          value: fmtNum(data.totals.users),
          hint: `+${fmtNum(data.totals.newUsersInRange)} no período`,
          icon: Users,
          color: "from-fuchsia-500 to-violet-500",
          trend: data.trends.usersGrowthPct,
        },
        {
          label: "Retenção",
          value: fmtPct(data.trends.retentionPct),
          hint: `Churn ${fmtPct(data.trends.churnPct, 2)}`,
          icon: Activity,
          color: "from-cyan-400 to-blue-500",
          trend: -data.trends.churnPct,
        },
      ];
    }
    // CMO framing - funil e aquisição
    const signups = data.totals.newUsersInRange;
    const subs = data.totals.newSubsInRange;
    const convRate = signups > 0 ? (subs / signups) * 100 : 0;
    return [
      {
        label: "Novos leads",
        value: fmtNum(signups),
        hint: "Cadastros no período",
        icon: UserPlus,
        color: "from-fuchsia-500 to-pink-500",
        trend: data.trends.usersGrowthPct,
      },
      {
        label: "Conversões",
        value: fmtNum(subs),
        hint: "Novas assinaturas no período",
        icon: Target,
        color: "from-blue-500 to-cyan-400",
        trend: data.trends.subsGrowthPct,
      },
      {
        label: "Taxa de conversão",
        value: fmtPct(convRate),
        hint: "Leads → Assinantes",
        icon: MailOpen,
        color: "from-violet-500 to-fuchsia-500",
      },
      {
        label: "Churn no período",
        value: fmtPct(data.trends.churnPct, 2),
        hint: `${fmtNum(data.totals.canceledLastPeriod)} cancelamentos`,
        icon: TrendingDown,
        color: "from-rose-500 to-amber-500",
        trend: -data.trends.churnPct,
      },
    ];
  }, [data, isCEO]);

  if (loading || !isExecutive) return null;

  const roleLabel = isCEO ? "PAINEL CEO · MÉTRICAS EXECUTIVAS" : "PAINEL CMO · AQUISIÇÃO & FUNIL";

  return (
    <section
      aria-label={isCEO ? "KPIs executivos do CEO" : "KPIs de marketing do CMO"}
      className="animate-in fade-in slide-in-from-top-2 duration-500"
    >
      <div className="mb-3 flex items-center gap-2 text-[10px] tracking-[0.3em] font-bold text-white/50">
        <span
          className={`inline-block w-1.5 h-1.5 rounded-full ${
            isCEO ? "bg-amber-300" : "bg-fuchsia-300"
          } animate-pulse`}
          aria-hidden="true"
        />
        {roleLabel}
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {kpis.length === 0
          ? Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-[104px] rounded-2xl border border-white/10 bg-white/[0.02] animate-pulse"
                aria-hidden="true"
              />
            ))
          : kpis.map((k) => (
              <div
                key={k.label}
                className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.05] to-white/[0.01] p-4"
              >
                <div
                  className={`absolute -top-10 -right-10 w-24 h-24 rounded-full bg-gradient-to-br ${k.color} opacity-20 blur-2xl`}
                  aria-hidden="true"
                />
                <div className="relative flex items-start justify-between">
                  <div
                    className={`w-8 h-8 rounded-lg bg-gradient-to-br ${k.color} grid place-items-center`}
                    aria-hidden="true"
                  >
                    <k.icon className="w-4 h-4 text-white" />
                  </div>
                  {k.trend !== undefined && (
                    <span
                      className={`text-[10px] font-bold ${
                        k.trend >= 0 ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {k.trend >= 0 ? "▲" : "▼"} {Math.abs(k.trend).toFixed(1)}%
                    </span>
                  )}
                </div>
                <div className="relative mt-3 font-display text-xl font-black tracking-tight text-white">
                  {k.value}
                </div>
                <div className="relative text-[11px] font-medium text-white/70">{k.label}</div>
                <div className="relative text-[10px] text-white/45 mt-0.5">{k.hint}</div>
              </div>
            ))}
      </div>
    </section>
  );
}
