import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import {
  GraduationCap, Users, Radio, Sparkles, ArrowRight, BookOpen, MessageSquare,
  Clock, Eye, Zap, Calendar, Circle, TrendingUp, PlayCircle,
} from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { useRoles } from "@/hooks/useRoles";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";
import { TeacherCard } from "@/components/teacher/TeacherCard";
import { TeacherKpi } from "@/components/teacher/TeacherKpi";
import { getTeacherDashboard, type TeacherDashboardSnapshot } from "@/lib/teacher-dashboard.functions";

const ONBOARDING_SEEN_KEY = "norta:teacher-onboarding-seen:v1";

export const Route = createFileRoute("/dashboard-professor/")({
  component: TeacherDashboard,
  head: () => ({
    meta: [
      { title: "Painel do Professor · PROVAZ" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

function TeacherDashboard() {
  return (
    <RoleGuard allow={["super_admin", "admin", "teacher"]}>
      <TeacherLayout>
        <TeacherContent />
      </TeacherLayout>
    </RoleGuard>
  );
}

function fmtInt(n: number): string {
  return n.toLocaleString("pt-BR");
}
function fmtHours(n: number): string {
  if (n < 1) return "0h";
  return `${n.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}h`;
}

function TeacherContent() {
  const { user, primary } = useRoles();
  const navigate = useNavigate();

  useEffect(() => {
    if (primary !== "teacher") return;
    try {
      if (!localStorage.getItem(ONBOARDING_SEEN_KEY)) {
        localStorage.setItem(ONBOARDING_SEEN_KEY, "1");
        navigate({ to: "/dashboard-professor/boas-vindas" });
      }
    } catch {
      /* ignore */
    }
  }, [primary, navigate]);

  const fetchDash = useServerFn(getTeacherDashboard);
  const { data, isLoading } = useQuery<TeacherDashboardSnapshot>({
    queryKey: ["teacher-dashboard"],
    queryFn: () => fetchDash(),
    staleTime: 60_000,
    refetchInterval: 60_000,
  });

  const kpis = data?.kpis;
  const timeseries = data?.timeseries ?? [];

  // Deltas simples: primeira metade vs segunda metade da série
  const growthDelta = useMemo(() => {
    if (timeseries.length < 4) return undefined;
    const mid = Math.floor(timeseries.length / 2);
    const a = timeseries.slice(0, mid).reduce((s, p) => s + p.newStudents, 0);
    const b = timeseries.slice(mid).reduce((s, p) => s + p.newStudents, 0);
    if (a === 0 && b === 0) return undefined;
    if (a === 0) return 100;
    return Math.round(((b - a) / a) * 100);
  }, [timeseries]);

  const engagementDelta = useMemo(() => {
    if (timeseries.length < 4) return undefined;
    const mid = Math.floor(timeseries.length / 2);
    const a = timeseries.slice(0, mid).reduce((s, p) => s + p.engagement, 0);
    const b = timeseries.slice(mid).reduce((s, p) => s + p.engagement, 0);
    if (a === 0 && b === 0) return undefined;
    if (a === 0) return 100;
    return Math.round(((b - a) / a) * 100);
  }, [timeseries]);

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 sm:flex sm:flex-wrap sm:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <div className="w-12 h-12 shrink-0 rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-500 grid place-items-center shadow-lg shadow-emerald-500/20">
            <GraduationCap className="w-6 h-6 text-white" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] tracking-[0.25em] text-white/40 font-bold">
              PAINEL DO PROFESSOR
            </div>
            <h1 className="text-xl sm:text-2xl font-display font-bold truncate">
              Bem-vindo{user?.email ? `, ${user.email.split("@")[0]}` : ""}
            </h1>
            <div className="text-xs text-emerald-300/90 mt-0.5 flex items-center gap-1.5">
              <Circle className="w-1.5 h-1.5 fill-emerald-300 text-emerald-300" />
              {primary === "teacher" ? "Professor" : primary} · atualiza a cada 60s
            </div>
          </div>
        </div>
        <div className="hidden sm:flex items-center gap-2">
          <Link
            to="/dashboard-professor/lives"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold bg-white/5 border border-white/10 hover:bg-white/10 transition"
          >
            <Radio className="w-4 h-4" /> Nova live
          </Link>
          <Link
            to="/dashboard-professor/turmas"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold bg-gradient-to-r from-emerald-400 to-cyan-500 text-black hover:brightness-110 transition"
          >
            <Users className="w-4 h-4" /> Ver turmas
          </Link>
        </div>
      </header>

      {/* KPIs */}
      <section className="grid gap-3 sm:gap-4 grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
        <TeacherKpi
          icon={Users}
          label="Alunos totais"
          value={isLoading ? "…" : fmtInt(kpis?.totalStudents ?? 0)}
          hint={`${fmtInt(kpis?.activeStudents ?? 0)} ativos nos últimos 7d`}
          delta={growthDelta}
          accent="emerald"
        />
        <TeacherKpi
          icon={BookOpen}
          label="Turmas"
          value={isLoading ? "…" : fmtInt(kpis?.totalClasses ?? 0)}
          hint="Ativas no seu perfil"
          accent="cyan"
        />
        <TeacherKpi
          icon={Radio}
          label="Aulas ao vivo"
          value={isLoading ? "…" : fmtInt(kpis?.totalLessons ?? 0)}
          hint={`${fmtInt(kpis?.upcomingLessons ?? 0)} agendadas · ${fmtInt(kpis?.liveNow ?? 0)} ao vivo agora`}
          accent="violet"
        />
        <TeacherKpi
          icon={Clock}
          label="Horas de replay"
          value={isLoading ? "…" : fmtHours(kpis?.hoursWatched ?? 0)}
          hint="Estimativa dos replays disponíveis"
          accent="amber"
        />
        <TeacherKpi
          icon={MessageSquare}
          label="Comentários (24h)"
          value={isLoading ? "…" : fmtInt(kpis?.pendingComments ?? 0)}
          hint={kpis?.pendingComments ? "Aguardando sua resposta" : "Nada pendente"}
          accent="rose"
        />
      </section>

      {/* Onboarding banner discreto */}
      <Link
        to="/dashboard-professor/boas-vindas"
        className="group flex items-center justify-between gap-4 p-4 rounded-xl border border-emerald-400/20 bg-gradient-to-r from-emerald-500/5 via-cyan-500/5 to-fuchsia-500/5 hover:border-emerald-400/50 transition"
      >
        <div className="flex items-center gap-3 min-w-0">
          <Sparkles className="w-5 h-5 text-emerald-300 shrink-0" />
          <div className="min-w-0">
            <div className="font-semibold text-sm">Guia de boas-vindas</div>
            <div className="text-xs text-white/60 truncate">
              Checklist rápido para deixar sua área do professor pronta em minutos.
            </div>
          </div>
        </div>
        <ArrowRight className="w-4 h-4 text-white/60 group-hover:translate-x-0.5 transition shrink-0" />
      </Link>

      {/* Charts */}
      <section className="grid gap-4 lg:grid-cols-3">
        <TeacherCard className="p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-white/40 font-semibold">
                Crescimento de alunos · 30 dias
              </div>
              <div className="text-base font-display font-semibold">Novos alunos por dia</div>
            </div>
            <TrendingUp className="w-4 h-4 text-emerald-300/70" />
          </div>
          <div className="h-56">
            <ResponsiveContainer>
              <AreaChart data={timeseries} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="grad-students" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#34d399" stopOpacity={0.7} />
                    <stop offset="100%" stopColor="#34d399" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: "rgba(255,255,255,0.4)" }} axisLine={false} tickLine={false} tickFormatter={(v: string) => v.slice(5)} />
                <YAxis tick={{ fontSize: 10, fill: "rgba(255,255,255,0.4)" }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ background: "rgba(6,18,15,0.95)", border: "1px solid rgba(52,211,153,0.3)", borderRadius: 8, fontSize: 12 }}
                  labelStyle={{ color: "rgba(255,255,255,0.6)" }}
                />
                <Area type="monotone" dataKey="newStudents" stroke="#34d399" strokeWidth={2} fill="url(#grad-students)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </TeacherCard>

        <TeacherCard className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-white/40 font-semibold">Engajamento</div>
              <div className="text-base font-display font-semibold">Interações por dia</div>
            </div>
            <Zap className="w-4 h-4 text-violet-300/70" />
          </div>
          <div className="h-56">
            <ResponsiveContainer>
              <LineChart data={timeseries} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: "rgba(255,255,255,0.4)" }} axisLine={false} tickLine={false} tickFormatter={(v: string) => v.slice(5)} />
                <YAxis tick={{ fontSize: 10, fill: "rgba(255,255,255,0.4)" }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ background: "rgba(6,18,15,0.95)", border: "1px solid rgba(167,139,250,0.3)", borderRadius: 8, fontSize: 12 }}
                  labelStyle={{ color: "rgba(255,255,255,0.6)" }}
                />
                <Line type="monotone" dataKey="engagement" stroke="#a78bfa" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          {engagementDelta !== undefined && (
            <div className={`text-xs mt-2 ${engagementDelta >= 0 ? "text-emerald-300" : "text-rose-300"}`}>
              {engagementDelta >= 0 ? "▲" : "▼"} {Math.abs(engagementDelta)}% vs período anterior
            </div>
          )}
        </TeacherCard>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <TeacherCard className="p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-white/40 font-semibold">Tempo de estudo · 30 dias</div>
              <div className="text-base font-display font-semibold">Minutos estudados pelos seus alunos</div>
            </div>
            <Eye className="w-4 h-4 text-cyan-300/70" />
          </div>
          <div className="h-52">
            <ResponsiveContainer>
              <BarChart data={timeseries} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: "rgba(255,255,255,0.4)" }} axisLine={false} tickLine={false} tickFormatter={(v: string) => v.slice(5)} />
                <YAxis tick={{ fontSize: 10, fill: "rgba(255,255,255,0.4)" }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ background: "rgba(6,18,15,0.95)", border: "1px solid rgba(34,211,238,0.3)", borderRadius: 8, fontSize: 12 }}
                  labelStyle={{ color: "rgba(255,255,255,0.6)" }}
                />
                <Bar dataKey="minutesStudied" fill="#22d3ee" radius={[4, 4, 0, 0]} maxBarSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </TeacherCard>

        <TeacherCard className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="text-[11px] uppercase tracking-wider text-white/40 font-semibold">Suas turmas</div>
            <Users className="w-4 h-4 text-emerald-300/70" />
          </div>
          <div className="space-y-2">
            {(data?.topClasses ?? []).length === 0 && !isLoading && (
              <div className="text-xs text-white/50 py-6 text-center">
                Nenhuma turma criada ainda.{" "}
                <Link to="/dashboard-professor/turmas" className="text-emerald-300 hover:underline">
                  Criar primeira turma
                </Link>
              </div>
            )}
            {(data?.topClasses ?? []).map((c) => (
              <div key={c.id} className="flex items-center justify-between p-2.5 rounded-lg bg-white/[0.02] border border-white/5">
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{c.name}</div>
                  <div className="text-[11px] text-white/50">{fmtInt(c.members)} aluno{c.members === 1 ? "" : "s"}</div>
                </div>
                <div className="w-16 h-1.5 rounded-full bg-white/5 overflow-hidden ml-3 shrink-0">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-400 to-cyan-400"
                    style={{ width: `${Math.min(100, (c.members / Math.max(1, (data?.topClasses?.[0]?.members ?? 1))) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </TeacherCard>
      </section>

      {/* Upcoming + Activity */}
      <section className="grid gap-4 lg:grid-cols-2">
        <TeacherCard className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-white/40 font-semibold">Próximas aulas</div>
              <div className="text-base font-display font-semibold">Agenda das próximas lives</div>
            </div>
            <Link to="/dashboard-professor/lives" className="text-xs text-emerald-300 hover:underline flex items-center gap-1">
              Ver todas <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="space-y-2">
            {(data?.upcoming ?? []).length === 0 && !isLoading && (
              <div className="text-xs text-white/50 py-6 text-center flex flex-col items-center gap-2">
                <Calendar className="w-6 h-6 text-white/20" />
                Nenhuma live agendada.
                <Link to="/dashboard-professor/lives" className="text-emerald-300 hover:underline">
                  Agendar agora
                </Link>
              </div>
            )}
            {(data?.upcoming ?? []).map((l) => {
              const d = new Date(l.scheduled_at);
              const dateLabel = d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
              const timeLabel = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
              return (
                <div key={l.id} className="flex items-center gap-3 p-3 rounded-lg bg-white/[0.02] border border-white/5">
                  <div className="w-11 h-11 shrink-0 rounded-lg bg-gradient-to-br from-violet-500/30 to-fuchsia-500/10 grid place-items-center">
                    <PlayCircle className="w-5 h-5 text-violet-200" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium truncate">{l.title}</div>
                    <div className="text-[11px] text-white/50 truncate">
                      {dateLabel} · {timeLabel}
                      {l.class_name ? ` · ${l.class_name}` : ""}
                    </div>
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2 py-1 rounded-full shrink-0 ${
                      l.status === "live"
                        ? "bg-rose-500/20 text-rose-300 border border-rose-400/30 animate-pulse"
                        : "bg-white/5 text-white/70 border border-white/10"
                    }`}
                  >
                    {l.status === "live" ? "AO VIVO" : "AGENDADA"}
                  </span>
                </div>
              );
            })}
          </div>
        </TeacherCard>

        <TeacherCard className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-white/40 font-semibold">Atividade recente</div>
              <div className="text-base font-display font-semibold">Últimos movimentos</div>
            </div>
            <Sparkles className="w-4 h-4 text-emerald-300/70" />
          </div>
          <ol className="relative border-l border-white/10 ml-2 space-y-4">
            {(data?.activity ?? []).length === 0 && !isLoading && (
              <li className="text-xs text-white/50 pl-4">Ainda sem atividade — comece agendando uma live.</li>
            )}
            {(data?.activity ?? []).map((a) => {
              const dot =
                a.kind === "class_join" ? "bg-emerald-400" :
                a.kind === "lesson_ended" ? "bg-cyan-400" :
                a.kind === "lesson_scheduled" ? "bg-violet-400" : "bg-amber-400";
              return (
                <li key={a.id} className="pl-4 relative">
                  <span className={`absolute -left-[5px] top-1.5 w-2.5 h-2.5 rounded-full ${dot} shadow-[0_0_0_3px_rgba(255,255,255,0.03)]`} />
                  <div className="text-sm">{a.title}</div>
                  <div className="text-[11px] text-white/50 truncate">{a.subtitle}</div>
                  <div className="text-[10px] text-white/30 mt-0.5">
                    {new Date(a.at).toLocaleString("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                  </div>
                </li>
              );
            })}
          </ol>
        </TeacherCard>
      </section>

      {/* Quick actions — carrega os módulos futuros sem quebrar navegação atual */}
      <section>
        <div className="text-[11px] uppercase tracking-wider text-white/40 font-semibold mb-3">Acesso rápido</div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <QuickAction to="/dashboard-professor/turmas" icon={Users} title="Minhas turmas" desc="Códigos e alunos" accent="emerald" />
          <QuickAction to="/dashboard-professor/lives" icon={Radio} title="Lives & Replays" desc="Agenda, gravação e IA" accent="violet" />
          <QuickAction to="/dashboard-professor/boas-vindas" icon={Sparkles} title="Onboarding" desc="Checklist inicial" accent="cyan" />
          <QuickAction disabled icon={BookOpen} title="Cursos" desc="Em breve" accent="amber" />
        </div>
      </section>
    </div>
  );
}

function QuickAction({
  to, icon: Icon, title, desc, accent, disabled,
}: {
  to?: string;
  icon: typeof BookOpen;
  title: string;
  desc: string;
  accent: "emerald" | "violet" | "cyan" | "amber";
  disabled?: boolean;
}) {
  const accentText = {
    emerald: "text-emerald-300",
    violet: "text-violet-300",
    cyan: "text-cyan-300",
    amber: "text-amber-300",
  }[accent];

  const inner = (
    <>
      <Icon className={`w-5 h-5 ${accentText} mb-3`} />
      <div className="font-semibold text-sm">{title}</div>
      <div className="text-xs text-white/50 mt-1">{desc}</div>
    </>
  );

  if (disabled || !to) {
    return (
      <div className="p-5 rounded-xl bg-white/[0.02] border border-white/5 opacity-60 cursor-not-allowed">
        {inner}
      </div>
    );
  }
  return (
    <Link
      to={to as never}
      className="group p-5 rounded-xl bg-white/[0.03] border border-white/5 hover:border-white/15 hover:bg-white/[0.05] transition block"
    >
      {inner}
    </Link>
  );
}
