import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import {
  TrendingUp, TrendingDown, Users, DollarSign, Activity, Sparkles,
  ArrowUpRight, Crown, UserPlus, AlertTriangle, Loader2,
} from "lucide-react";
import { getAdminOverview, type AdminOverview } from "@/lib/admin-stats.functions";
import { ExecutiveWelcome } from "@/components/ExecutiveWelcome";
import { ExecutiveTour } from "@/components/ExecutiveTour";
import { ExecutiveKpiStrip } from "@/components/ExecutiveKpiStrip";

export const Route = createFileRoute("/admin/")({
  component: AdminDashboard,
});

const RANGES = [
  { label: "7D", value: 7 },
  { label: "30D", value: 30 },
  { label: "90D", value: 90 },
];

function fmtBRL(cents: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
    cents / 100,
  );
}
function fmtNum(n: number) {
  return new Intl.NumberFormat("pt-BR").format(n);
}
function fmtPct(n: number, digits = 1) {
  const v = Number.isFinite(n) ? n : 0;
  return `${v >= 0 ? "" : ""}${v.toFixed(digits)}%`;
}

function AdminDashboard() {
  const fetchOverview = useServerFn(getAdminOverview);
  const [range, setRange] = useState(30);

  const { data, isLoading, isError, error, isFetching, refetch } = useQuery({
    queryKey: ["admin", "overview", range],
    queryFn: () => fetchOverview({ data: { rangeDays: range } }),
  });

  const kpis = useMemo(() => buildKpis(data), [data]);

  return (
    <div className="p-8 space-y-8">
      <ExecutiveTour />
      <ExecutiveWelcome />
      <ExecutiveKpiStrip data={data} />
      <div className="flex items-end justify-between flex-wrap gap-4">
        <div>
          <div className="text-[10px] tracking-[0.3em] text-fuchsia-400 font-bold mb-2">
            VISÃO GERAL · TEMPO REAL
          </div>
          <h1 className="font-display text-3xl font-black">Painel administrativo</h1>
          <p className="text-white/40 text-sm mt-1">
            Dados ao vivo da plataforma - usuários, receita e saúde do produto.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-white/[0.04] border border-white/10">
            {RANGES.map((r) => (
              <button
                key={r.value}
                onClick={() => setRange(r.value)}
                className={`px-3 py-1.5 text-[11px] font-bold rounded-md transition ${
                  range === r.value
                    ? "bg-white/[0.08] text-white"
                    : "text-white/50 hover:text-white"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
          <button
            onClick={() => refetch()}
            disabled={isFetching}
            className="px-3 py-1.5 text-[11px] font-bold rounded-lg bg-white/[0.04] border border-white/10 text-white/70 hover:text-white disabled:opacity-50"
          >
            {isFetching ? <Loader2 className="w-3 h-3 animate-spin" /> : "Atualizar"}
          </button>
        </div>
      </div>

      {isLoading && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-12 text-center text-white/50">
          <Loader2 className="w-5 h-5 animate-spin inline mr-2" /> Carregando métricas…
        </div>
      )}

      {isError && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/5 p-6 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
          <div>
            <div className="font-bold">Não foi possível carregar o painel</div>
            <div className="text-sm text-white/50">
              {error instanceof Error ? error.message : "Erro desconhecido"}
            </div>
          </div>
        </div>
      )}

      {data && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {kpis.map((k) => (
              <div
                key={k.label}
                className="relative rounded-2xl bg-gradient-to-b from-white/[0.04] to-white/[0.01] border border-white/10 p-5 overflow-hidden group"
              >
                <div
                  className={`absolute -top-12 -right-12 w-32 h-32 rounded-full bg-gradient-to-br ${k.color} opacity-20 blur-2xl group-hover:opacity-40 transition`}
                />
                <div className="relative flex items-start justify-between mb-4">
                  <div className={`w-9 h-9 rounded-lg bg-gradient-to-br ${k.color} grid place-items-center`}>
                    <k.icon className="w-4 h-4 text-white" />
                  </div>
                  {k.trend !== undefined && (
                    <div
                      className={`flex items-center gap-0.5 text-[11px] font-bold ${
                        k.trend >= 0 ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {k.trend >= 0 ? (
                        <TrendingUp className="w-3 h-3" />
                      ) : (
                        <TrendingDown className="w-3 h-3" />
                      )}
                      {fmtPct(k.trend)}
                    </div>
                  )}
                </div>
                <div className="font-display text-2xl font-black tracking-tight">{k.value}</div>
                <div className="text-[11px] text-white/40 mt-0.5">{k.label}</div>
              </div>
            ))}
          </div>

          <div className="grid lg:grid-cols-3 gap-4">
            <SignupsChart data={data} />
            <PlansBreakdown data={data} />
          </div>

          <div className="grid lg:grid-cols-2 gap-4">
            <RecentSignups data={data} />
            <HealthCard data={data} />
          </div>
        </>
      )}
    </div>
  );
}

function buildKpis(d: AdminOverview | undefined) {
  if (!d) return [];
  return [
    {
      label: "MRR estimado",
      value: fmtBRL(d.totals.mrrCents),
      icon: DollarSign,
      color: "from-emerald-400 to-cyan-500",
      trend: d.trends.subsGrowthPct,
    },
    {
      label: "Usuários totais",
      value: fmtNum(d.totals.users),
      icon: Users,
      color: "from-fuchsia-500 to-violet-500",
      trend: d.trends.usersGrowthPct,
    },
    {
      label: "Assinaturas ativas",
      value: fmtNum(d.totals.activeSubscriptions),
      icon: Crown,
      color: "from-amber-400 to-orange-500",
      trend: d.trends.subsGrowthPct,
    },
    {
      label: "Retenção",
      value: fmtPct(d.trends.retentionPct, 1),
      icon: Activity,
      color: "from-cyan-400 to-blue-500",
      trend: -d.trends.churnPct,
    },
  ];
}

