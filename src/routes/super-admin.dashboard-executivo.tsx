import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect } from "react";
import {
  Users, UserCheck, UserX, CreditCard, GraduationCap, BookOpen, PlayCircle,
  FileText, PenTool, DollarSign, Calendar, CalendarDays, CalendarRange,
  TrendingUp, Activity, Target, Repeat, Loader2, AlertTriangle, Radio,
} from "lucide-react";
import {
  AreaChart, Area, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid,
  BarChart, Bar, LineChart, Line, Legend,
} from "recharts";
import { getExecutiveDashboard } from "@/lib/executive-dashboard.functions";
import { PageHeader, Card, Kpi, StatusBadge } from "@/components/core";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/super-admin/dashboard-executivo")({
  component: ExecutiveDashboardPage,
  head: () => ({ meta: [{ title: "Dashboard Executivo · PROVAZ" }] }),
});

const fmtBRL = (cents: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(cents / 100);
const fmtNum = (n: number) => new Intl.NumberFormat("pt-BR").format(n);

const tooltipStyle = {
  background: "var(--surface-elevated)",
  border: "1px solid var(--border)",
  color: "var(--foreground)",
  borderRadius: 10,
  fontSize: 12,
} as const;
const tickStyle = { fill: "var(--muted-foreground)", fontSize: 10 } as const;
const gridStroke = "color-mix(in oklab, var(--foreground) 10%, transparent)";

function ExecutiveDashboardPage() {
  const fetchDash = useServerFn(getExecutiveDashboard);
  const qc = useQueryClient();
  const { data, isLoading, isError, error, dataUpdatedAt } = useQuery({
    queryKey: ["super-admin", "executive-dashboard"],
    queryFn: () => fetchDash(),
    refetchInterval: 30_000,         // polling 30s
    refetchOnWindowFocus: true,
    staleTime: 10_000,
  });

  // Realtime: invalida quando dados-chave mudam
  useEffect(() => {
    const ch = supabase
      .channel("sa-exec-dashboard")
      .on("postgres_changes", { event: "*", schema: "public", table: "subscriptions" },
        () => qc.invalidateQueries({ queryKey: ["super-admin", "executive-dashboard"] }))
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "profiles" },
        () => qc.invalidateQueries({ queryKey: ["super-admin", "executive-dashboard"] }))
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "xp_events" },
        () => qc.invalidateQueries({ queryKey: ["super-admin", "executive-dashboard"] }))
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [qc]);

  const lastUpdate = dataUpdatedAt
    ? new Date(dataUpdatedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })
    : "—";

  return (
    <div className="p-5 sm:p-8 max-w-[1500px] mx-auto">
      <PageHeader
        eyebrow="Visão executiva · tempo real"
        title="Dashboard Executivo"
        description="Indicadores consolidados de receita, base de usuários, catálogo e engajamento. Atualizado automaticamente."
      />

      <div className="mb-5 flex items-center gap-2 text-body-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <Radio className="w-3.5 h-3.5 text-emerald-500" />
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 sa-pulse-dot" />
          Tempo real ativo
        </span>
        <span className="opacity-40">•</span>
        <span>Última sincronização: <strong className="text-foreground tabular-nums">{lastUpdate}</strong></span>
      </div>

      {isLoading && (
        <div className="rounded-xl border border-border bg-surface-elevated p-10 text-center text-body-sm text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin inline mr-2" /> Carregando indicadores executivos…
        </div>
      )}
      {isError && (
        <div className="rounded-xl border border-border border-l-4 border-l-destructive bg-surface-elevated p-5 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-destructive shrink-0" />
          <div className="text-body-sm text-muted-foreground">
            {error instanceof Error ? error.message : "Erro ao carregar dashboard."}
          </div>
        </div>
      )}

      {data && (
        <>
          {/* === USUÁRIOS === */}
          <SectionTitle>Base de usuários</SectionTitle>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
            <SaKpi label="Total de alunos" value={fmtNum(data.users.total)} hint="cadastrados na plataforma" icon={<Users className="w-3.5 h-3.5" />} />
            <SaKpi label="Alunos ativos" value={fmtNum(data.users.active)} hint="ativos nos últimos 30 dias" icon={<UserCheck className="w-3.5 h-3.5" />} delta={{ value: pct(data.users.active, data.users.total), positive: true }} />
            <SaKpi label="Alunos inativos" value={fmtNum(data.users.inactive)} hint="sem atividade recente" icon={<UserX className="w-3.5 h-3.5" />} delta={{ value: pct(data.users.inactive, data.users.total), positive: false }} />
            <SaKpi label="Total de assinantes" value={fmtNum(data.subscriptions.total)} hint="planos ativos" icon={<CreditCard className="w-3.5 h-3.5" />} />
          </div>

          {/* === RECEITA === */}
          <SectionTitle>Receita</SectionTitle>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
            <SaKpi label="Hoje" value={fmtBRL(data.revenue.dayCents)} hint="receita do dia" icon={<DollarSign className="w-3.5 h-3.5" />} />
            <SaKpi label="Esta semana" value={fmtBRL(data.revenue.weekCents)} hint="últimos 7 dias" icon={<Calendar className="w-3.5 h-3.5" />} />
            <SaKpi label="Este mês" value={fmtBRL(data.revenue.monthCents)} hint="desde o dia 1" icon={<CalendarDays className="w-3.5 h-3.5" />} />
            <SaKpi label="Últimos 12 meses" value={fmtBRL(data.revenue.yearCents)} hint="receita anual" icon={<CalendarRange className="w-3.5 h-3.5" />} />
          </div>

          {/* === CATÁLOGO === */}
          <SectionTitle>Catálogo & operação</SectionTitle>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-6">
            <SaKpi label="Professores" value={fmtNum(data.users.teachers)} icon={<GraduationCap className="w-3.5 h-3.5" />} />
            <SaKpi label="Cursos" value={fmtNum(data.catalog.courses)} icon={<BookOpen className="w-3.5 h-3.5" />} />
            <SaKpi label="Aulas" value={fmtNum(data.catalog.lessons)} icon={<PlayCircle className="w-3.5 h-3.5" />} />
            <SaKpi label="Simulados" value={fmtNum(data.catalog.simulados)} icon={<FileText className="w-3.5 h-3.5" />} />
            <SaKpi label="Redações" value={fmtNum(data.catalog.redacoes)} hint="módulo em breve" icon={<PenTool className="w-3.5 h-3.5" />} />
          </div>

          {/* === GRÁFICOS principais === */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-5">
            <div className="lg:col-span-2">
              <Card
                title="Crescimento de receita"
                description="Receita diária consolidada (R$) — últimos 30 dias"
                actions={<StatusBadge tone="primary">MRR {fmtBRL(data.revenue.mrrCents)}</StatusBadge>}
              >
                <div className="h-[280px] -mx-2 -mb-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.series.revenue} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="rev-g" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.55} />
                          <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 4" stroke={gridStroke} vertical={false} />
                      <XAxis dataKey="d" tick={tickStyle} axisLine={false} tickLine={false} />
                      <YAxis tick={tickStyle} axisLine={false} tickLine={false} width={42} />
                      <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => [`R$ ${fmtNum(Math.round(v))}`, "Receita"]} />
                      <Area type="monotone" dataKey="v" stroke="var(--primary)" strokeWidth={2} fill="url(#rev-g)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </div>

            <Card
              title="Crescimento de usuários"
              description="Novos cadastros por dia"
              actions={<StatusBadge tone="muted" icon={<TrendingUp className="w-3 h-3" />}> {fmtNum(data.users.newThisMonth)} no mês</StatusBadge>}
            >
              <div className="h-[280px] -mx-2 -mb-2">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.series.users} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="u-g" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--primary)" />
                        <stop offset="100%" stopColor="var(--primary)" />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 4" stroke={gridStroke} vertical={false} />
                    <XAxis dataKey="d" tick={tickStyle} axisLine={false} tickLine={false} />
                    <YAxis tick={tickStyle} axisLine={false} tickLine={false} width={28} />
                    <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "color-mix(in oklab, var(--primary) 8%, transparent)" }} />
                    <Bar dataKey="n" fill="url(#u-g)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-5">
            <Card
              title="Conversão de vendas"
              description="Cadastros vs. assinaturas (taxa diária)"
              actions={<StatusBadge tone="muted" icon={<Target className="w-3 h-3" />}> Funnel</StatusBadge>}
            >
              <div className="h-[260px] -mx-2 -mb-2">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.series.conversion} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 4" stroke={gridStroke} vertical={false} />
                    <XAxis dataKey="d" tick={tickStyle} axisLine={false} tickLine={false} />
                    <YAxis tick={tickStyle} axisLine={false} tickLine={false} width={28} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: 11, color: "var(--muted-foreground)" }} />
                    <Line type="monotone" dataKey="signups" name="Cadastros" stroke="var(--primary)" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="subs" name="Assinaturas" stroke="var(--primary)" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="rate" name="Taxa %" stroke="var(--muted-foreground)" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card
              title="Engajamento (DAU)"
              description="Usuários ativos por dia (eventos de XP)"
              actions={<StatusBadge tone="muted" icon={<Activity className="w-3 h-3" />}> Live</StatusBadge>}
            >
              <div className="h-[260px] -mx-2 -mb-2">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.series.engagement} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="e-g" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.6} />
                        <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 4" stroke={gridStroke} vertical={false} />
                    <XAxis dataKey="d" tick={tickStyle} axisLine={false} tickLine={false} />
                    <YAxis tick={tickStyle} axisLine={false} tickLine={false} width={28} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Area type="monotone" dataKey="dau" stroke="var(--primary)" strokeWidth={2} fill="url(#e-g)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card
              title="Retenção por cohort"
              description="% de assinantes retidos por semana"
              actions={<StatusBadge tone="muted" icon={<Repeat className="w-3 h-3" />}> 8 semanas</StatusBadge>}
            >
              <div className="h-[260px] -mx-2 -mb-2">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.series.retention} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="r-g" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--primary)" />
                        <stop offset="100%" stopColor="var(--primary)" />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 4" stroke={gridStroke} vertical={false} />
                    <XAxis dataKey="week" tick={tickStyle} axisLine={false} tickLine={false} />
                    <YAxis tick={tickStyle} axisLine={false} tickLine={false} width={32} domain={[0, 100]} />
                    <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => [`${v}%`, "Retenção"]} />
                    <Bar dataKey="pct" fill="url(#r-g)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="text-eyebrow text-muted-foreground mb-2.5 mt-1">
      {children}
    </h2>
  );
}

function pct(n: number, total: number) {
  if (!total) return "0%";
  return `${Math.round((n / total) * 100)}%`;
}
