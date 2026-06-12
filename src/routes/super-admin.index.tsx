import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Users, GraduationCap, BookOpen, PlayCircle, DollarSign, FileCheck,
  Settings, BarChart3, Crown, Loader2, AlertTriangle,
} from "lucide-react";
import { getAdminOverview } from "@/lib/admin-stats.functions";
import { SuperAdminCardGrid } from "@/components/super-admin/SuperAdminSection";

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
  { title: "Alunos", description: "Gerencie cadastros, bans, papéis e assinaturas dos alunos.", to: "/super-admin/alunos", icon: <Users className="w-5 h-5" /> },
  { title: "Professores", description: "Aprove, suspenda e gerencie professores ativos da plataforma.", to: "/super-admin/professores", icon: <GraduationCap className="w-5 h-5" /> },
  { title: "Cursos", description: "Curadoria, publicação e organização do catálogo de cursos.", to: "/super-admin/cursos", icon: <BookOpen className="w-5 h-5" /> },
  { title: "Aulas", description: "Aulas ao vivo, gravações e conteúdo on-demand.", to: "/super-admin/aulas", icon: <PlayCircle className="w-5 h-5" /> },
  { title: "Financeiro", description: "MRR, planos, pagamentos, reembolsos e Stripe.", to: "/super-admin/financeiro", icon: <DollarSign className="w-5 h-5" /> },
  { title: "Solicitações de Professores", description: "Aprovar, rejeitar e auditar candidaturas docentes.", to: "/super-admin/solicitacoes-professores", icon: <FileCheck className="w-5 h-5" /> },
  { title: "Relatórios", description: "Métricas, exportações e auditoria geral da plataforma.", to: "/super-admin/relatorios", icon: <BarChart3 className="w-5 h-5" /> },
  { title: "Configurações", description: "Parâmetros globais, segurança, IA e integrações.", to: "/super-admin/configuracoes", icon: <Settings className="w-5 h-5" /> },
];

function SuperAdminOverview() {
  const fetchOverview = useServerFn(getAdminOverview);
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["super-admin", "overview"],
    queryFn: () => fetchOverview({ data: { rangeDays: 30 } }),
  });

  return (
    <div className="p-5 sm:p-8 space-y-8">
      <div>
        <div className="text-[10px] tracking-[0.3em] text-amber-400 font-bold mb-2 flex items-center gap-2">
          <Crown className="w-3 h-3" /> CONSOLE EXCLUSIVO · SUPER ADMIN
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-black">Controle total da Norta Academy</h1>
        <p className="text-white/50 text-sm mt-1.5 max-w-2xl">
          Painel isolado do ambiente do aluno. Aqui você gerencia toda a plataforma — pessoas, conteúdo, finanças e configurações globais.
        </p>
      </div>

      {isLoading && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-10 text-center text-white/50">
          <Loader2 className="w-5 h-5 animate-spin inline mr-2" /> Carregando métricas…
        </div>
      )}
      {isError && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/5 p-6 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
          <div className="text-sm text-white/70">{error instanceof Error ? error.message : "Erro ao carregar."}</div>
        </div>
      )}
      {data && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <Kpi label="MRR estimado" value={fmtBRL(data.totals.mrrCents)} color="from-emerald-400 to-cyan-500" icon={<DollarSign className="w-4 h-4" />} />
          <Kpi label="Usuários totais" value={fmtNum(data.totals.users)} color="from-fuchsia-500 to-violet-500" icon={<Users className="w-4 h-4" />} />
          <Kpi label="Assinaturas ativas" value={fmtNum(data.totals.activeSubscriptions)} color="from-amber-400 to-orange-500" icon={<Crown className="w-4 h-4" />} />
          <Kpi label="Novos no período" value={fmtNum(data.totals.newUsersInRange)} color="from-cyan-400 to-blue-500" icon={<BarChart3 className="w-4 h-4" />} />
        </div>
      )}

      <div>
        <h2 className="font-display font-black text-lg mb-3">Módulos administrativos</h2>
        <SuperAdminCardGrid items={MODULES} />
      </div>
    </div>
  );
}

function Kpi({ label, value, color, icon }: { label: string; value: string; color: string; icon: React.ReactNode }) {
  return (
    <div className="relative rounded-2xl bg-gradient-to-b from-white/[0.04] to-white/[0.01] border border-white/10 p-4 sm:p-5 overflow-hidden">
      <div className={`absolute -top-10 -right-10 w-28 h-28 rounded-full bg-gradient-to-br ${color} opacity-20 blur-2xl`} />
      <div className={`relative w-9 h-9 rounded-lg bg-gradient-to-br ${color} grid place-items-center mb-3 text-white`}>{icon}</div>
      <div className="font-display text-xl sm:text-2xl font-black tracking-tight">{value}</div>
      <div className="text-[11px] text-white/40 mt-0.5">{label}</div>
    </div>
  );
}
