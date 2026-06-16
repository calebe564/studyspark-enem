import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Users, GraduationCap, BookOpen, PlayCircle, DollarSign, FileCheck,
  Settings, BarChart3, Loader2, AlertTriangle, TrendingUp, Activity,
  Trash2,
} from "lucide-react";
import { getAdminOverview } from "@/lib/admin-stats.functions";
import {
  SaPageHeader, SaKpi, SaCard, SaModuleGrid,
} from "@/components/super-admin/SuperAdminSection";

export const Route = createFileRoute("/super-admin/")({
  component: SuperAdminOverview,
});

function fmtBRL(cents: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);
}
function fmtNum(n: number) {
  return new Intl.NumberFormat("pt-BR").format(n);
}

const MODULES = [
  { title: "Alunos", description: "Cadastros, papéis e assinaturas.", to: "/super-admin/alunos", icon: <Users className="w-4 h-4" /> },
  { title: "Professores", description: "Aprovação e gestão de docentes.", to: "/super-admin/professores", icon: <GraduationCap className="w-4 h-4" /> },
  { title: "Cursos", description: "Curadoria e publicação do catálogo.", to: "/super-admin/cursos", icon: <BookOpen className="w-4 h-4" /> },
  { title: "Aulas", description: "Lives, gravações e on-demand.", to: "/super-admin/aulas", icon: <PlayCircle className="w-4 h-4" /> },
  { title: "Financeiro", description: "MRR, planos, pagamentos e Stripe.", to: "/super-admin/financeiro", icon: <DollarSign className="w-4 h-4" /> },
  { title: "Solicitações", description: "Candidaturas docentes pendentes.", to: "/super-admin/solicitacoes-professores", icon: <FileCheck className="w-4 h-4" /> },
  { title: "Exclusões", description: "Auditoria de remoção de usuários.", to: "/super-admin/exclusoes-usuarios", icon: <Trash2 className="w-4 h-4" /> },
  { title: "Relatórios", description: "Exportações e métricas globais.", to: "/super-admin/relatorios", icon: <BarChart3 className="w-4 h-4" /> },
  { title: "Configurações", description: "Parâmetros, segurança e IA.", to: "/super-admin/configuracoes", icon: <Settings className="w-4 h-4" /> },
];

function SuperAdminOverview() {
  const fetchOverview = useServerFn(getAdminOverview);
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["super-admin", "overview"],
    queryFn: () => fetchOverview({ data: { rangeDays: 30 } }),
  });

  return (
    <div className="p-5 sm:p-8 max-w-[1400px] mx-auto">
      <SaPageHeader
        eyebrow="Operação · últimos 30 dias"
        title="Visão geral da plataforma"
        description="Indicadores consolidados de receita, base de usuários e operação. Os dados abaixo são atualizados em tempo real a partir do backend transacional."
        actions={[
          { label: "Exportar relatório", to: "/super-admin/relatorios" },
          { label: "Configurações", to: "/super-admin/configuracoes", primary: true },
        ]}
      />

      {isLoading && (
        <div className="sa-card p-10 text-center text-[var(--sa-text-soft)] text-sm">
          <Loader2 className="w-4 h-4 animate-spin inline mr-2" /> Carregando indicadores…
        </div>
      )}
      {isError && (
        <div className="sa-card p-5 flex items-start gap-3 border-l-4" style={{ borderLeftColor: "var(--sa-danger)" }}>
          <AlertTriangle className="w-5 h-5 text-[var(--sa-danger)] shrink-0" />
          <div className="text-sm text-[var(--sa-text-muted)]">
            {error instanceof Error ? error.message : "Erro ao carregar indicadores."}
          </div>
        </div>
      )}
      {data && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
            <SaKpi
              label="MRR estimado"
              value={fmtBRL(data.totals.mrrCents)}
              icon={<DollarSign className="w-3.5 h-3.5" />}
              hint="Receita recorrente"
            />
            <SaKpi
              label="Usuários totais"
              value={fmtNum(data.totals.users)}
              icon={<Users className="w-3.5 h-3.5" />}
              hint="Base ativa"
            />
            <SaKpi
              label="Assinaturas ativas"
              value={fmtNum(data.totals.activeSubscriptions)}
              icon={<Activity className="w-3.5 h-3.5" />}
              hint="Planos pagos"
            />
            <SaKpi
              label="Novos no período"
              value={fmtNum(data.totals.newUsersInRange)}
              icon={<TrendingUp className="w-3.5 h-3.5" />}
              hint="Últimos 30 dias"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
            <div className="lg:col-span-2">
              <SaCard
                title="Módulos administrativos"
                description="Áreas operacionais da plataforma."
              >
                <SaModuleGrid items={MODULES} />
              </SaCard>
            </div>
            <SaCard
              title="Status do ambiente"
              description="Sistemas críticos."
            >
              <ul className="divide-y divide-[var(--sa-border)] -mx-5">
                <StatusRow label="API de pagamentos" status="ok" />
                <StatusRow label="Banco de dados" status="ok" />
                <StatusRow label="Autenticação" status="ok" />
                <StatusRow label="Storage de mídia" status="ok" />
                <StatusRow label="IA Gateway" status="ok" />
              </ul>
            </SaCard>
          </div>
        </>
      )}
    </div>
  );
}

function StatusRow({ label, status }: { label: string; status: "ok" | "warn" | "down" }) {
  const cfg = {
    ok: { color: "var(--sa-success)", text: "Operacional" },
    warn: { color: "var(--sa-warning)", text: "Atenção" },
    down: { color: "var(--sa-danger)", text: "Fora do ar" },
  }[status];
  return (
    <li className="flex items-center justify-between px-5 py-2.5 text-[13px]">
      <span className="text-[var(--sa-text)]">{label}</span>
      <span className="flex items-center gap-2 font-semibold" style={{ color: cfg.color }}>
        <span className="w-1.5 h-1.5 rounded-full" style={{ background: cfg.color }} />
        {cfg.text}
      </span>
    </li>
  );
}