function SignupsChart({ data }: { data: AdminOverview }) {
  const series = data.series.signupsDaily;
  const max = Math.max(1, ...series.map((s) => s.count));
  return (
    <div className="lg:col-span-2 rounded-2xl bg-gradient-to-b from-white/[0.04] to-white/[0.01] border border-white/10 p-6">
      <div className="flex items-end justify-between mb-6">
        <div>
          <div className="font-display font-black text-lg">Novos cadastros</div>
          <div className="text-xs text-white/40">
            {fmtNum(data.totals.newUsersInRange)} no período · {fmtNum(data.totals.newSubsInRange)} novas assinaturas
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-[10px] text-white/40">
          <span className="w-2 h-2 rounded-sm bg-gradient-to-br from-fuchsia-500 to-cyan-400" />
          Cadastros / dia
        </div>
      </div>
      <div className="h-48 flex items-end gap-1">
        {series.map((s) => (
          <div key={s.day} className="flex-1 flex flex-col items-center justify-end h-full" title={`${s.day}: ${s.count}`}>
            <div
              className="w-full rounded-t-md bg-gradient-to-t from-fuchsia-500/80 via-violet-500/80 to-cyan-400/80 transition-all hover:opacity-100"
              style={{ height: `${(s.count / max) * 100}%`, minHeight: 2 }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function PlansBreakdown({ data }: { data: AdminOverview }) {
  const total = data.plans.reduce((s, p) => s + p.count, 0) || 1;
  return (
    <div className="rounded-2xl bg-gradient-to-b from-white/[0.04] to-white/[0.01] border border-white/10 p-6">
      <div className="font-display font-black text-lg mb-4">Planos ativos</div>
      {data.plans.length === 0 ? (
        <div className="text-sm text-white/40">Nenhuma assinatura ativa ainda.</div>
      ) : (
        data.plans.map((p) => (
          <div key={p.plan} className="mb-4 last:mb-0">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-white/60">{p.plan || "premium"}</span>
              <span className="font-bold">{fmtNum(p.count)}</span>
            </div>
            <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-fuchsia-500 to-cyan-400"
                style={{ width: `${(p.count / total) * 100}%` }}
              />
            </div>
          </div>
        ))
      )}
    </div>
  );
}

function RecentSignups({ data }: { data: AdminOverview }) {
  return (
    <div className="rounded-2xl bg-gradient-to-b from-white/[0.04] to-white/[0.01] border border-white/10 p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="font-display font-black text-lg">Cadastros recentes</div>
        <a href="/admin/usuarios" className="text-[11px] text-white/50 hover:text-white flex items-center gap-1">
          Ver todos <ArrowUpRight className="w-3 h-3" />
        </a>
      </div>
      <div className="space-y-2">
        {data.recent.length === 0 && (
          <div className="text-sm text-white/40">Nenhum cadastro recente.</div>
        )}
        {data.recent.map((r) => (
          <div key={r.id} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-white/[0.03]">
            <div className="w-8 h-8 rounded-lg bg-fuchsia-500/15 border border-fuchsia-500/30 grid place-items-center shrink-0">
              <UserPlus className="w-4 h-4 text-fuchsia-400" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium truncate">
                {r.display_name || "Aluno sem nome"}
              </div>
              <div className="text-[11px] text-white/40 font-mono truncate">{r.id}</div>
            </div>
            <div className="text-[10px] text-white/30 shrink-0">
              {new Date(r.created_at).toLocaleDateString("pt-BR")}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function HealthCard({ data }: { data: AdminOverview }) {
  const items = [
    { l: "Churn no período", v: fmtPct(data.trends.churnPct, 2), good: data.trends.churnPct < 5 },
    {
      l: "Crescimento de usuários",
      v: fmtPct(data.trends.usersGrowthPct, 1),
      good: data.trends.usersGrowthPct >= 0,
    },
    {
      l: "Crescimento de assinaturas",
      v: fmtPct(data.trends.subsGrowthPct, 1),
      good: data.trends.subsGrowthPct >= 0,
    },
    {
      l: "Cancelamentos no período",
      v: fmtNum(data.totals.canceledLastPeriod),
      good: data.totals.canceledLastPeriod < 10,
    },
  ];
  return (
    <div className="rounded-2xl bg-gradient-to-b from-white/[0.04] to-white/[0.01] border border-white/10 p-6">
      <div className="font-display font-black text-lg mb-4 flex items-center gap-2">
        <Sparkles className="w-4 h-4 text-fuchsia-400" /> Saúde do negócio
      </div>
      {items.map((s) => (
        <div key={s.l} className="flex items-center justify-between py-2.5 border-b border-white/5 last:border-0">
          <div className="flex items-center gap-2 text-sm text-white/70">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                s.good ? "bg-emerald-400 animate-pulse" : "bg-amber-400"
              }`}
            />
            {s.l}
          </div>
          <div className="text-sm font-mono">{s.v}</div>
        </div>
      ))}
    </div>
  );
}
