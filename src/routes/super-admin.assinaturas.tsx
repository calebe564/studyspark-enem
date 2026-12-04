import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import {
  CreditCard, Search, RefreshCw, Loader2, AlertTriangle, ChevronLeft, ChevronRight,
  CalendarClock, CheckCircle2, Clock, XCircle, AlertCircle, Link2,
} from "lucide-react";
import { listSubscriptions, type SubscriptionRow } from "@/lib/subscriptions-admin.functions";
import {
  listUnmatchedCaktoPayments,
  reprocessCaktoEvent,
  type UnmatchedCaktoPayment,
} from "@/lib/cakto-reconcile.functions";
import { SaPageHeader, SaCard } from "@/components/super-admin/SuperAdminSection";

export const Route = createFileRoute("/super-admin/assinaturas")({
  component: AssinaturasPage,
  head: () => ({ meta: [{ title: "Assinaturas · PROVAZ" }, { name: "robots", content: "noindex,nofollow" }] }),
});

const PLAN_LABEL: Record<string, string> = {
  premium_monthly: "Premium mensal",
  premium_annual: "Premium anual",
  premium_yearly: "Premium anual",
  premium: "Premium",
  elite_monthly: "Elite mensal",
  elite_annual: "Elite anual",
  elite_yearly: "Elite anual",
  elite: "Elite",
  pro_monthly: "Pro mensal",
  pro_yearly: "Pro anual",
};

function fmtDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("pt-BR");
}

function daysUntil(iso: string | null): number | null {
  if (!iso) return null;
  return Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000);
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    active: { label: "Ativo", cls: "sa-badge-success" },
    trialing: { label: "Trial", cls: "" },
    past_due: { label: "Atrasado", cls: "sa-badge-warn" },
    canceled: { label: "Cancelado", cls: "" },
    inactive: { label: "Inativo", cls: "" },
  };
  const m = map[status] ?? { label: status, cls: "" };
  return <span className={`sa-badge ${m.cls}`}>{m.label}</span>;
}

function PeriodEnd({ row }: { row: SubscriptionRow }) {
  const d = daysUntil(row.current_period_end);
  if (d === null) return <span className="text-[var(--sa-text-soft)]">—</span>;
  const expired = d < 0;
  const soon = d >= 0 && d <= 7;
  return (
    <div className="leading-tight">
      <div className="text-[12px] text-[var(--sa-text)]">{fmtDate(row.current_period_end)}</div>
      <div className={`text-[11px] ${expired ? "text-rose-400" : soon ? "text-amber-400" : "text-[var(--sa-text-soft)]"}`}>
        {expired ? `expirou há ${Math.abs(d)}d` : d === 0 ? "termina hoje" : `faltam ${d}d`}
      </div>
    </div>
  );
}

