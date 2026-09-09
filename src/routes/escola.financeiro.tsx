import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CreditCard, TrendingUp, Loader2 } from "lucide-react";
import { getSchoolDashboard } from "@/lib/school-dashboard.functions";
import { requestPlanIncrease, getMyPendingPlanRequest } from "@/lib/school-dashboard.functions";
import { listSchoolPlans } from "@/lib/school-plans.functions";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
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

function RequestPlanIncreaseCard({ currentPlanName }: { currentPlanName: string | null }) {
  const [open, setOpen] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState("");
  const [note, setNote] = useState("");
  const qc = useQueryClient();

  const fetchPlans = useServerFn(listSchoolPlans);
  const { data: plansData } = useQuery({
    queryKey: ["school-plans"],
    queryFn: () => fetchPlans({ data: undefined }),
    enabled: open,
  });
  const plans = (plansData?.plans ?? []).filter((p) => p.name !== currentPlanName);

  const fetchPending = useServerFn(getMyPendingPlanRequest);
  const { data: pendingData } = useQuery({
    queryKey: ["school-pending-plan-request"],
    queryFn: () => fetchPending({ data: undefined }),
  });

  const request = useServerFn(requestPlanIncrease);
  const mut = useMutation({
    mutationFn: () =>
      request({ data: { requestedPlanId: selectedPlanId, note: note.trim() || undefined } }),
    onSuccess: () => {
      toast.success("Solicitação enviada! Nossa equipe vai analisar.");
      setOpen(false);
      setSelectedPlanId("");
      setNote("");
      qc.invalidateQueries({ queryKey: ["school-pending-plan-request"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (pendingData?.pending) {
    return (
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm">
        Você já tem uma solicitação de mudança de plano em análise pela nossa equipe.
      </div>
    );
  }

  if (!open) {
    return (
      <Button variant="outline" onClick={() => setOpen(true)}>
        <TrendingUp className="w-4 h-4 mr-2" /> Solicitar aumento de plano
      </Button>
    );
  }

  return (
    <div className="rounded-xl border bg-card p-4 space-y-3">
      <h2 className="font-semibold text-sm">Solicitar aumento de plano</h2>
      <div>
        <label className="text-xs text-muted-foreground">Novo plano desejado</label>
        <select
          value={selectedPlanId}
          onChange={(e) => setSelectedPlanId(e.target.value)}
          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm mt-1"
        >
          <option value="">Selecione um plano</option>
          {plans.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} {p.student_limit ? `(até ${p.student_limit} alunos)` : "(sob consulta)"}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="text-xs text-muted-foreground">Observação (opcional)</label>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="w-full text-sm bg-background border border-input rounded-md p-2 mt-1 min-h-[70px]"
          placeholder="Ex: já ultrapassamos o limite de alunos este ano"
        />
      </div>
      <div className="flex gap-2">
        <Button onClick={() => mut.mutate()} disabled={!selectedPlanId || mut.isPending}>
          {mut.isPending ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : null}
          Enviar solicitação
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          Cancelar
        </Button>
      </div>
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

      <RequestPlanIncreaseCard currentPlanName={contract?.planName ?? null} />

      <AccountDangerZone />
    </div>
  );
}
