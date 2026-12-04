import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import {
  Users,
  GraduationCap,
  BookOpen,
  PlayCircle,
  DollarSign,
  FileCheck,
  Settings,
  BarChart3,
  Loader2,
  AlertTriangle,
  TrendingUp,
  Activity,
  Trash2,
  Sparkles,
  ArrowUpRight,
  Search,
  Filter,
  Download,
} from "lucide-react";
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
  Line,
  LineChart,
} from "recharts";
import { getAdminOverview } from "@/lib/admin-stats.functions";
import { getSystemHealth, type HealthStatus } from "@/lib/system-health.functions";
import {
  SaPageHeader,
  SaKpi,
  SaCard,
  SaModuleGrid,
  SaFilterBar,
  SaTable,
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
  {
    title: "Alunos",
    description: "Cadastros, papéis e assinaturas.",
    to: "/super-admin/alunos",
    icon: <Users className="w-4 h-4" />,
  },
  {
    title: "Professores",
    description: "Aprovação e gestão de docentes.",
    to: "/super-admin/professores",
    icon: <GraduationCap className="w-4 h-4" />,
  },
  {
    title: "Cursos",
    description: "Curadoria e publicação do catálogo.",
    to: "/super-admin/cursos",
    icon: <BookOpen className="w-4 h-4" />,
  },
  {
    title: "Aulas",
    description: "Lives, gravações e on-demand.",
    to: "/super-admin/aulas",
    icon: <PlayCircle className="w-4 h-4" />,
  },
  {
    title: "Financeiro",
    description: "MRR, planos, pagamentos e Stripe.",
    to: "/super-admin/financeiro",
    icon: <DollarSign className="w-4 h-4" />,
  },
  {
    title: "Solicitações",
    description: "Candidaturas docentes pendentes.",
    to: "/super-admin/solicitacoes-professores",
    icon: <FileCheck className="w-4 h-4" />,
  },
  {
    title: "Exclusões",
    description: "Auditoria de remoção de usuários.",
    to: "/super-admin/exclusoes-usuarios",
    icon: <Trash2 className="w-4 h-4" />,
  },
  {
    title: "Relatórios",
    description: "Exportações e métricas globais.",
    to: "/super-admin/relatorios",
    icon: <BarChart3 className="w-4 h-4" />,
  },
  {
    title: "Configurações",
    description: "Parâmetros, segurança e IA.",
    to: "/super-admin/configuracoes",
    icon: <Settings className="w-4 h-4" />,
  },
];

function fmtPct(n: number) {
  const sign = n > 0 ? "+" : "";
  return `${sign}${n.toFixed(1)}%`;
}

