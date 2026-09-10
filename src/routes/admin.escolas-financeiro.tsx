import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { getSchoolFinancialOverview } from "@/lib/school-admin.functions";
import { DollarSign, Users, TrendingUp, Percent } from "lucide-react";

export const Route = createFileRoute("/admin/escolas-financeiro")({
  component: AdminEscolasFinanceiroPage,
  head: () => ({
    meta: [
      { title: "Financeiro Escolar · Admin · PROVAZ" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

function fmtBRL(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function KpiCard({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof DollarSign;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
      <div className="w-9 h-9 rounded-lg bg-primary/15 text-primary flex items-center justify-center mb-3">
        <Icon className="w-4 h-4" />
      </div>
      <p className="text-xs text-white/40">{label}</p>
      <p className="text-2xl font-bold mt-0.5">{value}</p>
    </div>
  );
}

function AdminEscolasFinanceiroPage() {
  const fetchOverview = useServerFn(getSchoolFinancialOverview);
  const { data, isLoading } = useQuery({
    queryKey: ["admin-school-financial"],
    queryFn: () => fetchOverview({ data: undefined }),
  });

  if (isLoading || !data) {
    return <div className="p-6 text-sm text-white/40">Carregando…</div>;
  }

  const maxCount = Math.max(...data.funnel.map((f) => f.count), 1);

  return (
    <div className="p-4 sm:p-6 max-w-4xl mx-auto">
      <h1 className="text-lg font-semibold mb-1">Financeiro Escolar</h1>
      <p className="text-xs text-white/40 mb-5">
        Escolas Parceiras — dado real, calculado a partir dos contratos e solicitações
      </p>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-8">
        <KpiCard icon={DollarSign} label="MRR" value={fmtBRL(data.mrrCents)} />
        <KpiCard icon={Users} label="Escolas pagantes" value={String(data.activeSchools)} />
        <KpiCard icon={TrendingUp} label="Em período gratuito" value={String(data.trialSchools)} />
        <KpiCard
          icon={Percent}
          label="Conversão trial → pagante"
          value={data.conversionTrialToPagante !== null ? `${data.conversionTrialToPagante}%` : "—"}
        />
      </div>

      {data.ticketMedioCents !== null && (
        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 mb-8 text-sm">
          <span className="text-white/40">Ticket médio mensal: </span>
          <span className="font-semibold">{fmtBRL(data.ticketMedioCents)}</span>
        </div>
      )}

      <h2 className="text-sm font-semibold mb-3">Funil de Escolas</h2>
      <div className="space-y-3">
        {data.funnel.map((stage) => (
          <div key={stage.key}>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-white/60">{stage.label}</span>
              <span className="font-semibold">{stage.count}</span>
            </div>
            <div className="h-2 rounded-full bg-white/5 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-primary to-fuchsia-500"
                style={{ width: `${(stage.count / maxCount) * 100}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {data.funnel.every((f) => f.count === 0) && (
        <p className="text-xs text-white/40 mt-6">
          Ainda não há nenhuma escola no funil — assim que a primeira solicitação chegar pelo fluxo
          "Sou escola", os números aparecem aqui automaticamente.
        </p>
      )}
    </div>
  );
}
