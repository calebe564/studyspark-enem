import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import {
  DollarSign, TrendingUp, TrendingDown, Crown, Activity,
  Loader2, AlertTriangle,
} from "lucide-react";
import { getAdminOverview } from "@/lib/admin-stats.functions";

export const Route = createFileRoute("/admin/financeiro")({
  component: AdminFinance,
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

function AdminFinance() {
  const fetchOverview = useServerFn(getAdminOverview);
  const [range, setRange] = useState(30);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["admin", "finance", range],
    queryFn: () => fetchOverview({ data: { rangeDays: range } }),
  });

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-end justify-between flex-wrap gap-4">
        <div>
          <div className="text-[10px] tracking-[0.3em] text-amber-400 font-bold mb-2">
            RECEITA E ASSINATURAS
          </div>
          <h1 className="font-display text-3xl font-black">Financeiro</h1>
          <p className="text-white/40 text-sm mt-1">
            MRR, churn, novas assinaturas e cancelamentos.
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 rounded-lg bg-white/[0.04] border border-white/10">
          {RANGES.map((r) => (
            <button
              key={r.value}
              onClick={() => setRange(r.value)}
              className={`px-3 py-1.5 text-[11px] font-bold rounded-md transition ${
                range === r.value ? "bg-white/[0.08] text-white" : "text-white/50 hover:text-white"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-12 text-center text-white/50">
          <Loader2 className="w-5 h-5 animate-spin inline mr-2" /> Carregando…
        </div>
      )}

      {isError && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/5 p-6 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
          <div className="text-sm">
            {error instanceof Error ? error.message : "Erro ao carregar."}
          </div>
        </div>
      )}

      {data && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Kpi label="MRR estimado" value={fmtBRL(data.totals.mrrCents)} icon={DollarSign} color="from-emerald-400 to-cyan-500" />
            <Kpi label="Receita anualizada" value={fmtBRL(data.totals.mrrCents * 12)} icon={TrendingUp} color="from-amber-400 to-orange-500" />
            <Kpi label="Assinaturas ativas" value={fmtNum(data.totals.activeSubscriptions)} icon={Crown} color="from-fuchsia-500 to-violet-500" />
            <Kpi
              label="Churn no período"
              value={`${data.trends.churnPct.toFixed(2)}%`}
              icon={data.trends.churnPct < 5 ? Activity : TrendingDown}
              color="from-rose-400 to-pink-500"
            />
          </div>

          <div className="grid lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 rounded-2xl bg-gradient-to-b from-white/[0.04] to-white/[0.01] border border-white/10 p-6">
              <div className="font-display font-black text-lg mb-4">Novas assinaturas / dia</div>
              <RevenueBars series={data.series.revenueDaily} />
            </div>
            <div className="rounded-2xl bg-gradient-to-b from-white/[0.04] to-white/[0.01] border border-white/10 p-6">
              <div className="font-display font-black text-lg mb-4">Composição</div>
              {data.plans.length === 0 ? (
                <div className="text-sm text-white/40">Sem assinaturas ativas.</div>
              ) : (
                data.plans.map((p) => (
                  <div key={p.plan} className="flex items-center justify-between py-2 border-b border-white/5 last:border-0">
                    <span className="text-sm text-white/70">{p.plan || "premium"}</span>
                    <span className="font-mono text-sm">{fmtNum(p.count)}</span>
                  </div>
                ))
              )}
              <div className="mt-4 pt-3 border-t border-white/5 text-[11px] text-white/40">
                Cancelamentos no período:{" "}
                <span className="font-bold text-rose-300">
                  {fmtNum(data.totals.canceledLastPeriod)}
                </span>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function Kpi({
  label, value, icon: Icon, color,
}: { label: string; value: string; icon: typeof DollarSign; color: string }) {
  return (
    <div className="relative rounded-2xl bg-gradient-to-b from-white/[0.04] to-white/[0.01] border border-white/10 p-5 overflow-hidden">
      <div className={`absolute -top-12 -right-12 w-32 h-32 rounded-full bg-gradient-to-br ${color} opacity-20 blur-2xl`} />
      <div className={`w-9 h-9 rounded-lg bg-gradient-to-br ${color} grid place-items-center mb-4`}>
        <Icon className="w-4 h-4 text-white" />
      </div>
      <div className="font-display text-2xl font-black tracking-tight">{value}</div>
      <div className="text-[11px] text-white/40 mt-0.5">{label}</div>
    </div>
  );
}

function RevenueBars({ series }: { series: Array<{ day: string; count: number }> }) {
  const max = Math.max(1, ...series.map((s) => s.count));
  return (
    <div className="h-48 flex items-end gap-1">
      {series.map((s) => (
        <div key={s.day} className="flex-1 flex flex-col items-center justify-end h-full" title={`${s.day}: ${s.count}`}>
          <div
            className="w-full rounded-t-md bg-gradient-to-t from-amber-500/80 via-orange-500/70 to-rose-400/70"
            style={{ height: `${(s.count / max) * 100}%`, minHeight: 2 }}
          />
        </div>
      ))}
    </div>
  );
}
