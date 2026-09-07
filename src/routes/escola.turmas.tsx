import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { listSchoolClassrooms, createSchoolClassroom } from "@/lib/school-dashboard.functions";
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
import { BookOpen, Copy, Plus, Loader2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/escola/turmas")({
  component: EscolaTurmasPage,
});

function NewClassroomDialog() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [grade, setGrade] = useState("");
  const qc = useQueryClient();
  const create = useServerFn(createSchoolClassroom);
  const mut = useMutation({
    mutationFn: () => create({ data: { name: name.trim(), grade: grade.trim() || undefined } }),
    onSuccess: (r) => {
      toast.success(`Turma criada! Código: ${r.classroomCode}`);
      setOpen(false);
      setName("");
      setGrade("");
      qc.invalidateQueries({ queryKey: ["school-classrooms"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus className="w-4 h-4 mr-1.5" /> Nova turma
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Criar turma</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label htmlFor="tName">Nome da turma</Label>
            <Input
              id="tName"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: 3º Ano A"
            />
          </div>
          <div>
            <Label htmlFor="tGrade">Série (opcional)</Label>
            <Input
              id="tGrade"
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
              placeholder="Ex: 3º Ano do Ensino Médio"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Um código de acesso único é gerado automaticamente para a turma.
          </p>
        </div>
        <DialogFooter>
          <Button onClick={() => mut.mutate()} disabled={name.trim().length < 1 || mut.isPending}>
            {mut.isPending ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : null}
            Criar turma
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EscolaTurmasPage() {
  const list = useServerFn(listSchoolClassrooms);
  const { data, isLoading } = useQuery({
    queryKey: ["school-classrooms"],
    queryFn: () => list({ data: undefined }),
  });

  const classrooms = data?.classrooms ?? [];

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-1">
        <h1 className="text-lg font-semibold">Turmas</h1>
        <NewClassroomDialog />
      </div>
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
