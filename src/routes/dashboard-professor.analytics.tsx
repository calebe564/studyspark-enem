import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
  BarChart, Bar, Legend,
} from "recharts";
import {
  Users, BookOpen, GraduationCap, FileText, PenSquare, Activity, TrendingUp,
  CheckCircle2, Sparkles,
} from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";
import { TeacherCard } from "@/components/teacher/TeacherCard";
import { TeacherKpi } from "@/components/teacher/TeacherKpi";
import { getTeacherAnalytics } from "@/lib/teacher-analytics.functions";

export const Route = createFileRoute("/dashboard-professor/analytics")({
  component: Page,
  head: () => ({
    meta: [
      { title: "Analytics · PROVAZ" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

function Page() {
  const fn = useServerFn(getTeacherAnalytics);
  const { data, isLoading } = useQuery({
    queryKey: ["teacher-analytics"],
    queryFn: () => fn(),
    refetchInterval: 60_000,
  });

  return (
    <RoleGuard allow={["super_admin", "admin", "teacher"]}>
      <TeacherLayout>
        <div className="space-y-6 max-w-7xl">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-300/80">
                CRESCIMENTO · ANALYTICS
              </div>
              <h1 className="text-2xl md:text-3xl font-display font-bold mt-1">
                Painel de desempenho
              </h1>
              <p className="text-sm text-white/60 mt-1 max-w-2xl">
                Engajamento, conclusão e desempenho dos seus alunos por curso e aula.
              </p>
            </div>
          </div>

          {isLoading || !data ? (
            <TeacherCard glow="none" className="p-10 text-center text-white/60">
              Carregando métricas…
            </TeacherCard>
          ) : (
            <>
              {/* KPIs */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <TeacherKpi icon={Users} label="Alunos" value={data.kpis.totalStudents} hint={`${data.kpis.activeStudents7d} ativos 7d`} accent="emerald" />
                <TeacherKpi icon={Activity} label="Engajamento" value={data.kpis.engagementIndex} hint="eventos/aluno · 30d" accent="cyan" />
                <TeacherKpi icon={BookOpen} label="Cursos" value={data.kpis.totalCourses} hint={`${data.kpis.publishedCourses} publicados`} accent="violet" />
                <TeacherKpi icon={GraduationCap} label="Aulas" value={data.kpis.totalLessons} hint={`${data.kpis.completionRate}% publicadas`} accent="amber" />
                <TeacherKpi icon={CheckCircle2} label="Conclusão" value={`${data.kpis.completionRate}%`} hint="Aulas publicadas / total" accent="emerald" />
                <TeacherKpi icon={FileText} label="Simulados" value={data.kpis.totalExams} accent="cyan" />
                <TeacherKpi icon={PenSquare} label="Redações" value={data.kpis.essaySubmissions} hint={`${data.kpis.essayCorrected} corrigidas`} accent="violet" />
                <TeacherKpi icon={Sparkles} label="Nota média" value={data.kpis.avgEssayScore || "—"} hint="ENEM (0–1000)" accent="amber" />
              </div>

              {/* Timeseries */}
              <div className="grid lg:grid-cols-3 gap-4">
                <TeacherCard glow="emerald" className="p-5 lg:col-span-2">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <div className="text-xs uppercase tracking-wider text-white/40 font-semibold">Engajamento & redações</div>
                      <div className="text-lg font-display font-semibold">Últimos 30 dias</div>
                    </div>
                    <TrendingUp className="w-5 h-5 text-emerald-300" />
                  </div>
                  <ResponsiveContainer width="100%" height={260}>
                    <AreaChart data={data.timeseries}>
                      <defs>
                        <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#34d399" stopOpacity={0.5} />
                          <stop offset="95%" stopColor="#34d399" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="g2" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.5} />
                          <stop offset="95%" stopColor="#22d3ee" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                      <XAxis dataKey="date" stroke="rgba(255,255,255,0.4)" fontSize={11} tickFormatter={(v) => v.slice(5)} />
                      <YAxis stroke="rgba(255,255,255,0.4)" fontSize={11} />
                      <Tooltip contentStyle={{ background: "#0b0b0f", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8 }} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Area type="monotone" dataKey="engagement" name="Engajamento" stroke="#34d399" fill="url(#g1)" strokeWidth={2} />
                      <Area type="monotone" dataKey="essays" name="Redações" stroke="#22d3ee" fill="url(#g2)" strokeWidth={2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </TeacherCard>

                <TeacherCard glow="cyan" className="p-5">
                  <div className="text-xs uppercase tracking-wider text-white/40 font-semibold">Alunos por curso</div>
                  <div className="text-lg font-display font-semibold mb-3">Top cursos</div>
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={data.coursePerformance.slice(0, 6)} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                      <XAxis type="number" stroke="rgba(255,255,255,0.4)" fontSize={11} />
                      <YAxis type="category" dataKey="title" stroke="rgba(255,255,255,0.4)" fontSize={11} width={90} tickFormatter={(v) => v.slice(0, 14)} />
                      <Tooltip contentStyle={{ background: "#0b0b0f", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8 }} />
                      <Bar dataKey="students" fill="#22d3ee" radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </TeacherCard>
              </div>

              {/* Course performance table */}
              <TeacherCard glow="violet" className="p-5">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <div className="text-xs uppercase tracking-wider text-white/40 font-semibold">Desempenho por curso</div>
                    <div className="text-lg font-display font-semibold">Detalhamento</div>
                  </div>
                </div>
                <div className="overflow-x-auto -mx-5 px-5">
                  <table className="w-full text-sm min-w-[720px]">
                    <thead>
                      <tr className="text-left text-[11px] uppercase tracking-wider text-white/40 border-b border-white/5">
                        <th className="py-2 pr-4">Curso</th>
                        <th className="py-2 pr-4">Status</th>
                        <th className="py-2 pr-4 text-right">Alunos</th>
                        <th className="py-2 pr-4 text-right">Aulas</th>
                        <th className="py-2 pr-4 text-right">Conclusão</th>
                        <th className="py-2 pr-4 text-right">Simulados</th>
                        <th className="py-2 pr-4 text-right">Redações</th>
                        <th className="py-2 pr-4 text-right">Nota média</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.coursePerformance.length === 0 && (
                        <tr>
                          <td colSpan={8} className="py-8 text-center text-white/40">
                            Nenhum curso criado ainda.
                          </td>
                        </tr>
                      )}
                      {data.coursePerformance.map((c) => (
                        <tr key={c.id} className="border-b border-white/5 hover:bg-white/[0.02] transition">
                          <td className="py-3 pr-4">
                            <div className="font-medium">{c.title}</div>
                            <div className="text-[11px] text-white/40">{c.subject}</div>
                          </td>
                          <td className="py-3 pr-4">
                            <span className={`text-[11px] px-2 py-0.5 rounded-full border ${
                              c.status === "published"
                                ? "border-emerald-400/30 text-emerald-300 bg-emerald-400/5"
                                : "border-white/10 text-white/50 bg-white/5"
                            }`}>
                              {c.status}
                            </span>
                          </td>
                          <td className="py-3 pr-4 text-right tabular-nums">{c.students}</td>
                          <td className="py-3 pr-4 text-right tabular-nums">{c.publishedLessons}/{c.lessons}</td>
                          <td className="py-3 pr-4 text-right tabular-nums">
                            <span className={c.completionRate >= 80 ? "text-emerald-300" : c.completionRate >= 40 ? "text-amber-300" : "text-white/60"}>
                              {c.completionRate}%
                            </span>
                          </td>
                          <td className="py-3 pr-4 text-right tabular-nums">{c.exams}</td>
                          <td className="py-3 pr-4 text-right tabular-nums">{c.essaysCount}</td>
                          <td className="py-3 pr-4 text-right tabular-nums">{c.avgEssayScore ?? "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </TeacherCard>

              {/* Top lessons */}
              <TeacherCard glow="emerald" className="p-5">
                <div className="text-xs uppercase tracking-wider text-white/40 font-semibold">Aulas em destaque</div>
                <div className="text-lg font-display font-semibold mb-3">Top aulas por materiais</div>
                <div className="grid md:grid-cols-2 gap-2">
                  {data.topLessons.length === 0 && (
                    <div className="text-white/40 text-sm py-6 text-center col-span-2">
                      Nenhuma aula criada ainda.
                    </div>
                  )}
                  {data.topLessons.map((l) => (
                    <div key={l.id} className="flex items-center justify-between gap-3 rounded-lg border border-white/5 bg-white/[0.02] px-3 py-2">
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">{l.title}</div>
                        <div className="text-[11px] text-white/40 truncate">{l.course}</div>
                      </div>
                      <div className="flex items-center gap-3 text-[11px] shrink-0">
                        <span className="text-white/60">{Math.round((l.duration_seconds || 0) / 60)} min</span>
                        <span className="text-emerald-300 font-semibold">{l.materials} mat.</span>
                        <span className={`px-2 py-0.5 rounded-full border ${
                          l.is_published
                            ? "border-emerald-400/30 text-emerald-300 bg-emerald-400/5"
                            : "border-white/10 text-white/50"
                        }`}>
                          {l.is_published ? "publicada" : "rascunho"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </TeacherCard>
            </>
          )}
        </div>
      </TeacherLayout>
    </RoleGuard>
  );
}
