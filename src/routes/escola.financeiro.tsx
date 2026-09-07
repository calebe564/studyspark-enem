import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { CreditCard } from "lucide-react";
import { getSchoolDashboard } from "@/lib/school-dashboard.functions";
import { AccountDangerZone } from "@/components/AccountDangerZone";

export const Route = createFileRoute("/escola/financeiro")({
  head: () => ({
    meta: [
      { title: "Plano e financeiro — Painel Escolar PROVAZ" },
      {
        name: "description",
        content:
          "Consulte o plano contratado, o valor, o ciclo de cobrança e as datas do contrato da sua escola na PROVAZ.",
      },
      { property: "og:title", content: "Plano e financeiro — Painel Escolar PROVAZ" },
      {
        property: "og:description",
        content: "Plano contratado, valor, ciclo de cobrança e datas do contrato da sua escola.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: EscolaFinanceiro,
});

function fmtBRL(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function fmtDate(iso: string | null) {
  return iso ? new Date(iso).toLocaleDateString("pt-BR") : "-";
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3 border-b last:border-0 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium text-right">{value}</span>
    </div>
  );
}

function EscolaFinanceiro() {
  const fetchDashboard = useServerFn(getSchoolDashboard);
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["school-dashboard"],
    queryFn: () => fetchDashboard({ data: undefined }),
    retry: false,
  });

  if (isLoading) return <div className="p-6 text-sm text-muted-foreground">Carregando…</div>;

  if (isError || !data) {
    return (
      <div className="p-6 max-w-lg mx-auto text-center space-y-2">
        <h1 className="text-lg font-semibold">Não foi possível carregar o financeiro</h1>
        <p className="text-sm text-muted-foreground">
          {error instanceof Error ? error.message : "Tente novamente em instantes."}
        </p>
      </div>
    );
  }

  const { contract, school } = data;

  return (
    <div className="p-4 sm:p-6 max-w-3xl mx-auto space-y-6">
      <h1 className="text-xl font-bold flex items-center gap-2">
        <CreditCard className="w-5 h-5 text-muted-foreground" />
        Plano e financeiro
      </h1>

      {!contract ? (
        <div className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">
          Sua escola ainda não possui um contrato ativo. Assim que a contratação for concluída, os
          dados de cobrança aparecem aqui.
        </div>
      ) : (
        <div className="rounded-xl border bg-card p-4">
          <Row label="Plano" value={contract.planName ?? "-"} />
          <Row
            label="Valor"
            value={
              contract.priceCents
                ? `${fmtBRL(contract.priceCents)}${contract.billingCycle === "monthly" ? "/mês" : "/ano"}`
                : "Sob consulta"
            }
          />
          <Row label="Ciclo" value={contract.billingCycle === "monthly" ? "Mensal" : "Anual"} />
          <Row label="Situação" value={contract.status} />
          <Row label="Fim do período gratuito" value={fmtDate(contract.trialEndDate)} />
          <Row label="Primeira cobrança" value={fmtDate(contract.firstBillingDate)} />
          <Row
            label="Licenças contratadas"
            value={school.studentLimit ? String(school.studentLimit) : "Sob consulta"}
          />
        </div>
      )}

      <AccountDangerZone />
    </div>
  );
}
