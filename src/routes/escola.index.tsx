import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { getSchoolDashboard } from "@/lib/school-dashboard.functions";
import { Users, BookOpen, CreditCard, Building2, Copy, Check } from "lucide-react";
import { useState } from "react";

export const Route = createFileRoute("/escola/")({
  component: EscolaDashboard,
});

function fmtBRL(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

const STATUS_LABEL: Record<string, string> = {
  trial: "Período gratuito",
  active: "Ativo",
  overdue: "Pagamento pendente",
  suspended: "Suspenso",
  cancelled: "Cancelado",
  expired: "Expirado",
};

function KpiCard({
  icon: Icon,
  label,
  value,
  sub,
}: {
  icon: typeof Users;
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center mb-3">
        <Icon className="w-4 h-4" />
      </div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-2xl font-bold mt-0.5">{value}</p>
      {sub && <p className="text-xs text-muted-foreground mt-1">{sub}</p>}
    </div>
  );
}

function EscolaDashboard() {
  const fetchDashboard = useServerFn(getSchoolDashboard);
  const [copied, setCopied] = useState(false);
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["school-dashboard"],
    queryFn: () => fetchDashboard({ data: undefined }),
    retry: false,
  });

  if (isLoading) {
    return <div className="p-6 text-sm text-muted-foreground">Carregando…</div>;
  }

  if (isError || !data) {
    return (
      <div className="p-6 max-w-lg mx-auto text-center space-y-3">
        <h1 className="text-lg font-semibold">Não foi possível abrir o painel da escola</h1>
        <p className="text-sm text-muted-foreground">
          {error instanceof Error
            ? error.message
            : "Sua conta pode ainda não estar vinculada a uma escola. Fale com o suporte se o problema continuar."}
        </p>
        <div className="flex items-center justify-center gap-2 pt-1">
          <button
            onClick={() => void refetch()}
            className="text-sm px-4 py-2 rounded-lg border hover:border-primary/40"
          >
            Tentar de novo
          </button>
          <Link to="/" className="text-sm px-4 py-2 rounded-lg border hover:border-primary/40">
            Ir para a página inicial
          </Link>
        </div>
      </div>
    );
  }

  const { school, contract, totals } = data;
  const limitUsedPct = school.studentLimit
    ? Math.round((totals.studentsTotal / school.studentLimit) * 100)
    : null;

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Building2 className="w-5 h-5 text-muted-foreground" />
            {school.tradeName}
          </h1>
          <button
            onClick={() => {
              navigator.clipboard.writeText(school.schoolCode);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
            className="text-xs text-muted-foreground mt-1 flex items-center gap-1.5 hover:text-foreground"
          >
            Código da escola: <span className="font-mono font-medium">{school.schoolCode}</span>
            {copied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
          </button>
        </div>
        {contract && (
          <span className="text-xs px-3 py-1.5 rounded-full bg-primary/10 text-primary font-medium">
            {STATUS_LABEL[contract.status] ?? contract.status}
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          icon={Users}
          label="Alunos matriculados"
          value={String(totals.studentsTotal)}
          sub={school.studentLimit ? `de ${school.studentLimit} licenças` : undefined}
        />
        <KpiCard icon={Users} label="Alunos ativos" value={String(totals.studentsActive)} />
        <KpiCard icon={BookOpen} label="Turmas" value={String(totals.classroomsTotal)} />
        <KpiCard
          icon={CreditCard}
          label="Plano"
          value={contract?.planName ?? "-"}
          sub={
            contract && !contract.priceCents
              ? "Sob consulta"
              : contract
                ? `${fmtBRL(contract.priceCents)}${contract.billingCycle === "monthly" ? "/mês" : "/ano"}`
                : undefined
          }
        />
      </div>

      {limitUsedPct !== null && (
        <div className="rounded-xl border bg-card p-4">
          <div className="flex items-center justify-between text-sm mb-2">
            <span className="text-muted-foreground">Licenças utilizadas</span>
            <span className="font-medium">
              {totals.studentsTotal} / {school.studentLimit}
            </span>
          </div>
          <div className="h-2 rounded-full bg-muted overflow-hidden">
            <div
              className={`h-full rounded-full ${limitUsedPct >= 100 ? "bg-destructive" : limitUsedPct >= 80 ? "bg-amber-500" : "bg-primary"}`}
              style={{ width: `${Math.min(100, limitUsedPct)}%` }}
            />
          </div>
          {limitUsedPct >= 80 && (
            <p className="text-xs text-amber-600 mt-2">
              {limitUsedPct >= 100
                ? "Limite de licenças atingido - novos alunos não podem ser cadastrados."
                : limitUsedPct >= 90
                  ? "Seu limite de licenças está quase atingido."
                  : "Você está próximo do limite de licenças."}
            </p>
          )}
        </div>
      )}

      {contract?.trialEndDate && contract.status === "trial" && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 text-sm">
          <p className="font-medium">Você está no período gratuito de 30 dias.</p>
          <p className="text-muted-foreground mt-1">
            Trial até {new Date(contract.trialEndDate).toLocaleDateString("pt-BR")}
            {contract.firstBillingDate && (
              <>
                {" "}
                - primeira cobrança em{" "}
                {new Date(contract.firstBillingDate).toLocaleDateString("pt-BR")}
              </>
            )}
          </p>
        </div>
      )}

      <div className="grid sm:grid-cols-2 gap-3">
        <Link
          to="/escola/alunos"
          className="rounded-xl border bg-card p-4 hover:border-primary/40 transition-colors"
        >
          <Users className="w-5 h-5 text-muted-foreground mb-2" />
          <p className="font-medium text-sm">Gerenciar alunos</p>
          <p className="text-xs text-muted-foreground mt-0.5">Cadastrar, importar e acompanhar</p>
        </Link>
        <Link
          to="/escola/turmas"
          className="rounded-xl border bg-card p-4 hover:border-primary/40 transition-colors"
        >
          <BookOpen className="w-5 h-5 text-muted-foreground mb-2" />
          <p className="font-medium text-sm">Gerenciar turmas</p>
          <p className="text-xs text-muted-foreground mt-0.5">Criar turmas e códigos de acesso</p>
        </Link>
      </div>
    </div>
  );
}
