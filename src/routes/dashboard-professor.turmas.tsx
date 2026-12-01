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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Users,
  Plus,
  Copy,
  Link2,
  BookOpen,
  Tag,
  GraduationCap,
  Search,
  MoreVertical,
  Archive,
  ArchiveRestore,
  CopyPlus,
  Trash2,
  QrCode,
  Calendar,
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { createClass, parseMaxStudentsInput } from "@/lib/classes.functions";
import {
  listClassesAdvanced,
  setClassArchived,
  duplicateClass,
  deleteClass,
} from "@/lib/classes-manage.functions";
import { listMyCoursesForPicker } from "@/lib/teacher-questions.functions";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";
import { ClassQrCode } from "@/components/turmas/ClassQrCode";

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

type ClassItem = Awaited<ReturnType<typeof listClassesAdvanced>>["classes"][number];
type PickerData = Awaited<ReturnType<typeof listMyCoursesForPicker>>;

function TurmasPage() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"all" | "ativa" | "arquivada">("ativa");
  const [courseFilter, setCourseFilter] = useState("all");
  const [sort, setSort] = useState<"recent" | "oldest" | "name" | "students">("recent");

  const fetchList = useServerFn(listClassesAdvanced);
  const fetchPicker = useServerFn(listMyCoursesForPicker);

  const { data, isLoading } = useQuery({
    queryKey: ["classes-advanced", search, status, courseFilter, sort],
    queryFn: () => fetchList({ data: { search, status, course_id: courseFilter, sort } }),
  });
  const { data: picker } = useQuery({
    queryKey: ["teacher-course-picker"],
    queryFn: () => fetchPicker(),
  });

  const classes = data?.classes ?? [];

  return (
    <TeacherLayout>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <header className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4 sm:flex sm:flex-wrap sm:justify-between">
          <div className="min-w-0">
            <div className="text-[11px] tracking-[0.25em] text-white/40 font-bold">
              ÁREA DO PROFESSOR
            </div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold mt-1">Minhas turmas</h1>
            <p className="text-sm text-white/50 mt-1">
              Gerencie turmas, alunos, simulados, redações, frequência e o chat da turma.
            </p>
          </div>
          <CreateClassDialog picker={picker} />
        </header>

        <section className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar turma pelo nome…"
              className="pl-9 h-9"
            />
          </div>
          <Select value={status} onValueChange={(v) => setStatus(v as typeof status)}>
            <SelectTrigger className="w-40 h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ativa">Ativas</SelectItem>
              <SelectItem value="arquivada">Arquivadas</SelectItem>
              <SelectItem value="all">Todas</SelectItem>
            </SelectContent>
          </Select>
          <Select value={courseFilter} onValueChange={setCourseFilter}>
            <SelectTrigger className="w-52 h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os cursos</SelectItem>
              <SelectItem value="none">Sem curso vinculado</SelectItem>
              {(picker?.courses ?? []).map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={sort} onValueChange={(v) => setSort(v as typeof sort)}>
            <SelectTrigger className="w-48 h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="recent">Mais recentes</SelectItem>
              <SelectItem value="oldest">Mais antigas</SelectItem>
              <SelectItem value="name">Nome (A–Z)</SelectItem>
              <SelectItem value="students">Mais alunos</SelectItem>
            </SelectContent>
          </Select>
        </section>

        {isLoading ? (
          <div className="text-white/40 text-sm">Carregando…</div>
        ) : !classes.length ? (
          <EmptyState />
        ) : (
          <section className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {classes.map((c) => (
              <ClassCard key={c.id} cls={c} />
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
      <div className="font-semibold mt-3">Nenhuma turma encontrada</div>
      <div className="text-sm text-white/50 mt-1">
        Ajuste os filtros ou crie uma nova turma para começar.
      </div>
    </div>
  );
}

function ClassCard({ cls }: { cls: ClassItem }) {
  const qc = useQueryClient();
  const archiveFn = useServerFn(setClassArchived);
  const dupFn = useServerFn(duplicateClass);
  const delFn = useServerFn(deleteClass);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const archived = !!cls.archived_at;

  const invalidate = () => qc.invalidateQueries({ queryKey: ["classes-advanced"] });

  const archiveM = useMutation({
    mutationFn: () => archiveFn({ data: { class_id: cls.id, archived: !archived } }),
    onSuccess: () => {
      toast.success(archived ? "Turma reativada" : "Turma arquivada");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const dupM = useMutation({
    mutationFn: () => dupFn({ data: { class_id: cls.id, copy_members: false } }),
    onSuccess: () => {
      toast.success("Turma duplicada");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const delM = useMutation({
    mutationFn: () => delFn({ data: { class_id: cls.id } }),
    onSuccess: () => {
      toast.success("Turma excluída");
      setConfirmDelete(false);
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const inviteUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/turma/${cls.invite_code}`
      : `/turma/${cls.invite_code}`;

  return (
    <div className="p-5 rounded-xl bg-white/[0.03] border border-white/10 hover:border-white/20 transition space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-semibold truncate">{cls.name}</div>
          {cls.subject ? (
            <div className="text-xs text-white/50 mt-0.5 truncate">{cls.subject}</div>
          ) : null}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {archived ? (
            <Badge variant="secondary">Arquivada</Badge>
          ) : (
            <Badge className="bg-emerald-500/15 text-emerald-300 border-emerald-500/30">Ativa</Badge>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="icon" variant="ghost" aria-label="Ações da turma">
                <MoreVertical className="w-4 h-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem asChild>
                <Link to="/dashboard-professor/turmas/$id" params={{ id: cls.id }}>
                  Abrir turma
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setShowQr(true)}>
                <QrCode className="w-4 h-4 mr-2" /> QR Code
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => dupM.mutate()} disabled={dupM.isPending}>
                <CopyPlus className="w-4 h-4 mr-2" /> Duplicar
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => archiveM.mutate()} disabled={archiveM.isPending}>
                {archived ? (
                  <>
                    <ArchiveRestore className="w-4 h-4 mr-2" /> Reativar
                  </>
                ) : (
                  <>
                    <Archive className="w-4 h-4 mr-2" /> Arquivar
                  </>
                )}
              </DropdownMenuItem>
              <DropdownMenuItem
                className="text-red-400 focus:text-red-400"
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 className="w-4 h-4 mr-2" /> Excluir
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/60">
        <span className="inline-flex items-center gap-1">
          <Users className="w-3.5 h-3.5" /> {cls.student_count} aluno
          {cls.student_count === 1 ? "" : "s"}
        </span>
        <span className="inline-flex items-center gap-1">
          <Calendar className="w-3.5 h-3.5" />{" "}
          {new Date(cls.created_at).toLocaleDateString("pt-BR")}
        </span>
        {cls.course_title ? (
          <span className="inline-flex items-center gap-1 text-violet-300 max-w-full truncate">
            <GraduationCap className="w-3.5 h-3.5" />
            <span className="truncate">{cls.course_title}</span>
          </span>
        ) : null}
        {cls.plan_slug ? (
          <span className="inline-flex items-center gap-1 text-cyan-300">
            <Tag className="w-3.5 h-3.5" /> {cls.plan_slug}
          </span>
        ) : null}
      </div>

      {cls.description ? (
        <p className="text-xs text-white/50 line-clamp-2">{cls.description}</p>
      ) : null}

      <div className="text-[11px] text-white/40">
        Professor: {cls.owner_name ?? "—"}
      </div>

      <div className="rounded-lg bg-black/40 border border-white/10 p-3 flex items-center justify-between">
        <div>
          <div className="text-[10px] uppercase tracking-widest text-white/40">Código</div>
          <div className="font-mono text-xl tracking-[0.25em] font-bold">{cls.invite_code}</div>
        </div>
        <div className="flex gap-1">
          <Button
            size="icon"
            variant="ghost"
            aria-label="Copiar código"
            onClick={() => {
              navigator.clipboard.writeText(cls.invite_code);
              toast.success("Código copiado");
            }}
          >
            <Copy className="w-4 h-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            aria-label="Copiar link"
            onClick={() => {
              navigator.clipboard.writeText(inviteUrl);
              toast.success("Link copiado");
            }}
          >
            <Link2 className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <Button asChild variant="secondary" size="sm" className="w-full">
        <Link to="/dashboard-professor/turmas/$id" params={{ id: cls.id }}>
          Abrir turma
        </Link>
      </Button>

      <Dialog open={showQr} onOpenChange={setShowQr}>
        <DialogContent className="bg-[#0B1020] border-white/10 text-white max-w-xs">
          <DialogHeader>
            <DialogTitle>QR Code · {cls.name}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col items-center gap-3">
            <ClassQrCode value={inviteUrl} size={200} />
            <div className="text-[11px] text-white/40 break-all text-center">{inviteUrl}</div>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir turma?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação é permanente e remove matrículas, frequência e mensagens da turma
              “{cls.name}”.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                delM.mutate();
              }}
              disabled={delM.isPending}
            >
              {delM.isPending ? "Excluindo…" : "Excluir"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function CreateClassDialog({ picker }: { picker?: PickerData }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [planSlug, setPlanSlug] = useState("");
  const [courseId, setCourseId] = useState<string>("none");
  const [lessonId, setLessonId] = useState<string>("none");
  const [isOpen, setIsOpen] = useState(false);
  const [maxStudents, setMaxStudents] = useState("");
  const qc = useQueryClient();
  const fn = useServerFn(createClass);

  const parsedMaxStudents = parseMaxStudentsInput(maxStudents);

  const lessonsForCourse = useMemo(
    () => (picker?.lessons ?? []).filter((l) => l.course_id === courseId),
    [picker, courseId],
  );

  const m = useMutation({
    mutationFn: () => {
      if (parsedMaxStudents === undefined) {
        throw new Error("O limite de alunos deve ser um número inteiro positivo.");
      }
      return fn({
        data: {
          name: name.trim(),
          subject: subject.trim() || null,
          description: description.trim() || null,
          plan_slug: planSlug.trim() ? planSlug.trim().toLowerCase() : null,
          course_id: courseId !== "none" ? courseId : null,
          lesson_id: lessonId !== "none" ? lessonId : null,
          max_students: parsedMaxStudents,
          is_open: isOpen,
        },
      });
    },
    onSuccess: () => {
      toast.success("Turma criada! Código gerado automaticamente.");
      setOpen(false);
      setName("");
      setSubject("");
      setDescription("");
      setPlanSlug("");
      setCourseId("none");
      setLessonId("none");
      setIsOpen(false);
      setMaxStudents("");
      qc.invalidateQueries({ queryKey: ["classes-advanced"] });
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
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Medicina ENEM 2026"
            />
          </div>
          <div>
            <Label>Matéria / Área</Label>
            <Input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Ex: Biologia, Redação…"
            />
          </div>
          <div>
            <Label>Descrição</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Curso</Label>
              <Select
                value={courseId}
                onValueChange={(v) => {
                  setCourseId(v);
                  setLessonId("none");
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Sem curso" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sem curso vinculado</SelectItem>
                  {(picker?.courses ?? []).map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Aula</Label>
              <Select value={lessonId} onValueChange={setLessonId} disabled={courseId === "none"}>
                <SelectTrigger>
                  <SelectValue placeholder="Sem aula" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sem aula vinculada</SelectItem>
                  {lessonsForCourse.map((l) => (
                    <SelectItem key={l.id} value={l.id}>
                      {l.title}
                    </SelectItem>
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
          </div>
          <div>
            <Label htmlFor="class-max-students">Limite de alunos</Label>
            <Input
              id="class-max-students"
              type="number"
              min={1}
              max={10000}
              step={1}
              inputMode="numeric"
              value={maxStudents}
              onChange={(e) => setMaxStudents(e.target.value)}
              placeholder="Vazio = sem limite"
            />
          </div>
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="class-is-open">Turma aberta: qualquer aluno pode entrar sem código</Label>
            <Switch id="class-is-open" checked={isOpen} onCheckedChange={setIsOpen} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            Cancelar
          </Button>
          <Button
            onClick={() => m.mutate()}
            disabled={!name.trim() || m.isPending || parsedMaxStudents === undefined}
            className="bg-emerald-500 hover:bg-emerald-400 text-black"
          >
            {m.isPending ? "Criando…" : "Criar turma"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
