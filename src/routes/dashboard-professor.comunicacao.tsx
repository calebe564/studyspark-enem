import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MessagesSquare, Plus, Trash2, Archive, Send, PencilLine, Search } from "lucide-react";
import { toast } from "sonner";
import { RoleGuard } from "@/components/RoleGuard";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  listAnnouncements,
  listTeacherCoursesForAnnouncements,
  createAnnouncement,
  updateAnnouncement,
  setAnnouncementStatus,
  deleteAnnouncement,
} from "@/lib/teacher-announcements.functions";

export const Route = createFileRoute("/dashboard-professor/comunicacao")({
  component: Page,
  head: () => ({ meta: [{ title: "Comunicação · PROVAZ" }, { name: "robots", content: "noindex,nofollow" }] }),
});

type StatusFilter = "all" | "draft" | "published" | "archived";

type Announcement = {
  id: string;
  title: string;
  body: string;
  course_id: string | null;
  lesson_id: string | null;
  priority: string;
  status: string;
  published_at: string | null;
  updated_at: string;
};

function Page() {
  return (
    <RoleGuard allow={["super_admin", "admin", "teacher"]}>
      <TeacherLayout>
        <Announcements />
      </TeacherLayout>
    </RoleGuard>
  );
}

function Announcements() {
  const qc = useQueryClient();
  const listFn = useServerFn(listAnnouncements);
  const optionsFn = useServerFn(listTeacherCoursesForAnnouncements);
  const createFn = useServerFn(createAnnouncement);
  const updateFn = useServerFn(updateAnnouncement);
  const statusFn = useServerFn(setAnnouncementStatus);
  const deleteFn = useServerFn(deleteAnnouncement);

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [courseFilter, setCourseFilter] = useState<string>("all");

  const options = useQuery({
    queryKey: ["teacher-announcement-options"],
    queryFn: () => optionsFn(),
  });

  const list = useQuery({
    queryKey: ["teacher-announcements", { search, status, courseFilter }],
    queryFn: () =>
      listFn({
        data: {
          search: search || undefined,
          status,
          course_id: courseFilter !== "all" ? courseFilter : undefined,
        },
      }),
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["teacher-announcements"] });

  const createMut = useMutation({
    mutationFn: (data: FormPayload) => createFn({ data }),
    onSuccess: () => {
      toast.success("Aviso criado");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const updateMut = useMutation({
    mutationFn: (data: {
      id: string;
      title?: string;
      body?: string;
      course_id?: string | null;
      lesson_id?: string | null;
      priority?: "low" | "normal" | "high";
    }) => updateFn({ data }),
    onSuccess: () => {
      toast.success("Aviso atualizado");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const statusMut = useMutation({
    mutationFn: (data: { id: string; status: "draft" | "published" | "archived" }) =>
      statusFn({ data }),
    onSuccess: () => invalidate(),
    onError: (e: Error) => toast.error(e.message),
  });
  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteFn({ data: { id } }),
    onSuccess: () => {
      toast.success("Aviso excluído");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const courses = options.data?.courses ?? [];
  const lessons = options.data?.lessons ?? [];
  const announcements: Announcement[] = (list.data?.announcements ?? []) as Announcement[];

  const courseTitle = (id: string | null) =>
    id ? courses.find((c) => c.id === id)?.title ?? "—" : "Geral";
  const lessonTitle = (id: string | null) =>
    id ? lessons.find((l) => l.id === id)?.title ?? "—" : null;

  const [openNew, setOpenNew] = useState(false);
  const [editing, setEditing] = useState<Announcement | null>(null);

  const stats = useMemo(() => {
    return {
      total: announcements.length,
      published: announcements.filter((a) => a.status === "published").length,
      draft: announcements.filter((a) => a.status === "draft").length,
      archived: announcements.filter((a) => a.status === "archived").length,
    };
  }, [announcements]);

  return (
    <div className="space-y-6 p-4 md:p-6">
      <header className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-muted-foreground">
            <MessagesSquare className="h-4 w-4" /> Comunicação
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Avisos e comunicados</h1>
          <p className="text-sm text-muted-foreground">
            Publique avisos por curso e aula. Alunos matriculados enxergam apenas os publicados.
          </p>
        </div>
        <Dialog open={openNew} onOpenChange={setOpenNew}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus className="h-4 w-4" /> Novo aviso
            </Button>
          </DialogTrigger>
          <AnnouncementForm
            title="Novo aviso"
            courses={courses}
            lessons={lessons}
            submitting={createMut.isPending}
            onSubmit={async (payload) => {
              await createMut.mutateAsync(payload);
              setOpenNew(false);
            }}
          />
        </Dialog>
      </header>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Total" value={stats.total} />
        <Kpi label="Publicados" value={stats.published} tone="text-emerald-600 dark:text-emerald-400" />
        <Kpi label="Rascunhos" value={stats.draft} tone="text-amber-600 dark:text-amber-400" />
        <Kpi label="Arquivados" value={stats.archived} tone="text-muted-foreground" />
      </div>

      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar pelo título..."
            className="pl-9"
          />
        </div>
        <Select value={status} onValueChange={(v) => setStatus(v as StatusFilter)}>
          <SelectTrigger className="md:w-48">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            <SelectItem value="published">Publicados</SelectItem>
            <SelectItem value="draft">Rascunhos</SelectItem>
            <SelectItem value="archived">Arquivados</SelectItem>
          </SelectContent>
        </Select>
        <Select value={courseFilter} onValueChange={setCourseFilter}>
          <SelectTrigger className="md:w-56">
            <SelectValue placeholder="Curso" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os cursos</SelectItem>
            {courses.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-3">
        {list.isLoading ? (
          <Card className="p-8 text-center text-sm text-muted-foreground">Carregando avisos...</Card>
        ) : announcements.length === 0 ? (
          <Card className="p-8 text-center text-sm text-muted-foreground">
            Nenhum aviso encontrado. Crie o primeiro comunicado da sua turma.
          </Card>
        ) : (
          announcements.map((a) => (
            <Card key={a.id} className="p-4">
              <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold">{a.title}</h3>
                    <StatusBadge status={a.status} />
                    <PriorityBadge priority={a.priority} />
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {courseTitle(a.course_id)}
                    {lessonTitle(a.lesson_id) ? ` · ${lessonTitle(a.lesson_id)}` : ""}
                    {" · "}
                    Atualizado em {new Date(a.updated_at).toLocaleString("pt-BR")}
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm text-foreground/90">{a.body}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {a.status !== "published" ? (
                    <Button
                      size="sm"
                      variant="default"
                      className="gap-1"
                      onClick={() => statusMut.mutate({ id: a.id, status: "published" })}
                    >
                      <Send className="h-3.5 w-3.5" /> Publicar
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1"
                      onClick={() => statusMut.mutate({ id: a.id, status: "draft" })}
                    >
                      Despublicar
                    </Button>
                  )}
                  {a.status !== "archived" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1"
                      onClick={() => statusMut.mutate({ id: a.id, status: "archived" })}
                    >
                      <Archive className="h-3.5 w-3.5" /> Arquivar
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => statusMut.mutate({ id: a.id, status: "draft" })}
                    >
                      Reativar
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" className="gap-1" onClick={() => setEditing(a)}>
                    <PencilLine className="h-3.5 w-3.5" /> Editar
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="gap-1 text-destructive"
                    onClick={() => {
                      if (confirm("Excluir este aviso?")) deleteMut.mutate(a.id);
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </Card>
          ))
        )}
      </div>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        {editing ? (
          <AnnouncementForm
            title="Editar aviso"
            courses={courses}
            lessons={lessons}
            initial={editing}
            submitting={updateMut.isPending}
            onSubmit={async (payload) => {
              await updateMut.mutateAsync({
                id: editing.id,
                title: payload.title,
                body: payload.body,
                course_id: payload.course_id ?? null,
                lesson_id: payload.lesson_id ?? null,
                priority: payload.priority,
              });
              if (payload.publish && editing.status !== "published") {
                await statusMut.mutateAsync({ id: editing.id, status: "published" });
              }
              setEditing(null);
            }}
          />
        ) : null}
      </Dialog>
    </div>
  );
}

function Kpi({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return (
    <Card className="p-4">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className={`mt-1 text-2xl font-semibold ${tone ?? ""}`}>{value}</div>
    </Card>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; className: string }> = {
    published: { label: "Publicado", className: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" },
    draft: { label: "Rascunho", className: "bg-amber-500/15 text-amber-600 dark:text-amber-400" },
    archived: { label: "Arquivado", className: "bg-muted text-muted-foreground" },
  };
  const info = map[status] ?? map.draft;
  return <Badge className={`${info.className} border-0`}>{info.label}</Badge>;
}

function PriorityBadge({ priority }: { priority: string }) {
  if (priority === "high") return <Badge variant="destructive">Alta</Badge>;
  if (priority === "low") return <Badge variant="secondary">Baixa</Badge>;
  return null;
}

type FormPayload = {
  title: string;
  body: string;
  course_id: string | null;
  lesson_id: string | null;
  priority: "low" | "normal" | "high";
  publish: boolean;
};

function AnnouncementForm({
  title,
  courses,
  lessons,
  initial,
  submitting,
  onSubmit,
}: {
  title: string;
  courses: Array<{ id: string; title: string }>;
  lessons: Array<{ id: string; course_id: string; title: string }>;
  initial?: Announcement;
  submitting: boolean;
  onSubmit: (payload: FormPayload) => Promise<void>;
}) {
  const [t, setT] = useState(initial?.title ?? "");
  const [body, setBody] = useState(initial?.body ?? "");
  const [courseId, setCourseId] = useState<string>(initial?.course_id ?? "none");
  const [lessonId, setLessonId] = useState<string>(initial?.lesson_id ?? "none");
  const [priority, setPriority] = useState<"low" | "normal" | "high">(
    (initial?.priority as "low" | "normal" | "high") ?? "normal",
  );

  const filteredLessons = useMemo(
    () => (courseId !== "none" ? lessons.filter((l) => l.course_id === courseId) : []),
    [lessons, courseId],
  );

  const submit = async (publish: boolean) => {
    if (t.trim().length < 2 || body.trim().length < 1) {
      toast.error("Preencha título e mensagem");
      return;
    }
    await onSubmit({
      title: t.trim(),
      body: body.trim(),
      course_id: courseId !== "none" ? courseId : null,
      lesson_id: lessonId !== "none" ? lessonId : null,
      priority,
      publish,
    });
  };

  return (
    <DialogContent className="max-w-2xl">
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
      </DialogHeader>
      <div className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-sm font-medium">Título</label>
          <Input value={t} onChange={(e) => setT(e.target.value)} placeholder="Ex: Aula extra na sexta" />
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium">Mensagem</label>
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={6}
            placeholder="Escreva o conteúdo do aviso..."
          />
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Curso</label>
            <Select
              value={courseId}
              onValueChange={(v) => {
                setCourseId(v);
                setLessonId("none");
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Geral" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Geral (todos)</SelectItem>
                {courses.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Aula</label>
            <Select value={lessonId} onValueChange={setLessonId} disabled={courseId === "none"}>
              <SelectTrigger>
                <SelectValue placeholder="Todas" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Todas do curso</SelectItem>
                {filteredLessons.map((l) => (
                  <SelectItem key={l.id} value={l.id}>
                    {l.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Prioridade</label>
            <Select value={priority} onValueChange={(v) => setPriority(v as "low" | "normal" | "high")}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="low">Baixa</SelectItem>
                <SelectItem value="normal">Normal</SelectItem>
                <SelectItem value="high">Alta</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>
      <DialogFooter className="gap-2">
        <Button variant="outline" onClick={() => submit(false)} disabled={submitting}>
          Salvar rascunho
        </Button>
        <Button onClick={() => submit(true)} disabled={submitting} className="gap-1">
          <Send className="h-4 w-4" /> Publicar
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}
