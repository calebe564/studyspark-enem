import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { listSchoolStudents } from "@/lib/school-dashboard.functions";
import { Users } from "lucide-react";

export const Route = createFileRoute("/escola/alunos")({
  component: EscolaAlunosPage,
});

const STATUS_LABEL: Record<string, { label: string; cls: string }> = {
  invited: { label: "Convidado", cls: "bg-amber-500/10 text-amber-600" },
  active: { label: "Ativo", cls: "bg-emerald-500/10 text-emerald-600" },
  inactive: { label: "Inativo", cls: "bg-muted text-muted-foreground" },
};

function EscolaAlunosPage() {
  const list = useServerFn(listSchoolStudents);
  const { data, isLoading } = useQuery({
    queryKey: ["school-students"],
    queryFn: () => list({ data: undefined }),
  });

  const students = data?.students ?? [];

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto">
      <h1 className="text-lg font-semibold mb-1">Alunos</h1>
      <p className="text-xs text-muted-foreground mb-5">{students.length} aluno(s) cadastrado(s)</p>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Carregando…</p>
      ) : students.length === 0 ? (
        <div className="rounded-xl border p-8 text-center">
          <Users className="w-8 h-8 mx-auto text-muted-foreground/40" />
          <p className="mt-3 text-sm text-muted-foreground">Nenhum aluno cadastrado ainda.</p>
        </div>
      ) : (
        <div className="rounded-xl border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">Nome</th>
                <th className="px-4 py-2.5 font-medium hidden sm:table-cell">E-mail</th>
                <th className="px-4 py-2.5 font-medium">Turma</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {students.map((s) => {
                const st = STATUS_LABEL[s.status] ?? { label: s.status, cls: "bg-muted" };
                return (
                  <tr key={s.id}>
                    <td className="px-4 py-2.5">
                      <div>{s.fullName}</div>
                      <div className="text-xs text-muted-foreground sm:hidden">{s.email}</div>
                    </td>
                    <td className="px-4 py-2.5 hidden sm:table-cell text-muted-foreground">
                      {s.email}
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground">{s.classroomName ?? "-"}</td>
                    <td className="px-4 py-2.5">
                      <span className={`text-xs px-2 py-0.5 rounded-full ${st.cls}`}>
                        {st.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
