import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { RoleGuard } from "@/components/RoleGuard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Users, Plus, Copy, ExternalLink, BookOpen, Tag, GraduationCap, PlayCircle } from "lucide-react";
import { createClass, listMyOwnedClasses } from "@/lib/classes.functions";
import { listMyCoursesForPicker } from "@/lib/teacher-questions.functions";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";


export const Route = createFileRoute("/dashboard-professor/turmas")({
  component: () => (
    <RoleGuard allow={["super_admin", "admin", "teacher"]}>
      <TurmasPage />
    </RoleGuard>
  ),
  head: () => ({
    meta: [
      { title: "Minhas turmas · Professor" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

function TurmasPage() {
  const fetchList = useServerFn(listMyOwnedClasses);
  const fetchPicker = useServerFn(listMyCoursesForPicker);
  const { data, isLoading } = useQuery({
    queryKey: ["my-owned-classes"],
    queryFn: () => fetchList(),
  });
  const { data: picker } = useQuery({
    queryKey: ["teacher-course-picker"],
    queryFn: () => fetchPicker(),
  });
  const [courseFilter, setCourseFilter] = useState<string>("all");

  const courseMap = useMemo(() => {
    const m = new Map<string, string>();
    (picker?.courses ?? []).forEach((c) => m.set(c.id, c.title));
    return m;
  }, [picker]);
  const lessonMap = useMemo(() => {
    const m = new Map<string, string>();
    (picker?.lessons ?? []).forEach((l) => m.set(l.id, l.title));
    return m;
  }, [picker]);

  const filtered = useMemo(() => {
    const all = data?.classes ?? [];
    if (courseFilter === "all") return all;
    if (courseFilter === "none") return all.filter((c) => !c.course_id);
    return all.filter((c) => c.course_id === courseFilter);
  }, [data, courseFilter]);

  return (
    <TeacherLayout>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <header className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4 sm:flex sm:flex-wrap sm:justify-between">
          <div className="min-w-0">
            <div className="text-[11px] tracking-[0.25em] text-white/40 font-bold">ÁREA DO PROFESSOR</div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold mt-1">Minhas turmas</h1>
            <p className="text-sm text-white/50 mt-1">Organize alunos por curso e aula, compartilhe códigos e gerencie matrículas.</p>
          </div>
          <CreateClassDialog picker={picker} />
        </header>

        {picker?.courses.length ? (
          <div className="flex items-center gap-2 text-sm">
            <span className="text-white/50">Filtrar por curso:</span>
            <Select value={courseFilter} onValueChange={setCourseFilter}>
              <SelectTrigger className="w-64 h-9"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os cursos</SelectItem>
                <SelectItem value="none">Sem curso vinculado</SelectItem>
                {picker.courses.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{c.title}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}

        {isLoading ? (
          <div className="text-white/40 text-sm">Carregando…</div>
        ) : !filtered.length ? (
          <EmptyState />
        ) : (
          <section className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((c) => (
              <ClassCard key={c.id} cls={c} courseTitle={c.course_id ? courseMap.get(c.course_id) : undefined} lessonTitle={c.lesson_id ? lessonMap.get(c.lesson_id) : undefined} />
            ))}
          </section>
        )}
      </div>
    </TeacherLayout>
  );
}


function EmptyState() {
  return (
    <div className="p-10 rounded-2xl border border-white/10 bg-white/[0.02] text-center">
      <BookOpen className="w-10 h-10 mx-auto text-emerald-400" />
      <div className="font-semibold mt-3">Nenhuma turma ainda</div>
      <div className="text-sm text-white/50 mt-1">
        Crie sua primeira turma para começar a receber alunos.
      </div>
    </div>
  );
}

function ClassCard({
  cls,
  courseTitle,
  lessonTitle,
}: {
  cls: Awaited<ReturnType<typeof listMyOwnedClasses>>["classes"][number];
  courseTitle?: string;
  lessonTitle?: string;
}) {
  return (
    <div className="p-5 rounded-xl bg-white/[0.03] border border-white/10 hover:border-white/20 transition space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-semibold truncate">{cls.name}</div>
          {cls.subject ? (
            <div className="text-xs text-white/50 mt-0.5 truncate">{cls.subject}</div>
          ) : null}
        </div>
        {cls.is_active ? (
          <Badge className="bg-emerald-500/15 text-emerald-300 border-emerald-500/30">Ativa</Badge>
        ) : (
          <Badge variant="secondary">Inativa</Badge>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/60">
        <span className="inline-flex items-center gap-1">
          <Users className="w-3.5 h-3.5" /> {cls.student_count} aluno{cls.student_count === 1 ? "" : "s"}
        </span>
        {cls.plan_slug ? (
          <span className="inline-flex items-center gap-1 text-cyan-300">
            <Tag className="w-3.5 h-3.5" /> {cls.plan_slug}
          </span>
        ) : null}
        {courseTitle ? (
          <span className="inline-flex items-center gap-1 text-violet-300 max-w-full truncate">
            <GraduationCap className="w-3.5 h-3.5" /> <span className="truncate">{courseTitle}</span>
          </span>
        ) : null}
        {lessonTitle ? (
          <span className="inline-flex items-center gap-1 text-amber-300 max-w-full truncate">
            <PlayCircle className="w-3.5 h-3.5" /> <span className="truncate">{lessonTitle}</span>
          </span>
        ) : null}
      </div>


      <CodeBlock code={cls.invite_code} />

      <div className="flex gap-2 pt-1">
        <Button asChild variant="secondary" size="sm" className="flex-1">
          <Link to="/dashboard-professor/turmas/$id" params={{ id: cls.id }}>
            Gerenciar
          </Link>
        </Button>
      </div>
    </div>
  );
}

function CodeBlock({ code }: { code: string }) {
  const inviteUrl = typeof window !== "undefined" ? `${window.location.origin}/turma/${code}` : `/turma/${code}`;
  return (
    <div className="rounded-lg bg-black/40 border border-white/10 p-3 space-y-2">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[10px] uppercase tracking-widest text-white/40">Código</div>
          <div className="font-mono text-xl tracking-[0.25em] font-bold">{code}</div>
        </div>
        <div className="flex gap-1">
          <Button
            size="icon"
            variant="ghost"
            onClick={() => {
              navigator.clipboard.writeText(code);
              toast.success("Código copiado");
            }}
            aria-label="Copiar código"
          >
            <Copy className="w-4 h-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => {
              navigator.clipboard.writeText(inviteUrl);
              toast.success("Link copiado");
            }}
            aria-label="Copiar link"
          >
            <ExternalLink className="w-4 h-4" />
          </Button>
        </div>
      </div>
      <div className="text-[11px] text-white/40 truncate font-mono">{inviteUrl}</div>
    </div>
  );
}

type PickerData = Awaited<ReturnType<typeof listMyCoursesForPicker>>;

function CreateClassDialog({ picker }: { picker?: PickerData }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [planSlug, setPlanSlug] = useState("");
  const [courseId, setCourseId] = useState<string>("none");
  const [lessonId, setLessonId] = useState<string>("none");
  const qc = useQueryClient();
  const fn = useServerFn(createClass);

  const lessonsForCourse = useMemo(
    () => (picker?.lessons ?? []).filter((l) => l.course_id === courseId),
    [picker, courseId],
  );

  const m = useMutation({
    mutationFn: () =>
      fn({
        data: {
          name: name.trim(),
          subject: subject.trim() || null,
          description: description.trim() || null,
          plan_slug: planSlug.trim() ? planSlug.trim().toLowerCase() : null,
          course_id: courseId !== "none" ? courseId : null,
          lesson_id: lessonId !== "none" ? lessonId : null,
        },
      }),
    onSuccess: () => {
      toast.success("Turma criada!");
      setOpen(false);
      setName(""); setSubject(""); setDescription(""); setPlanSlug("");
      setCourseId("none"); setLessonId("none");
      qc.invalidateQueries({ queryKey: ["my-owned-classes"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });


  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="bg-emerald-500 hover:bg-emerald-400 text-black">
          <Plus className="w-4 h-4 mr-2" /> Nova turma
        </Button>
      </DialogTrigger>
      <DialogContent className="bg-[#0B1020] border-white/10 text-white">
        <DialogHeader>
          <DialogTitle>Criar turma</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Nome da turma *</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex: Medicina ENEM 2026" />
          </div>
          <div>
            <Label>Matéria / Área</Label>
            <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Ex: Biologia, Redação…" />
          </div>
          <div>
            <Label>Descrição</Label>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Curso</Label>
              <Select value={courseId} onValueChange={(v) => { setCourseId(v); setLessonId("none"); }}>
                <SelectTrigger><SelectValue placeholder="Sem curso" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sem curso vinculado</SelectItem>
                  {(picker?.courses ?? []).map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.title}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Aula</Label>
              <Select value={lessonId} onValueChange={setLessonId} disabled={courseId === "none"}>
                <SelectTrigger><SelectValue placeholder="Sem aula" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sem aula vinculada</SelectItem>
                  {lessonsForCourse.map((l) => (
                    <SelectItem key={l.id} value={l.id}>{l.title}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label>Vincular a um plano (matrícula automática)</Label>
            <Input
              value={planSlug}
              onChange={(e) => setPlanSlug(e.target.value)}
              placeholder="Ex: medicina, engenharia, direito"
            />
            <p className="text-[11px] text-white/40 mt-1">
              Quando um aluno comprar o plano com este identificador, será matriculado automaticamente.
            </p>
          </div>

        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button>
          <Button
            onClick={() => m.mutate()}
            disabled={!name.trim() || m.isPending}
            className="bg-emerald-500 hover:bg-emerald-400 text-black"
          >
            {m.isPending ? "Criando…" : "Criar turma"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
