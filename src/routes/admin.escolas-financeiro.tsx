import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  approvePlanChangeRequest,
  getSchoolFinancialOverview,
  listPlanChangeRequests,
  rejectPlanChangeRequest,
} from "@/lib/school-admin.functions";
import { Check, DollarSign, Loader2, Percent, TrendingUp, Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/escolas-financeiro")({
  component: AdminEscolasFinanceiroPage,
  head: () => ({
    meta: [
      { title: "Financeiro Escolar · Admin · PROVAZ" },
      {
        name: "description",
        content: "Acompanhe indicadores escolares e analise solicitações de mudança de plano na PROVAZ.",
      },
      { property: "og:title", content: "Financeiro Escolar · Admin · PROVAZ" },
      {
        property: "og:description",
        content: "Indicadores financeiros e solicitações de mudança de plano das escolas parceiras.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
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
  const queryClient = useQueryClient();
  const [rejectionId, setRejectionId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const fetchOverview = useServerFn(getSchoolFinancialOverview);
  const fetchRequests = useServerFn(listPlanChangeRequests);
  const approveRequest = useServerFn(approvePlanChangeRequest);
  const rejectRequest = useServerFn(rejectPlanChangeRequest);
  const { data, isLoading } = useQuery({
    queryKey: ["admin-school-financial"],
    queryFn: () => fetchOverview({ data: undefined }),
  });
  const { data: requestsData, isLoading: requestsLoading } = useQuery({
    queryKey: ["admin-school-plan-change-requests", "pending"],
    queryFn: () => fetchRequests({ data: { status: "pending" } }),
  });

  const refreshRequests = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin-school-plan-change-requests"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-school-financial"] }),
    ]);
  };

  const approveMutation = useMutation({
    mutationFn: (requestId: string) => approveRequest({ data: { requestId } }),
    onSuccess: async () => {
      toast.success("Mudança de plano aprovada");
      await refreshRequests();
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : "Não foi possível aprovar a solicitação."),
  });

  const rejectMutation = useMutation({
    mutationFn: ({ requestId, reason }: { requestId: string; reason: string }) =>
      rejectRequest({ data: { requestId, reason } }),
    onSuccess: async () => {
      toast.success("Solicitação rejeitada");
      setRejectionId(null);
      setRejectionReason("");
      await refreshRequests();
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : "Não foi possível rejeitar a solicitação."),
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

      <section className="mb-8" aria-labelledby="plan-change-heading">
        <div className="flex items-end justify-between gap-3 mb-3">
          <div>
            <h2 id="plan-change-heading" className="text-sm font-semibold">
              Solicitações de mudança de plano
            </h2>
            <p className="text-xs text-white/40 mt-1">
              Analise os pedidos pendentes enviados pelas escolas.
            </p>
          </div>
          {!requestsLoading && (
            <span className="text-xs font-semibold text-white/60">
              {requestsData?.requests.length ?? 0} pendente(s)
            </span>
          )}
        </div>

        {requestsLoading ? (
          <div className="console-card p-5 text-sm text-white/40 flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> Carregando solicitações…
          </div>
        ) : !requestsData?.requests.length ? (
          <div className="console-card p-5 text-sm text-white/40">
            Não há solicitações pendentes.
          </div>
        ) : (
          <div className="space-y-3">
            {requestsData.requests.map((request) => {
              const isThisPending =
                (approveMutation.isPending && approveMutation.variables === request.id) ||
                (rejectMutation.isPending && rejectMutation.variables?.requestId === request.id);

              return (
                <article key={request.id} className="console-card p-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold truncate">
                        {request.school_name ?? "Escola sem nome"}
                      </h3>
                      <p className="text-xs text-white/60 mt-1">
                        {request.current_plan_name ?? "Sem plano"} → {request.requested_plan_name ?? "Plano solicitado"}
                      </p>
                      <p className="text-xs text-white/40 mt-1">
                        Enviado em {new Date(request.created_at).toLocaleDateString("pt-BR")}
                      </p>
                      {request.note && (
                        <p className="text-sm text-white/60 mt-3 whitespace-pre-wrap">{request.note}</p>
                      )}
                    </div>

                    <div className="flex gap-2 shrink-0">
                      <Button
                        size="sm"
                        onClick={() => approveMutation.mutate(request.id)}
                        disabled={isThisPending}
                      >
                        {approveMutation.isPending && approveMutation.variables === request.id ? (
                          <Loader2 className="animate-spin" />
                        ) : (
                          <Check />
                        )}
                        Aprovar
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setRejectionId(rejectionId === request.id ? null : request.id);
                          setRejectionReason("");
                        }}
                        disabled={isThisPending}
                      >
                        <X /> Rejeitar
                      </Button>
                    </div>
                  </div>

                  {rejectionId === request.id && (
                    <div className="mt-4 pt-4 border-t border-white/10">
                      <label htmlFor={`rejection-${request.id}`} className="text-xs font-semibold">
                        Motivo da rejeição
                      </label>
                      <textarea
                        id={`rejection-${request.id}`}
                        value={rejectionReason}
                        onChange={(event) => setRejectionReason(event.target.value)}
                        maxLength={500}
                        placeholder="Explique o motivo para registrar a decisão"
                        className="mt-2 w-full min-h-20 rounded-lg border border-white/10 bg-white/[0.02] p-3 text-sm focus:outline-none focus:border-[var(--con-accent)]"
                      />
                      <div className="flex justify-end gap-2 mt-2">
                        <Button size="sm" variant="ghost" onClick={() => setRejectionId(null)}>
                          Cancelar
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          disabled={rejectionReason.trim().length < 2 || rejectMutation.isPending}
                          onClick={() =>
                            rejectMutation.mutate({ requestId: request.id, reason: rejectionReason.trim() })
                          }
                        >
                          {rejectMutation.isPending ? <Loader2 className="animate-spin" /> : <X />}
                          Confirmar rejeição
                        </Button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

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
