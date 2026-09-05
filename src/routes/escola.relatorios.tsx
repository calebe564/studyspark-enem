import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { FileText, Users, BookOpen } from "lucide-react";
import { getSchoolDashboard } from "@/lib/school-dashboard.functions";
import { listSchoolClassrooms } from "@/lib/school-dashboard.functions";

export const Route = createFileRoute("/escola/relatorios")({
  head: () => ({
    meta: [
      { title: "Relatórios — Painel Escolar PROVAZ" },
      {
        name: "description",
        content:
          "Acompanhe os números da sua escola na PROVAZ: alunos matriculados, alunos ativos e alunos por turma.",
      },
      { property: "og:title", content: "Relatórios — Painel Escolar PROVAZ" },
      {
        property: "og:description",
        content: "Alunos matriculados, alunos ativos e distribuição por turma na PROVAZ.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: EscolaRelatorios,
});

function EscolaRelatorios() {
  const fetchDashboard = useServerFn(getSchoolDashboard);
  const fetchClassrooms = useServerFn(listSchoolClassrooms);

  const dashboard = useQuery({
    queryKey: ["school-dashboard"],
    queryFn: () => fetchDashboard({ data: undefined }),
    retry: false,
  });
  const classrooms = useQuery({
    queryKey: ["school-classrooms"],
    queryFn: () => fetchClassrooms({ data: undefined }),
    retry: false,
  });

  if (dashboard.isLoading) {
    return <div className="p-6 text-sm text-muted-foreground">Carregando…</div>;
  }

  if (dashboard.isError || !dashboard.data) {
    return (
      <div className="p-6 max-w-lg mx-auto text-center space-y-2">
        <h1 className="text-lg font-semibold">Não foi possível carregar os relatórios</h1>
        <p className="text-sm text-muted-foreground">
          {dashboard.error instanceof Error
            ? dashboard.error.message
            : "Tente novamente em instantes."}
        </p>
      </div>
    );
  }

  const { totals } = dashboard.data;
  const rows = classrooms.data?.classrooms ?? [];

  return (
    <div className="p-4 sm:p-6 max-w-3xl mx-auto space-y-6">
      <h1 className="text-xl font-bold flex items-center gap-2">
        <FileText className="w-5 h-5 text-muted-foreground" />
        Relatórios
      </h1>

      <div className="grid grid-cols-3 gap-3">
        {[
          { icon: Users, label: "Matriculados", value: totals.studentsTotal },
          { icon: Users, label: "Ativos", value: totals.studentsActive },
          { icon: BookOpen, label: "Turmas", value: totals.classroomsTotal },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-xl border bg-card p-4">
            <kpi.icon className="w-4 h-4 text-muted-foreground mb-2" />
            <p className="text-xs text-muted-foreground">{kpi.label}</p>
            <p className="text-2xl font-bold mt-0.5">{kpi.value}</p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border bg-card p-4">
        <h2 className="text-sm font-semibold mb-3">Alunos por turma</h2>
        {classrooms.isLoading ? (
          <p className="text-sm text-muted-foreground">Carregando turmas…</p>
        ) : rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nenhuma turma cadastrada ainda. Crie turmas para ver esta distribuição.
          </p>
        ) : (
          <ul className="divide-y">
            {rows.map((c) => (
              <li key={c.id} className="flex items-center justify-between py-2.5 text-sm">
                <span className="font-medium">
                  {c.name}
                  {c.grade ? <span className="text-muted-foreground"> · {c.grade}</span> : null}
                </span>
                <span className="text-muted-foreground">{c.studentCount} aluno(s)</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