function AssinaturasPage() {
  const [search, setSearch] = useState("");
  const [plan, setPlan] = useState("all");
  const [status, setStatus] = useState("any");
  const [expiring, setExpiring] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 25;

  const fetchFn = useServerFn(listSubscriptions);
  const query = useQuery({
    queryKey: ["admin", "subscriptions", search, plan, status, expiring, page],
    queryFn: () =>
      fetchFn({
        data: {
          search: search || undefined,
          plan: plan === "all" ? undefined : plan,
          status: status === "any" ? undefined : (status as never),
          expiringWithinDays: expiring ? 7 : undefined,
          page,
          pageSize,
        },
      }),
  });

  const rows = query.data?.rows ?? [];
  const total = query.data?.total ?? 0;
  const summary = query.data?.summary;
  const plans = query.data?.availablePlans ?? [];
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const reset = () => {
    setSearch(""); setPlan("all"); setStatus("any"); setExpiring(false); setPage(1);
  };

  return (
    <div className="p-5 sm:p-8 max-w-[1500px] mx-auto">
      <SaPageHeader
        eyebrow="Operação · Assinaturas"
        title="Assinaturas"
        description="Acompanhe o ciclo de cada assinatura: aluno, plano, status e data de fim do período."
      />

      {/* === Resumo === */}
      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-6 gap-2.5 mb-5">
          <SummaryCard icon={<CreditCard className="w-4 h-4" />} label="Total" value={summary.total} />
          <SummaryCard icon={<CheckCircle2 className="w-4 h-4 text-emerald-400" />} label="Ativas" value={summary.active} />
          <SummaryCard icon={<Clock className="w-4 h-4" />} label="Em trial" value={summary.trialing} />
          <SummaryCard icon={<AlertCircle className="w-4 h-4 text-amber-400" />} label="Atrasadas" value={summary.pastDue} />
          <SummaryCard icon={<XCircle className="w-4 h-4" />} label="Canceladas" value={summary.canceled} />
          <SummaryCard icon={<CalendarClock className="w-4 h-4 text-amber-400" />} label="Vencem em 7 dias" value={summary.expiringIn7Days} />
        </div>
      )}

      {/* === Filtros === */}
      <SaCard
        title="Filtros & busca"
        description={`${total} assinaturas encontradas`}
        actions={
          <button className="sa-btn sa-btn-secondary" onClick={reset}>
            <RefreshCw className="w-3.5 h-3.5" /> Limpar
          </button>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
          <div className="md:col-span-2 relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--sa-text-soft)]" />
            <input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Buscar por nome, email ou plano…"
              className="sa-input pl-8 w-full"
            />
          </div>
          <select className="sa-input" value={plan} onChange={(e) => { setPlan(e.target.value); setPage(1); }}>
            <option value="all">Todos os planos</option>
            <option value="none">Sem plano</option>
            {plans.map((p) => <option key={p} value={p}>{PLAN_LABEL[p] ?? p}</option>)}
          </select>
          <select className="sa-input" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="any">Todos os status</option>
            <option value="active">Ativo</option>
            <option value="trialing">Em teste</option>
            <option value="past_due">Atrasado</option>
            <option value="canceled">Cancelado</option>
            <option value="inactive">Inativo</option>
          </select>
          <label className="md:col-span-4 flex items-center gap-2 text-[12px] text-[var(--sa-text-muted)]">
            <input type="checkbox" checked={expiring} onChange={(e) => { setExpiring(e.target.checked); setPage(1); }} />
            Mostrar apenas assinaturas que vencem nos próximos 7 dias
          </label>
        </div>
      </SaCard>

      {/* === Tabela === */}
      <div className="mt-5">
        <SaCard title="Lista de assinaturas" description="Cada linha é a assinatura de um aluno" padded={false}>
          {query.isLoading ? (
            <div className="p-10 text-center text-sm text-[var(--sa-text-soft)]">
              <Loader2 className="w-4 h-4 animate-spin inline mr-2" /> Carregando…
            </div>
          ) : query.isError ? (
            <div className="p-5 flex items-start gap-3 text-sm">
              <AlertTriangle className="w-5 h-5 text-[var(--sa-danger)] shrink-0" />
              <div className="text-[var(--sa-text-muted)]">
                {query.error instanceof Error ? query.error.message : "Erro ao carregar."}
              </div>
            </div>
          ) : rows.length === 0 ? (
            <div className="p-10 text-center text-sm text-[var(--sa-text-soft)]">
              <CreditCard className="w-5 h-5 inline mb-1" />
              <div>Nenhuma assinatura corresponde aos filtros.</div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="sa-table w-full">
                <thead>
                  <tr>
                    <th>Aluno</th>
                    <th>Plano</th>
                    <th>Status</th>
                    <th>Início do período</th>
                    <th>Fim do período</th>
                    <th>Origem</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <div
                            className="w-8 h-8 rounded-full grid place-items-center text-[11px] font-bold text-white"
                            style={{ background: "var(--sa-gradient)" }}
                          >
                            {(r.display_name ?? r.email ?? "?")[0]?.toUpperCase()}
                          </div>
                          <div className="leading-tight">
                            <div className="font-medium text-[var(--sa-text)]">{r.display_name ?? "—"}</div>
                            <div className="text-[11px] text-[var(--sa-text-soft)]">{r.email ?? "—"}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="sa-badge">{r.plan ? (PLAN_LABEL[r.plan] ?? r.plan) : "sem plano"}</span>
                        {r.cancel_at_period_end && (
                          <div className="text-[11px] text-amber-400 mt-0.5">cancela no fim do ciclo</div>
                        )}
                      </td>
                      <td><StatusBadge status={r.status} /></td>
                      <td className="text-[12px] text-[var(--sa-text-muted)]">{fmtDate(r.current_period_start)}</td>
                      <td><PeriodEnd row={r} /></td>
                      <td className="text-[12px] text-[var(--sa-text-soft)]">
                        {r.provider === "cakto" ? "Cakto" : r.provider === "stripe" ? "Stripe" : "Manual"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {rows.length > 0 && (
            <div className="px-5 py-3 flex items-center justify-between border-t border-[var(--sa-border)] text-[12px] text-[var(--sa-text-soft)]">
              <span>Página <strong className="text-[var(--sa-text)]">{page}</strong> de {totalPages} · {total} assinaturas</span>
              <div className="flex items-center gap-1.5">
                <button className="sa-btn sa-btn-secondary" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button className="sa-btn sa-btn-secondary" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </SaCard>

        <UnmatchedPaymentsCard />
      </div>
    </div>
  );
}

function UnmatchedPaymentsCard() {
  const queryClient = useQueryClient();
  const fetchUnmatched = useServerFn(listUnmatchedCaktoPayments);
  const reprocessFn = useServerFn(reprocessCaktoEvent);
  const q = useQuery({
    queryKey: ["admin", "cakto-unmatched"],
    queryFn: () => fetchUnmatched(),
  });
  const payments = q.data?.payments ?? [];
  const [accountEmail, setAccountEmail] = useState<Record<string, string>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const reprocess = async (p: UnmatchedCaktoPayment) => {
    const email = (accountEmail[p.eventKey] ?? "").trim().toLowerCase();
    if (!email) {
      toast.error("Informe o e-mail da conta do aluno.");
      return;
    }
    setBusyKey(p.eventKey);
    try {
      const r = await reprocessFn({ data: { eventKey: p.eventKey, accountEmail: email } });
      toast.success(`Assinatura ${r.planLabel} vinculada a ${r.accountEmail}.`);
      void queryClient.invalidateQueries({ queryKey: ["admin", "cakto-unmatched"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "subscriptions"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao vincular pagamento.");
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <SaCard
      title="Pagamentos Cakto sem conta"
      description="Compras aprovadas cujo e-mail não bateu com nenhuma conta. Vincule manualmente ao e-mail da conta do aluno — ou peça ao aluno para vincular em Minha assinatura."
    >
      {q.isLoading ? (
        <div className="px-5 py-4 text-[12px] text-[var(--sa-text-soft)] flex items-center gap-2">
          <Loader2 className="w-3.5 h-3.5 animate-spin" /> Carregando…
        </div>
      ) : payments.length === 0 ? (
        <p className="px-5 py-4 text-[12px] text-[var(--sa-text-soft)]">
          Nenhum pagamento pendente de vinculação.
        </p>
      ) : (
        <ul className="divide-y divide-[rgba(148,163,220,0.08)]">
          {payments.map((p) => (
            <li key={p.eventKey} className="flex flex-wrap items-center gap-3 px-5 py-3">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold text-[var(--sa-text)]">
                  {p.planLabel} · {p.email ?? "sem e-mail"}
                </p>
                <p className="text-[11px] text-[var(--sa-text-soft)]">
                  {new Date(p.createdAt).toLocaleString("pt-BR")}
                  {p.txId ? ` · transação ${p.txId}` : ""}
                </p>
              </div>
              <input
                type="email"
                placeholder="e-mail da conta do aluno"
                value={accountEmail[p.eventKey] ?? ""}
                onChange={(e) => setAccountEmail((m) => ({ ...m, [p.eventKey]: e.target.value }))}
                className="sa-input w-64"
              />
              <button
                className="sa-btn sa-btn-primary"
                onClick={() => void reprocess(p)}
                disabled={busyKey === p.eventKey}
              >
                {busyKey === p.eventKey ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Link2 className="w-3.5 h-3.5" />}
                Vincular
              </button>
            </li>
          ))}
        </ul>
      )}
    </SaCard>
  );
}

function SummaryCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <div className="sa-card p-3.5 flex items-center gap-3">
      <div className="w-8 h-8 rounded-lg grid place-items-center bg-[var(--sa-surface-2)] text-[var(--sa-text-muted)]">
        {icon}
      </div>
      <div className="leading-tight">
        <div className="text-[18px] font-bold text-[var(--sa-text)]">{value}</div>
        <div className="text-[11px] text-[var(--sa-text-soft)]">{label}</div>
      </div>
    </div>
  );
}
