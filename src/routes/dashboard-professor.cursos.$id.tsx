import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  DndContext,
  DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  FileText,
  GripVertical,
  Link2,
  Loader2,
  Paperclip,
  Plus,
  Trash2,
  Upload,
  Video,
} from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  createMyLesson,
  createMyModule,
  deleteMyLesson,
  deleteMyModule,
  duplicateMyCourse,
  duplicateMyLesson,
  duplicateMyModule,
  getMyCourseTree,
  reorderMyItems,
  setMyCourseStatus,
  updateMyCourse,
  updateMyLesson,
  updateMyModule,
} from "@/lib/teacher-courses.functions";
import {
  addLessonMaterial,
  createLessonUploadUrl,
  deleteLessonMaterial,
  getLessonAssetUrl,
} from "@/lib/teacher-studio.functions";

export const Route = createFileRoute("/dashboard-professor/cursos/$id")({
  component: Page,
  head: () => ({
    meta: [{ title: "Editar curso · PROVAZ" }, { name: "robots", content: "noindex,nofollow" }],
  }),
});

type Module = { id: string; course_id: string; title: string; order_index: number };
type Lesson = {
  id: string;
  course_id: string;
  module_id: string;
  title: string;
  order_index: number;
  video_url: string | null;
  is_published: boolean;
};
type Material = {
  id: string;
  lesson_id: string | null;
  kind: string;
  title: string;
  file_url: string | null;
  external_url: string | null;
};

const MATERIAL_KINDS = [
  { value: "pdf", label: "PDF" },
  { value: "exercise", label: "Exercício" },
  { value: "slide", label: "Slide" },
  { value: "link", label: "Link" },
  { value: "extra", label: "Arquivo extra" },
] as const;

function Page() {
  return (
    <RoleGuard allow={["super_admin", "admin", "teacher"]}>
      <TeacherLayout>
        <Editor />
      </TeacherLayout>
    </RoleGuard>
  );
}

function Editor() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const getTree = useServerFn(getMyCourseTree);
  const { data, isLoading } = useQuery({
    queryKey: ["my-course-tree", id],
    queryFn: () => getTree({ data: { courseId: id } }),
  });

  const [modules, setModules] = useState<Module[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  useEffect(() => {
    if (!data) return;
    setModules((data.modules as Module[]) ?? []);
    setLessons((data.lessons as Lesson[]) ?? []);
  }, [data]);

  const reorderFn = useServerFn(reorderMyItems);
  const reorderMut = useMutation({
    mutationFn: reorderFn,
    onError: (e: Error) => {
      toast.error(e.message);
      qc.invalidateQueries({ queryKey: ["my-course-tree", id] });
    },
  });

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const onDragEndModules = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const oldIdx = modules.findIndex((m) => m.id === active.id);
    const newIdx = modules.findIndex((m) => m.id === over.id);
    if (oldIdx < 0 || newIdx < 0) return;
    const next = arrayMove(modules, oldIdx, newIdx).map((m, i) => ({ ...m, order_index: i }));
    setModules(next);
    reorderMut.mutate({
      data: {
        course_id: id,
        table: "course_modules",
        items: next.map((m) => ({ id: m.id, order_index: m.order_index })),
      },
    });
  };

  const onDragEndLessons = (moduleId: string) => (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const inModule = lessons.filter((l) => l.module_id === moduleId);
    const oldIdx = inModule.findIndex((l) => l.id === active.id);
    const newIdx = inModule.findIndex((l) => l.id === over.id);
    if (oldIdx < 0 || newIdx < 0) return;
    const reordered = arrayMove(inModule, oldIdx, newIdx).map((l, i) => ({ ...l, order_index: i }));
    const others = lessons.filter((l) => l.module_id !== moduleId);
    setLessons([...others, ...reordered]);
    reorderMut.mutate({
      data: {
        course_id: id,
        table: "course_lessons",
        items: reordered.map((l) => ({ id: l.id, order_index: l.order_index })),
      },
    });
  };

  if (isLoading || !data) {
    return <div className="p-10 text-white/40">Carregando…</div>;
  }
  const course = data.course as { id: string; title: string; subject: string; status: string };
  const allMaterials = ((data.materials ?? []) as Material[]) ?? [];
  const materialCounts = allMaterials.reduce<Record<string, number>>((acc, m) => {
    if (m.lesson_id) acc[m.lesson_id] = (acc[m.lesson_id] ?? 0) + 1;
    return acc;
  }, {});
  const totalLessons = lessons.length;
  const publishedLessons = lessons.filter((l) => l.is_published).length;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <Link
        to="/dashboard-professor/cursos"
        className="inline-flex items-center gap-2 text-sm text-white/60 hover:text-white"
      >
        <ArrowLeft className="w-4 h-4" /> Meus cursos
      </Link>

      <CourseHeader courseId={course.id} title={course.title} subject={course.subject} status={course.status} />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatBox label="Módulos" value={modules.length} />
        <StatBox label="Aulas" value={totalLessons} />
        <StatBox label="Aulas publicadas" value={publishedLessons} />
        <StatBox label="Materiais" value={allMaterials.length} />
      </div>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Conteúdo do curso</h2>
          <CreateModuleButton courseId={course.id} />
        </div>

        {modules.length === 0 ? (
          <div className="p-8 rounded-2xl border border-white/10 bg-white/[0.02] text-center text-white/50 text-sm">
            Nenhum módulo. Comece criando o primeiro.
          </div>
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEndModules}>
            <SortableContext items={modules.map((m) => m.id)} strategy={verticalListSortingStrategy}>
              <div className="space-y-3">
                {modules.map((m) => (
                  <ModuleRow
                    key={m.id}
                    m={m}
                    lessons={lessons.filter((l) => l.module_id === m.id)}
                    materialCounts={materialCounts}
                    onDragEndLessons={onDragEndLessons(m.id)}
                    sensors={sensors}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        )}
      </section>
    </div>
  );
}

