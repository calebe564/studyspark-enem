import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Users, Search, Flame, Clock, FileText, ChevronRight, ArrowLeft } from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";
import { TeacherCard } from "@/components/teacher/TeacherCard";
import { listCrmStudents } from "@/lib/teacher-crm.functions";

export const Route = createFileRoute("/dashboard-professor/alunos")({
  component: Page,
  head: () => ({
    meta: [
      { title: "CRM de Alunos · PROVAZ" },
      { name: "description", content: "CRM completo dos seus alunos: plano, turma, curso, progresso, redações e desempenho." },
      { property: "og:title", content: "CRM de Alunos · PROVAZ" },
      { property: "og:description", content: "Gerencie seus alunos com métricas de estudo, notas e histórico." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

function Page() {
  return (
    <RoleGuard allow={["super_admin", "admin", "teacher"]}>
      <TeacherLayout>
        <Students />
      </TeacherLayout>
    </RoleGuard>
  );
}

const PAGE_SIZE = 20;

const fmtDate = (v: string | null) => (v ? new Date(v).toLocaleDateString("pt-BR") : "—");
const fmtTime = (min: number) => (min >= 60 ? `${Math.floor(min / 60)}h${String(min % 60).padStart(2, "0")}` : `${min}min`);

function Students() {
  const list = useServerFn(listCrmStudents);
  const [search, setSearch] = useState("");
  const [classId, setClassId] = useState("all");
  const [courseId, setCourseId] = useState("all");
  const [plan, setPlan] = useState("all");
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ["crm-students", search, classId, courseId, plan, page],
    queryFn: () =>
      list({
        data: {
          search: search || undefined,
          classId: classId === "all" ? undefined : classId,
          courseId: courseId === "all" ? undefined : courseId,
          plan: plan === "all" ? undefined : plan,
          page,
          pageSize: PAGE_SIZE,
        },
      }),
    staleTime: 30_000,
  });

  const rows = data?.rows ?? [];
  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const reset = () => setPage(1);

  const selectCls =
    "h-10 px-3 rounded-lg bg-white/[0.04] border border-white/10 text-sm focus:outline-none focus:border-emerald-400/40";

  return (
    <div className="p-4 md:p-6 space-y-5">
      <Link
        to="/"
        className="inline-flex items-center gap-2 text-sm text-white/60 hover:text-emerald-300 transition-colors w-fit"
      >
        <ArrowLeft className="w-4 h-4" />
        Voltar para a landing page
      </Link>

      <header className="space-y-1">
        <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-emerald-300">
          <Users className="w-4 h-4" /> Ensino · CRM de Alunos
        </div>
        <h1 className="text-2xl md:text-3xl font-bold">Meus alunos</h1>
        <p className="text-white/60 text-sm">
          Base completa dos seus alunos com plano, turma, curso, engajamento e desempenho.
        </p>
      </header>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative lg:col-span-1 sm:col-span-2">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
          <input
            value={search}
            onChange={(e) => {
              reset();
              setSearch(e.target.value);
            }}
            placeholder="Buscar por nome ou email…"
            className="w-full h-10 pl-9 pr-3 rounded-lg bg-white/[0.04] border border-white/10 text-sm placeholder:text-white/30 focus:outline-none focus:border-emerald-400/40"
          />
        </div>
        <select value={plan} onChange={(e) => { reset(); setPlan(e.target.value); }} className={selectCls}>
          <option value="all">Todos os planos</option>
          {(data?.plans ?? []).map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
        <select value={courseId} onChange={(e) => { reset(); setCourseId(e.target.value); }} className={selectCls}>
          <option value="all">Todos os cursos</option>
          {(data?.courses ?? []).map((c) => (
            <option key={c.id} value={c.id}>{c.title}</option>
          ))}
        </select>
        <select value={classId} onChange={(e) => { reset(); setClassId(e.target.value); }} className={selectCls}>
          <option value="all">Todas as turmas</option>
          {(data?.classes ?? []).map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>

      <TeacherCard glow="none" className="overflow-hidden">
        {isLoading ? (
          <div className="p-10 text-center text-white/50 text-sm">Carregando alunos…</div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center text-white/50 text-sm">Nenhum aluno encontrado com esses filtros.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm whitespace-nowrap">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-white/40 border-b border-white/5">
                  <th className="px-4 py-3">Aluno</th>
                  <th className="px-4 py-3">Plano</th>
                  <th className="px-4 py-3">Turma</th>
                  <th className="px-4 py-3">Curso</th>
                  <th className="px-4 py-3">Último acesso</th>
                  <th className="px-4 py-3">Progresso</th>
                  <th className="px-4 py-3">Tempo</th>
                  <th className="px-4 py-3">Questões</th>
                  <th className="px-4 py-3">Redações</th>
                  <th className="px-4 py-3">Média</th>
                  <th className="px-4 py-3">Sequência</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-white/5 last:border-0 hover:bg-white/[0.03] transition-colors">
                    <td className="px-4 py-3">
                      <Link to="/dashboard-professor/alunos/$id" params={{ id: r.id }} className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-emerald-400 to-cyan-500 grid place-items-center text-[11px] font-bold text-black overflow-hidden shrink-0">
                          {r.avatar_url ? (
                            <img src={r.avatar_url} alt={`Foto de ${r.display_name ?? "aluno"}`} className="w-full h-full object-cover" />
                          ) : (
                            (r.display_name?.[0] ?? "A").toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-medium truncate max-w-[180px]">{r.display_name ?? "Aluno"}</div>
                          <div className="text-white/40 text-xs truncate max-w-[180px]">{r.email ?? "—"}</div>
                        </div>
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-white/70">
                      {r.plan ?? "free"}
                      {r.subscription_status ? (
                        <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-white/50">
                          {r.subscription_status}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-white/60 truncate max-w-[160px]">{r.classes.join(", ") || "—"}</td>
                    <td className="px-4 py-3 text-white/60 truncate max-w-[160px]">{r.courses.join(", ") || "—"}</td>
                    <td className="px-4 py-3 text-white/60">{fmtDate(r.last_access)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-20 h-1.5 rounded-full bg-white/10 overflow-hidden">
                          <div className="h-full bg-gradient-to-r from-emerald-400 to-cyan-400" style={{ width: `${r.progress}%` }} />
                        </div>
                        <span className="text-white/50 text-xs tabular-nums">{r.progress}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-white/70 tabular-nums">
                      <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-white/40" />{fmtTime(r.minutes_studied)}</span>
                    </td>
                    <td className="px-4 py-3 text-white/70 tabular-nums">{r.questions_answered}</td>
                    <td className="px-4 py-3 text-white/70 tabular-nums">
                      <span className="inline-flex items-center gap-1"><FileText className="w-3.5 h-3.5 text-white/40" />{r.essays_sent}</span>
                    </td>
                    <td className="px-4 py-3 tabular-nums text-white/80">{r.avg_score ?? "—"}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 text-amber-300 tabular-nums">
                        <Flame className="w-3.5 h-3.5" /> {r.streak_days}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        to="/dashboard-professor/alunos/$id"
                        params={{ id: r.id }}
                        className="inline-flex items-center gap-1 text-emerald-300 hover:text-emerald-200 text-xs"
                      >
                        Perfil <ChevronRight className="w-3.5 h-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </TeacherCard>

      {pages > 1 && (
        <div className="flex items-center justify-between text-sm text-white/60">
          <span>
            {total} aluno{total === 1 ? "" : "s"} · página {page} de {pages}
          </span>
          <div className="flex gap-2">
            <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-3 h-8 rounded-lg bg-white/5 border border-white/10 disabled:opacity-40">
              Anterior
            </button>
            <button disabled={page >= pages} onClick={() => setPage((p) => p + 1)} className="px-3 h-8 rounded-lg bg-white/5 border border-white/10 disabled:opacity-40">
              Próxima
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
