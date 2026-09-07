import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  listSchoolStudents,
  addSchoolStudent,
  listSchoolClassrooms,
} from "@/lib/school-dashboard.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { Users, Plus, Loader2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/escola/alunos")({
  component: EscolaAlunosPage,
});

const STATUS_LABEL: Record<string, { label: string; cls: string }> = {
  invited: { label: "Convidado", cls: "bg-amber-500/10 text-amber-600" },
  active: { label: "Ativo", cls: "bg-emerald-500/10 text-emerald-600" },
  inactive: { label: "Inativo", cls: "bg-muted text-muted-foreground" },
};

function NewStudentDialog() {
  const [open, setOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [classroomId, setClassroomId] = useState<string>("");
  const qc = useQueryClient();
  const add = useServerFn(addSchoolStudent);
  const listClassrooms = useServerFn(listSchoolClassrooms);
  const { data: classroomsData } = useQuery({
    queryKey: ["school-classrooms"],
    queryFn: () => listClassrooms({ data: undefined }),
    enabled: open,
  });
  const classrooms = classroomsData?.classrooms ?? [];

  const mut = useMutation({
    mutationFn: () =>
      add({
        data: {
          fullName: fullName.trim(),
          email: email.trim(),
          classroomId: classroomId || undefined,
        },
      }),
    onSuccess: () => {
      toast.success("Aluno cadastrado!");
      setOpen(false);
      setFullName("");
      setEmail("");
      setClassroomId("");
      qc.invalidateQueries({ queryKey: ["school-students"] });
      qc.invalidateQueries({ queryKey: ["school-classrooms"] });
      qc.invalidateQueries({ queryKey: ["school-dashboard"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus className="w-4 h-4 mr-1.5" /> Adicionar aluno
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cadastrar aluno</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label htmlFor="sName">Nome completo</Label>
            <Input id="sName" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="sEmail">E-mail</Label>
            <Input
              id="sEmail"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="sClassroom">Turma (opcional)</Label>
            <select
              id="sClassroom"
              value={classroomId}
              onChange={(e) => setClassroomId(e.target.value)}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="">Sem turma definida</option>
              {classrooms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <p className="text-xs text-muted-foreground">
            O aluno recebe acesso vinculado à escola automaticamente.
          </p>
        </div>
        <DialogFooter>
          <Button
            onClick={() => mut.mutate()}
            disabled={fullName.trim().length < 2 || !email.includes("@") || mut.isPending}
          >
            {mut.isPending ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : null}
            Cadastrar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EscolaAlunosPage() {
  const list = useServerFn(listSchoolStudents);
  const { data, isLoading } = useQuery({
    queryKey: ["school-students"],
    queryFn: () => list({ data: undefined }),
  });

  const students = data?.students ?? [];

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-1">
        <h1 className="text-lg font-semibold">Alunos</h1>
        <NewStudentDialog />
      </div>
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
