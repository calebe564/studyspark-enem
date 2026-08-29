import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { listSchoolClassrooms } from "@/lib/school-dashboard.functions";
import { BookOpen, Copy } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/escola/turmas")({
  component: EscolaTurmasPage,
});

function EscolaTurmasPage() {
  const list = useServerFn(listSchoolClassrooms);
  const { data, isLoading } = useQuery({
    queryKey: ["school-classrooms"],
    queryFn: () => list({ data: undefined }),
  });

  const classrooms = data?.classrooms ?? [];

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto">
      <h1 className="text-lg font-semibold mb-1">Turmas</h1>
      <p className="text-xs text-muted-foreground mb-5">{classrooms.length} turma(s) criada(s)</p>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Carregando…</p>
      ) : classrooms.length === 0 ? (
        <div className="rounded-xl border p-8 text-center">
          <BookOpen className="w-8 h-8 mx-auto text-muted-foreground/40" />
          <p className="mt-3 text-sm text-muted-foreground">Nenhuma turma criada ainda.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-3">
          {classrooms.map((c) => (
            <div key={c.id} className="rounded-xl border bg-card p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-medium text-sm">{c.name}</p>
                  {c.grade && <p className="text-xs text-muted-foreground">{c.grade}</p>}
                </div>
                <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                  {c.studentCount} aluno(s)
                </span>
              </div>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(c.classroomCode);
                  toast.success("Código copiado");
                }}
                className="mt-3 text-xs font-mono px-2 py-1 rounded-md bg-muted hover:bg-muted/70 flex items-center gap-1.5 w-fit"
              >
                {c.classroomCode} <Copy className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