function StatBox({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
      <div className="text-[11px] uppercase tracking-wider text-white/40">{label}</div>
      <div className="text-xl font-bold tabular-nums">{value}</div>
    </div>
  );
}

function CourseHeader({
  courseId,
  title,
  subject,
  status,
}: {
  courseId: string;
  title: string;
  subject: string;
  status: string;
}) {
  const [editing, setEditing] = useState(false);
  const [t, setT] = useState(title);
  const [s, setS] = useState(subject);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const update = useServerFn(updateMyCourse);
  const setStatus = useServerFn(setMyCourseStatus);
  const duplicate = useServerFn(duplicateMyCourse);
  const mut = useMutation({
    mutationFn: () => update({ data: { id: courseId, title: t, subject: s } }),
    onSuccess: () => {
      toast.success("Curso atualizado");
      qc.invalidateQueries({ queryKey: ["my-course-tree", courseId] });
      qc.invalidateQueries({ queryKey: ["my-courses"] });
      setEditing(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const statusMut = useMutation({
    mutationFn: (next: "draft" | "published" | "archived") =>
      setStatus({ data: { id: courseId, status: next } }),
    onSuccess: () => {
      toast.success("Status atualizado");
      qc.invalidateQueries({ queryKey: ["my-course-tree", courseId] });
      qc.invalidateQueries({ queryKey: ["my-courses"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const dupMut = useMutation({
    mutationFn: () => duplicate({ data: { id: courseId } }),
    onSuccess: (res) => {
      toast.success("Curso duplicado");
      qc.invalidateQueries({ queryKey: ["my-courses"] });
      const newId = (res as { course?: { id?: string } }).course?.id;
      if (newId) navigate({ to: "/dashboard-professor/cursos/$id", params: { id: newId } });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const statusLabel =
    status === "published" ? "Publicado" : status === "archived" ? "Arquivado" : "Rascunho";

  if (!editing) {
    return (
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] tracking-[0.25em] text-cyan-400 font-bold">
              {subject.toUpperCase()}
            </span>
            <span
              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                status === "published"
                  ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/30"
                  : status === "archived"
                    ? "bg-white/5 text-white/50 border-white/15"
                    : "bg-amber-500/10 text-amber-300 border-amber-500/30"
              }`}
            >
              {statusLabel}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold mt-1">{title}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {status !== "published" ? (
            <Button size="sm" onClick={() => statusMut.mutate("published")} disabled={statusMut.isPending}>
              Publicar
            </Button>
          ) : (
            <Button size="sm" variant="outline" onClick={() => statusMut.mutate("draft")} disabled={statusMut.isPending}>
              Voltar a rascunho
            </Button>
          )}
          {status !== "archived" && (
            <Button size="sm" variant="outline" onClick={() => statusMut.mutate("archived")} disabled={statusMut.isPending}>
              Arquivar
            </Button>
          )}
          <Button size="sm" variant="outline" className="gap-2" onClick={() => dupMut.mutate()} disabled={dupMut.isPending}>
            {dupMut.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Copy className="w-4 h-4" />}
            Duplicar
          </Button>
          <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
            Editar
          </Button>
        </div>
      </header>
    );
  }
  return (
    <header className="grid gap-3 p-4 rounded-2xl border border-white/10 bg-white/[0.02]">
      <Input value={t} onChange={(e) => setT(e.target.value)} placeholder="Título" />
      <Input value={s} onChange={(e) => setS(e.target.value)} placeholder="Matéria" />
      <div className="flex gap-2 justify-end">
        <Button variant="ghost" onClick={() => setEditing(false)}>
          Cancelar
        </Button>
        <Button onClick={() => mut.mutate()} disabled={mut.isPending}>
          Salvar
        </Button>
      </div>
    </header>
  );
}

function CreateModuleButton({ courseId }: { courseId: string }) {
  const [title, setTitle] = useState("");
  const [open, setOpen] = useState(false);
  const qc = useQueryClient();
  const create = useServerFn(createMyModule);
  const mut = useMutation({
    mutationFn: () => create({ data: { course_id: courseId, title } }),
    onSuccess: () => {
      toast.success("Módulo criado");
      qc.invalidateQueries({ queryKey: ["my-course-tree", courseId] });
      setTitle("");
      setOpen(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });
  if (!open)
    return (
      <Button size="sm" onClick={() => setOpen(true)} className="gap-2">
        <Plus className="w-4 h-4" /> Módulo
      </Button>
    );
  return (
    <div className="flex gap-2 flex-1 max-w-md ml-4">
      <Input
        autoFocus
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Ex: Introdução"
        onKeyDown={(e) => {
          if (e.key === "Enter" && title.trim()) mut.mutate();
          if (e.key === "Escape") setOpen(false);
        }}
      />
      <Button size="sm" onClick={() => mut.mutate()} disabled={mut.isPending || !title.trim()}>
        Criar
      </Button>
      <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
        ×
      </Button>
    </div>
  );
}

function ModuleRow({
  m,
  lessons,
  onDragEndLessons,
  sensors,
}: {
  m: Module;
  lessons: Lesson[];
  onDragEndLessons: (e: DragEndEvent) => void;
  sensors: ReturnType<typeof useSensors>;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: m.id,
  });
  const [expanded, setExpanded] = useState(true);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(m.title);
  const qc = useQueryClient();
  const update = useServerFn(updateMyModule);
  const del = useServerFn(deleteMyModule);
  const updateMut = useMutation({
    mutationFn: () => update({ data: { id: m.id, title } }),
    onSuccess: () => {
      toast.success("Módulo atualizado");
      qc.invalidateQueries({ queryKey: ["my-course-tree", m.course_id] });
      setEditing(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const delMut = useMutation({
    mutationFn: () => del({ data: { id: m.id } }),
    onSuccess: () => {
      toast.success("Módulo excluído");
      qc.invalidateQueries({ queryKey: ["my-course-tree", m.course_id] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div ref={setNodeRef} style={style} className="rounded-2xl border border-white/10 bg-white/[0.02]">
      <div className="flex items-center gap-2 p-3">
        <button
          {...attributes}
          {...listeners}
          className="text-white/40 hover:text-white cursor-grab"
          aria-label="Arrastar módulo"
        >
          <GripVertical className="w-4 h-4" />
        </button>
        <button
          onClick={() => setExpanded((v) => !v)}
          className="text-white/60 hover:text-white"
          aria-label="Alternar módulo"
        >
          {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>
        {editing ? (
          <div className="flex-1 flex gap-2">
            <Input
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") updateMut.mutate();
                if (e.key === "Escape") setEditing(false);
              }}
            />
            <Button size="sm" onClick={() => updateMut.mutate()} disabled={updateMut.isPending}>
              Salvar
            </Button>
          </div>
        ) : (
          <button
            onClick={() => setEditing(true)}
            className="flex-1 text-left font-semibold hover:text-cyan-300"
          >
            {m.title}
          </button>
        )}
        <span className="text-xs text-white/40">{lessons.length} aulas</span>
        <Button
          size="icon"
          variant="ghost"
          className="text-red-400 hover:text-red-300"
          onClick={() => {
            if (confirm(`Excluir módulo "${m.title}"?`)) delMut.mutate();
          }}
        >
          <Trash2 className="w-4 h-4" />
        </Button>
      </div>

      {expanded && (
        <div className="px-3 pb-3 pl-10 space-y-2">
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEndLessons}>
            <SortableContext items={lessons.map((l) => l.id)} strategy={verticalListSortingStrategy}>
              {lessons.map((l) => (
                <LessonRow key={l.id} l={l} />
              ))}
            </SortableContext>
          </DndContext>
          <CreateLessonButton courseId={m.course_id} moduleId={m.id} />
        </div>
      )}
    </div>
  );
}

function LessonRow({ l }: { l: Lesson }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: l.id,
  });
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(l.title);
  const [video, setVideo] = useState(l.video_url ?? "");
  const qc = useQueryClient();
  const update = useServerFn(updateMyLesson);
  const del = useServerFn(deleteMyLesson);
  const updateMut = useMutation({
    mutationFn: () =>
      update({
        data: {
          id: l.id,
          title,
          video_url: video.trim() ? video.trim() : null,
        },
      }),
    onSuccess: () => {
      toast.success("Aula atualizada");
      qc.invalidateQueries({ queryKey: ["my-course-tree", l.course_id] });
      setEditing(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const delMut = useMutation({
    mutationFn: () => del({ data: { id: l.id } }),
    onSuccess: () => {
      toast.success("Aula excluída");
      qc.invalidateQueries({ queryKey: ["my-course-tree", l.course_id] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex items-center gap-2 p-2 rounded-lg border border-white/5 bg-white/[0.02]"
    >
      <button
        {...attributes}
        {...listeners}
        className="text-white/40 hover:text-white cursor-grab"
        aria-label="Arrastar aula"
      >
        <GripVertical className="w-4 h-4" />
      </button>
      <Video className="w-4 h-4 text-cyan-400 shrink-0" />
      {editing ? (
        <div className="flex-1 grid gap-2">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Título da aula" />
          <Input value={video} onChange={(e) => setVideo(e.target.value)} placeholder="URL do vídeo (opcional)" />
          <div className="flex gap-2 justify-end">
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
              Cancelar
            </Button>
            <Button size="sm" onClick={() => updateMut.mutate()} disabled={updateMut.isPending}>
              Salvar
            </Button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setEditing(true)}
          className="flex-1 text-left text-sm hover:text-cyan-300 truncate"
        >
          {l.title}
          {l.video_url && (
            <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
              vídeo
            </span>
          )}
        </button>
      )}
      {!editing && (
        <>
          <Link
            to="/dashboard-professor/aula/$lessonId"
            params={{ lessonId: l.id }}
            className="text-xs px-2 py-1 rounded-md border border-white/10 text-white/70 hover:text-cyan-300 hover:border-cyan-400/40 transition-colors"
          >
            Estúdio
          </Link>
          <Button
            size="icon"
            variant="ghost"
            className="text-red-400 hover:text-red-300 h-8 w-8"
            onClick={() => {
              if (confirm(`Excluir aula "${l.title}"?`)) delMut.mutate();
            }}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        </>
      )}
    </div>
  );
}

function CreateLessonButton({ courseId, moduleId }: { courseId: string; moduleId: string }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const qc = useQueryClient();
  const create = useServerFn(createMyLesson);
  const mut = useMutation({
    mutationFn: () => create({ data: { course_id: courseId, module_id: moduleId, title } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["my-course-tree", courseId] });
      setTitle("");
      setOpen(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });
  if (!open)
    return (
      <button
        onClick={() => setOpen(true)}
        className="w-full py-2 rounded-lg border border-dashed border-white/10 text-xs text-white/50 hover:border-cyan-400/40 hover:text-cyan-300 transition-colors"
      >
        + Nova aula
      </button>
    );
  return (
    <div className="flex gap-2">
      <Input
        autoFocus
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Título da aula"
        onKeyDown={(e) => {
          if (e.key === "Enter" && title.trim()) mut.mutate();
          if (e.key === "Escape") setOpen(false);
        }}
      />
      <Button size="sm" onClick={() => mut.mutate()} disabled={mut.isPending || !title.trim()}>
        Criar
      </Button>
      <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
        ×
      </Button>
    </div>
  );
}
