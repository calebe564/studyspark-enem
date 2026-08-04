import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Users, Search, Flame, Trophy } from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";
import { TeacherCard } from "@/components/teacher/TeacherCard";
import { listTeacherStudents } from "@/lib/teacher-students.functions";

export const Route = createFileRoute("/dashboard-professor/alunos")({
  component: Page,
  head: () => ({
    meta: [
      { title: "Meus alunos · PROVAZ" },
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

function Students() {
  const list = useServerFn(listTeacherStudents);
  const [search, setSearch] = useState("");
  const [classId, setClassId] = useState<string>("all");
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ["teacher-students", search, classId, page],
    queryFn: () =>
      list({
        data: {
          search: search || undefined,
          classId: classId === "all" ? undefined : classId,
          page,
          pageSize: PAGE_SIZE,
        },
      }),
    staleTime: 30_000,
  });

  const rows = data?.rows ?? [];
  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="p-4 md:p-6 space-y-5">
      <header className="space-y-1">
        <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-emerald-300">
          <Users className="w-4 h-4" /> Ensino · Alunos
        </div>
        <h1 className="text-2xl md:text-3xl font-bold">Meus alunos</h1>
        <p className="text-white/60 text-sm">
          Todos os alunos das suas turmas, com plano, progresso e sequência de estudos.
        </p>
      </header>

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
          <input
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Buscar aluno pelo nome…"
            className="w-full h-10 pl-9 pr-3 rounded-lg bg-white/[0.04] border border-white/10 text-sm placeholder:text-white/30 focus:outline-none focus:border-emerald-400/40"
          />
        </div>
        <select
          value={classId}
          onChange={(e) => {
            setPage(1);
            setClassId(e.target.value);
          }}
          className="h-10 px-3 rounded-lg bg-white/[0.04] border border-white/10 text-sm focus:outline-none focus:border-emerald-400/40"
        >
          <option value="all">Todas as turmas</option>
          {(data?.classes ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <TeacherCard glow="none" className="overflow-hidden">
        {isLoading ? (
          <div className="p-10 text-center text-white/50 text-sm">Carregando alunos…</div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center text-white/50 text-sm">
            Nenhum aluno encontrado nas suas turmas.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-white/40 border-b border-white/5">
                  <th className="px-4 py-3">Aluno</th>
                  <th className="px-4 py-3">Plano</th>
                  <th className="px-4 py-3">Turmas</th>
                  <th className="px-4 py-3">Último acesso</th>
                  <th className="px-4 py-3">Progresso</th>
                  <th className="px-4 py-3">Sequência</th>
                  <th className="px-4 py-3">XP</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-white/5 last:border-0 hover:bg-white/[0.02]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-emerald-400 to-cyan-500 grid place-items-center text-[11px] font-bold text-black overflow-hidden">
                          {r.avatar_url ? (
                            <img src={r.avatar_url} alt="" className="w-full h-full object-cover" />
                          ) : (
                            (r.display_name?.[0] ?? "A").toUpperCase()
                          )}
                        </div>
                        <span className="font-medium">{r.display_name ?? "Aluno"}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-white/70">
                      {r.plan ?? "—"}
                      {r.subscription_status ? (
                        <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-white/50">
                          {r.subscription_status}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-white/60 truncate max-w-[180px]">
                      {r.classes.join(", ")}
                    </td>
                    <td className="px-4 py-3 text-white/60">
                      {r.last_activity
                        ? new Date(r.last_activity).toLocaleDateString("pt-BR")
                        : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-24 h-1.5 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-emerald-400 to-cyan-400"
                            style={{ width: `${r.progress}%` }}
                          />
                        </div>
                        <span className="text-white/50 text-xs tabular-nums">{r.progress}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 text-amber-300 tabular-nums">
                        <Flame className="w-3.5 h-3.5" /> {r.streak_days}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 text-white/70 tabular-nums">
                        <Trophy className="w-3.5 h-3.5" /> {r.xp_total}
                      </span>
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
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-3 h-8 rounded-lg bg-white/5 border border-white/10 disabled:opacity-40"
            >
              Anterior
            </button>
            <button
              disabled={page >= pages}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 h-8 rounded-lg bg-white/5 border border-white/10 disabled:opacity-40"
            >
              Próxima
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