function SuperAdminOverview() {
  const fetchOverview = useServerFn(getAdminOverview);
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["super-admin", "overview"],
    queryFn: () => fetchOverview({ data: { rangeDays: 30 } }),
  });
  const fetchHealth = useServerFn(getSystemHealth);
  const healthQ = useQuery({
    queryKey: ["super-admin", "system-health"],
    queryFn: () => fetchHealth(),
    refetchInterval: 60_000,
  });

  const [range, setRange] = useState("30d");
  const [activityFilter, setActivityFilter] = useState("all");
  const [search, setSearch] = useState("");

  const series = useMemo(
    () => (data?.series.revenueDaily ?? []).map((d) => ({ d: d.day, v: d.count })),
    [data],
  );
  const seriesUsers = useMemo(
    () => (data?.series.signupsDaily ?? []).map((d) => ({ d: d.day, n: d.count })),
    [data],
  );
  const seriesPlans = useMemo(
    () => (data?.plans ?? []).map((p) => ({ name: p.plan, v: p.count })),
    [data],
  );
  const recentActivity = useMemo(
    () =>
      (data?.recent ?? []).map((r) => ({
        id: r.id,
        who: r.display_name || "Novo cadastro",
        action: "Criou conta na plataforma",
        module: "Pessoas",
        when: new Date(r.created_at).toLocaleString("pt-BR", {
          day: "2-digit",
          month: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
        }),
        status: "info" as "ok" | "warn" | "info",
      })),
    [data],
  );

  const filteredActivity = useMemo(() => {
    return recentActivity.filter((a) => {
      if (activityFilter !== "all" && a.status !== activityFilter) return false;
      if (
        search &&
        !`${a.who} ${a.action} ${a.module}`.toLowerCase().includes(search.toLowerCase())
      )
        return false;
      return true;
    });
  }, [recentActivity, activityFilter, search]);

  return (
    <div className="p-5 sm:p-8 max-w-[1500px] mx-auto">
      <SaPageHeader
        eyebrow="Operação · em tempo real"
        title="Visão geral da plataforma"
        description="Indicadores consolidados de receita, base de usuários, performance operacional e saúde do sistema. Tudo atualizado em tempo real."
        actions={[
          {
            label: "Exportar",
            to: "/super-admin/relatorios",
            icon: <Download className="w-3.5 h-3.5" />,
          },
          {
            label: "Configurações",
            to: "/super-admin/configuracoes",
            primary: true,
            icon: <Sparkles className="w-3.5 h-3.5" />,
          },
        ]}
      />

      {/* Range filter */}
      <div className="mb-5">
        <SaFilterBar
          filters={[
            { id: "7d", label: "7 dias" },
            { id: "30d", label: "30 dias" },
            { id: "90d", label: "90 dias" },
            { id: "ytd", label: "YTD" },
          ]}
          active={range}
          onSelect={setRange}
          right={
            <div className="flex items-center gap-2">
              <div className="hidden sm:flex items-center gap-2 text-[11px] text-[var(--sa-text-soft)]">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 sa-pulse-dot" />
                Sincronizado
              </div>
            </div>
          }
        />
      </div>

      {isLoading && (
        <div className="sa-card p-10 text-center text-[var(--sa-text-soft)] text-sm">
          <Loader2 className="w-4 h-4 animate-spin inline mr-2" /> Carregando indicadores…
        </div>
      )}
      {isError && (
        <div
          className="sa-card p-5 flex items-start gap-3 border-l-4"
          style={{ borderLeftColor: "var(--sa-danger)" }}
        >
          <AlertTriangle className="w-5 h-5 text-[var(--sa-danger)] shrink-0" />
          <div className="text-sm text-[var(--sa-text-muted)]">
            {error instanceof Error ? error.message : "Erro ao carregar indicadores."}
          </div>
        </div>
      )}

      {data && (
        <>
          {/* === KPI grid === */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
            <SaKpi
              label="MRR estimado"
              value={fmtBRL(data.totals.mrrCents)}
              delta={{
                value: fmtPct(data.trends.subsGrowthPct),
                positive: data.trends.subsGrowthPct >= 0,
              }}
              hint="vs. período anterior"
              icon={<DollarSign className="w-3.5 h-3.5" />}
              spark={<Spark data={series.slice(-14)} stroke="#38BDF8" />}
              delay={0.05}
            />
            <SaKpi
              label="Usuários totais"
              value={fmtNum(data.totals.users)}
              delta={{
                value: fmtPct(data.trends.usersGrowthPct),
                positive: data.trends.usersGrowthPct >= 0,
              }}
              hint="base ativa"
              icon={<Users className="w-3.5 h-3.5" />}
              spark={
                <Spark data={seriesUsers.slice(-14).map((s) => ({ v: s.n }))} stroke="#a855f7" />
              }
              delay={0.1}
            />
            <SaKpi
              label="Assinaturas ativas"
              value={fmtNum(data.totals.activeSubscriptions)}
              delta={{
                value: fmtPct(data.trends.retentionPct - 100),
                positive: data.trends.retentionPct >= 95,
              }}
              hint="planos pagos"
              icon={<Activity className="w-3.5 h-3.5" />}
              spark={<Spark data={series.slice(-14)} stroke="#2E3EE8" />}
              delay={0.15}
            />
            <SaKpi
              label="Novos no período"
              value={fmtNum(data.totals.newUsersInRange)}
              delta={{
                value: fmtPct(data.trends.subsGrowthPct),
                positive: data.trends.subsGrowthPct >= 0,
              }}
              hint="últimos 30 dias"
              icon={<TrendingUp className="w-3.5 h-3.5" />}
              spark={
                <Spark data={seriesUsers.slice(-14).map((s) => ({ v: s.n }))} stroke="#f472b6" />
              }
              delay={0.2}
            />
          </div>

          {/* === Charts row === */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-5">
            <div className="lg:col-span-2">
              <SaCard
                title="Receita recorrente"
                description="MRR consolidado por dia (últimos 30 dias)"
                actions={<span className="sa-badge">Em alta</span>}
                glow
                delay={0.25}
              >
                <div className="h-[260px] -mx-2 -mb-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="sa-area-1" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#a855f7" stopOpacity={0.55} />
                          <stop offset="100%" stopColor="#2E3EE8" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        strokeDasharray="3 4"
                        stroke="rgba(148,163,220,0.08)"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="d"
                        tick={{ fill: "#6f769a", fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fill: "#6f769a", fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                        width={32}
                      />
                      <Tooltip
                        contentStyle={{
                          background: "#0c0f1f",
                          border: "1px solid rgba(148,163,220,0.18)",
                          borderRadius: 10,
                          fontSize: 12,
                        }}
                        labelStyle={{ color: "#aab0d0", fontSize: 11 }}
                      />
                      <Area
                        type="monotone"
                        dataKey="v"
                        stroke="#a855f7"
                        strokeWidth={2}
                        fill="url(#sa-area-1)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </SaCard>
            </div>

            <SaCard title="Distribuição por plano" description="Assinantes por tier" delay={0.3}>
              <div className="h-[260px] -mx-2 -mb-2">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={seriesPlans}
                    layout="vertical"
                    margin={{ top: 5, right: 12, left: 0, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="sa-bar-1" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#2563eb" />
                        <stop offset="100%" stopColor="#a855f7" />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 4"
                      stroke="rgba(148,163,220,0.08)"
                      horizontal={false}
                    />
                    <XAxis
                      type="number"
                      tick={{ fill: "#6f769a", fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      dataKey="name"
                      type="category"
                      tick={{ fill: "#aab0d0", fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      width={62}
                    />
                    <Tooltip
                      contentStyle={{
                        background: "#0c0f1f",
                        border: "1px solid rgba(148,163,220,0.18)",
                        borderRadius: 10,
                        fontSize: 12,
                      }}
                      cursor={{ fill: "rgba(99,102,241,0.06)" }}
                    />
                    <Bar dataKey="v" fill="url(#sa-bar-1)" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </SaCard>
          </div>

          {/* === Activity table + status === */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-5">
            <div className="lg:col-span-2">
              <SaCard
                title="Atividade recente"
                description="Operações administrativas e eventos do sistema"
                padded={false}
                delay={0.35}
                actions={
                  <Link
                    to="/super-admin/relatorios"
                    className="text-[11.5px] font-semibold text-[var(--sa-primary-hover)] flex items-center gap-1 hover:underline"
                  >
                    Ver tudo <ArrowUpRight className="w-3 h-3" />
                  </Link>
                }
              >
                <div className="px-5 pt-4 pb-3 flex items-center gap-3 flex-wrap">
                  <SaFilterBar
                    filters={[
                      { id: "all", label: "Todos", count: recentActivity.length },
                      { id: "info", label: "Novos cadastros" },
                    ]}
                    active={activityFilter}
                    onSelect={setActivityFilter}
                  />
                  <div className="flex items-center gap-2 ml-auto">
                    <div className="relative">
                      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--sa-text-soft)]" />
                      <input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Filtrar"
                        className="sa-input pl-8 py-1.5 text-[12px] w-44"
                      />
                    </div>
                    <button className="sa-btn sa-btn-secondary">
                      <Filter className="w-3.5 h-3.5" /> Filtros
                    </button>
                  </div>
                </div>

                <SaTable
                  columns={[
                    {
                      key: "who",
                      label: "Operador",
                      render: (r) => (
                        <div className="flex items-center gap-2.5">
                          <div
                            className="w-7 h-7 rounded-full grid place-items-center text-[10px] font-bold text-white"
                            style={{ background: "var(--sa-gradient)" }}
                          >
                            {r.who[0]}
                          </div>
                          <span className="font-medium">{r.who}</span>
                        </div>
                      ),
                    },
                    {
                      key: "action",
                      label: "Ação",
                      render: (r) => <span className="text-[var(--sa-text)]">{r.action}</span>,
                    },
                    {
                      key: "module",
                      label: "Módulo",
                      render: (r) => (
                        <span className="sa-mono text-[12px] text-[var(--sa-text-muted)]">
                          {r.module}
                        </span>
                      ),
                    },
                    {
                      key: "status",
                      label: "Tipo",
                      render: (r) => {
                        const cls =
                          r.status === "ok"
                            ? "sa-badge-success"
                            : r.status === "warn"
                              ? "sa-badge-warn"
                              : "";
                        const txt =
                          r.status === "ok"
                            ? "Sucesso"
                            : r.status === "warn"
                              ? "Atenção"
                              : "Novo cadastro";
                        return <span className={`sa-badge ${cls}`}>{txt}</span>;
                      },
                    },
                    {
                      key: "when",
                      label: "Quando",
                      align: "right",
                      render: (r) => (
                        <span className="text-[var(--sa-text-soft)] text-[12px]">{r.when}</span>
                      ),
                    },
                  ]}
                  rows={filteredActivity}
                  empty="Nenhum evento corresponde ao filtro."
                />
              </SaCard>
            </div>

            <div className="space-y-4">
              <SaCard
                title="Saúde do sistema"
                description="Monitoramento de serviços críticos — atualizado a cada minuto"
                padded={false}
                delay={0.4}
              >
                {healthQ.isLoading ? (
                  <div className="px-5 py-4 text-[12px] text-[var(--sa-text-soft)] flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Verificando serviços…
                  </div>
                ) : healthQ.isError || !healthQ.data ? (
                  <div className="px-5 py-4 text-[12px] text-[var(--sa-text-soft)]">
                    Não foi possível verificar a saúde do sistema agora.
                  </div>
                ) : (
                  <ul className="divide-y divide-[rgba(148,163,220,0.08)]">
                    {healthQ.data.checks.map((c) => (
                      <li key={c.service} className="flex items-start gap-2.5 px-5 py-3">
                        <span
                          className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                            c.status === "ok"
                              ? "bg-emerald-400"
                              : c.status === "warn"
                                ? "bg-amber-400"
                                : "bg-rose-500"
                          }`}
                          aria-label={c.status}
                        />
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-[var(--sa-text)]">{c.service}</p>
                          <p className="text-[12px] text-[var(--sa-text-soft)]">{c.detail}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </SaCard>

              <SaCard title="Crescimento de novos usuários" description="Sinal diário" delay={0.45}>
                <div className="h-[140px] -mx-2 -mb-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={seriesUsers} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid
                        strokeDasharray="3 4"
                        stroke="rgba(148,163,220,0.08)"
                        vertical={false}
                      />
                      <XAxis dataKey="d" hide />
                      <YAxis hide />
                      <Tooltip
                        contentStyle={{
                          background: "#0c0f1f",
                          border: "1px solid rgba(148,163,220,0.18)",
                          borderRadius: 10,
                          fontSize: 12,
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="n"
                        stroke="#38BDF8"
                        strokeWidth={2}
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </SaCard>
            </div>
          </div>

          {/* === Modules === */}
          <SaCard
            title="Módulos administrativos"
            description="Atalhos para todas as áreas operacionais"
            delay={0.5}
          >
            <SaModuleGrid items={MODULES} />
          </SaCard>
        </>
      )}
    </div>
  );
}

function Spark({ data, stroke }: { data: { v: number }[]; stroke: string }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data}>
        <Line type="monotone" dataKey="v" stroke={stroke} strokeWidth={1.5} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
