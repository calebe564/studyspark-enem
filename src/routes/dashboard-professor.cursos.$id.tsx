import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { CourseSalesPanel } from "@/components/teacher/CourseSalesPanel";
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
  GraduationCap,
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
import { listMyExams, setCourseFinalExam } from "@/lib/teacher-exams.functions";
import {
  addLessonMaterial,
  createLessonUploadUrl,
  deleteLessonMaterial,
  getLessonAssetUrl,
  listLessonMaterials,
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
  content_type?: string | null;
  pdf_path?: string | null;
  pdf_page_count?: number | null;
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
  const course = data.course as {
    id: string;
    title: string;
    subject: string;
    status: string;
    is_free: boolean;
    price_cents: number;
    original_price_cents: number | null;
    review_notes: string | null;
  };
  const allMaterials = (data.materials ?? []) as Material[];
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

      <CourseHeader
        courseId={course.id}
        title={course.title}
        subject={course.subject}
        status={course.status}
      />

      <CourseSalesPanel
        key={`${course.id}-${course.status}`}
        courseId={course.id}
        status={course.status}
        isFree={course.is_free}
        priceCents={course.price_cents ?? 0}
        originalPriceCents={course.original_price_cents}
        reviewNotes={course.review_notes}
      />

      <FinalExamSection
        courseId={course.id}
        finalExam={
          (
            data as {
              finalExam?: {
                id: string;
                title: string;
                status: string;
                passing_score: number | null;
              } | null;
            }
          ).finalExam ?? null
        }
      />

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
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={onDragEndModules}
          >
            <SortableContext
              items={modules.map((m) => m.id)}
              strategy={verticalListSortingStrategy}
            >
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

function FinalExamSection({
  courseId,
  finalExam,
}: {
  courseId: string;
  finalExam: { id: string; title: string; status: string; passing_score: number | null } | null;
}) {
  const qc = useQueryClient();
  const listExams = useServerFn(listMyExams);
  const setFinal = useServerFn(setCourseFinalExam);
  const [selected, setSelected] = useState("");
  const { data, isLoading } = useQuery({
    queryKey: ["my-exams"],
    queryFn: () => listExams(),
  });
  const exams = (
    (data?.exams ?? []) as {
      id: string;
      title: string;
      status: string;
      course_id: string | null;
      question_count: number;
    }[]
  ).filter((e) => e.course_id === courseId && e.status === "published");
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["my-course-tree", courseId] });
    qc.invalidateQueries({ queryKey: ["my-exams"] });
  };
  const setMut = useMutation({
    mutationFn: (examId: string | null) =>
      setFinal({ data: { course_id: courseId, exam_id: examId } }),
    onSuccess: () => {
      toast.success("Prova final atualizada");
      setSelected("");
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 space-y-3">
      <h2 className="text-lg font-semibold flex items-center gap-2">
        <GraduationCap className="w-5 h-5 text-cyan-400" /> Prova final do curso
      </h2>
      <p className="text-sm text-white/50">
        O aluno só recebe o certificado após ser aprovado nesta prova. A prova precisa ser um
        simulado publicado deste curso, com questões de múltipla escolha com gabarito — a IA avalia
        o resultado e dá feedback por questão e por tema.
      </p>
      {finalExam ? (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm">
          <span className="font-medium">{finalExam.title}</span>
          <span className="text-white/50">nota de corte {finalExam.passing_score ?? 70}%</span>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setMut.mutate(null)}
            disabled={setMut.isPending}
          >
            Remover prova final
          </Button>
        </div>
      ) : (
        <p className="text-sm text-amber-300">
          Nenhuma prova final definida — alunos que concluírem as aulas não receberão certificado
          até você definir uma.
        </p>
      )}
      {isLoading ? (
        <p className="text-xs text-white/40">Carregando simulados…</p>
      ) : exams.length === 0 ? (
        <p className="text-sm text-white/50">
          Nenhum simulado publicado neste curso. Crie questões no Banco de Questões, monte o
          simulado em Simulados, publique-o e volte aqui para defini-lo como prova final.
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          <select
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
            className="h-9 rounded-md border border-white/10 bg-transparent px-2 text-sm"
          >
            <option value="" className="bg-slate-900">
              Escolher simulado publicado…
            </option>
            {exams.map((e) => (
              <option key={e.id} value={e.id} className="bg-slate-900">
                {e.title} ({e.question_count} questões)
              </option>
            ))}
          </select>
          <Button
            size="sm"
            disabled={!selected || setMut.isPending}
            onClick={() => setMut.mutate(selected)}
          >
            {setMut.isPending && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
            Definir como prova final
          </Button>
        </div>
      )}
    </section>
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
    mutationFn: (next: "draft" | "archived") => setStatus({ data: { id: courseId, status: next } }),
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
    status === "published"
      ? "Publicado"
      : status === "archived"
        ? "Arquivado"
        : status === "pending_review"
          ? "Em revisão"
          : status === "rejected"
            ? "Reprovado"
            : "Rascunho";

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
          {status === "draft" || status === "rejected" ? null : (
            <Button
              size="sm"
              variant="outline"
              onClick={() => statusMut.mutate("draft")}
              disabled={statusMut.isPending}
            >
              Voltar a rascunho
            </Button>
          )}
          {status !== "archived" && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => statusMut.mutate("archived")}
              disabled={statusMut.isPending}
            >
              Arquivar
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            className="gap-2"
            onClick={() => dupMut.mutate()}
            disabled={dupMut.isPending}
          >
            {dupMut.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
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
  materialCounts,
  onDragEndLessons,
  sensors,
}: {
  m: Module;
  lessons: Lesson[];
  materialCounts: Record<string, number>;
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
  const dup = useServerFn(duplicateMyModule);
  const invalidate = () => qc.invalidateQueries({ queryKey: ["my-course-tree", m.course_id] });
  const updateMut = useMutation({
    mutationFn: () => update({ data: { id: m.id, title } }),
    onSuccess: () => {
      toast.success("Módulo atualizado");
      invalidate();
      setEditing(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const delMut = useMutation({
    mutationFn: () => del({ data: { id: m.id } }),
    onSuccess: () => {
      toast.success("Módulo excluído");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const dupMut = useMutation({
    mutationFn: () => dup({ data: { id: m.id } }),
    onSuccess: () => {
      toast.success("Módulo duplicado");
      invalidate();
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
      className="rounded-2xl border border-white/10 bg-white/[0.02]"
    >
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
          className="h-8 w-8 text-white/50 hover:text-cyan-300"
          title="Duplicar módulo"
          onClick={() => dupMut.mutate()}
          disabled={dupMut.isPending}
        >
          {dupMut.isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Copy className="w-4 h-4" />
          )}
        </Button>
        <Button
          size="icon"
          variant="ghost"
          className="text-red-400 hover:text-red-300"
          title="Excluir módulo"
          onClick={() => {
            if (confirm(`Excluir módulo "${m.title}" e todas as suas aulas?`)) delMut.mutate();
          }}
        >
          <Trash2 className="w-4 h-4" />
        </Button>
      </div>

      {expanded && (
        <div className="px-3 pb-3 pl-10 space-y-2">
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={onDragEndLessons}
          >
            <SortableContext
              items={lessons.map((l) => l.id)}
              strategy={verticalListSortingStrategy}
            >
              {lessons.map((l) => (
                <LessonRow key={l.id} l={l} materialCount={materialCounts[l.id] ?? 0} />
              ))}
            </SortableContext>
          </DndContext>
          <CreateLessonButton courseId={m.course_id} moduleId={m.id} />
        </div>
      )}
    </div>
  );
}

function LessonRow({ l, materialCount }: { l: Lesson; materialCount: number }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: l.id,
  });
  const [editing, setEditing] = useState(false);
  const [showMaterials, setShowMaterials] = useState(false);
  const [title, setTitle] = useState(l.title);
  const [video, setVideo] = useState(l.video_url ?? "");
  const [lessonType, setLessonType] = useState<"video" | "pdf">(
    l.content_type === "pdf" ? "pdf" : "video",
  );
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const qc = useQueryClient();
  const update = useServerFn(updateMyLesson);
  const del = useServerFn(deleteMyLesson);
  const dup = useServerFn(duplicateMyLesson);
  const createUpload = useServerFn(createLessonUploadUrl);
  const invalidate = () => qc.invalidateQueries({ queryKey: ["my-course-tree", l.course_id] });
  const updateMut = useMutation({
    mutationFn: () =>
      update({
        data: {
          id: l.id,
          title,
          video_url: lessonType === "video" && video.trim() ? video.trim() : null,
          content_type: lessonType,
          ...(lessonType === "pdf" ? { pdf_path: l.pdf_path ?? undefined } : {}),
        },
      }),
    onSuccess: () => {
      toast.success("Aula atualizada");
      invalidate();
      setEditing(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  async function handlePdfUpload(file: File) {
    if (file.type !== "application/pdf") {
      toast.error("Envie um arquivo PDF.");
      return;
    }
    setUploadingPdf(true);
    try {
      const signed = await createUpload({
        data: {
          lessonId: l.id,
          filename: file.name,
          kind: "material",
          contentType: file.type,
          sizeBytes: file.size,
        },
      });
      const res = await fetch(signed.signedUrl, {
        method: "PUT",
        headers: { "content-type": file.type },
        body: file,
      });
      if (!res.ok) throw new Error("Falha no upload do PDF");
      await update({
        data: { id: l.id, title, content_type: "pdf", pdf_path: signed.path },
      });
      toast.success("PDF da aula enviado");
      setLessonType("pdf");
      invalidate();
      setEditing(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha no upload do PDF");
    } finally {
      setUploadingPdf(false);
    }
  }
  const publishMut = useMutation({
    mutationFn: () => update({ data: { id: l.id, is_published: !l.is_published } }),
    onSuccess: () => {
      toast.success(l.is_published ? "Aula em rascunho" : "Aula publicada");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const delMut = useMutation({
    mutationFn: () => del({ data: { id: l.id } }),
    onSuccess: () => {
      toast.success("Aula excluída");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const dupMut = useMutation({
    mutationFn: () => dup({ data: { id: l.id } }),
    onSuccess: () => {
      toast.success("Aula duplicada");
      invalidate();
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
      className="rounded-lg border border-white/5 bg-white/[0.02]"
    >
      <div className="flex items-center gap-2 p-2">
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
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Título da aula"
            />
            <select
              value={lessonType}
              onChange={(e) => setLessonType(e.target.value as "video" | "pdf")}
              className="h-9 rounded-md border border-white/10 bg-transparent px-2 text-sm"
              aria-label="Tipo de aula"
            >
              <option value="video" className="bg-slate-900">
                Aula em vídeo
              </option>
              <option value="pdf" className="bg-slate-900">
                Aula em PDF
              </option>
            </select>
            {lessonType === "video" ? (
              <Input
                value={video}
                onChange={(e) => setVideo(e.target.value)}
                placeholder="URL do vídeo (YouTube, Vimeo ou mp4 — opcional)"
              />
            ) : (
              <div className="flex flex-wrap items-center gap-2 text-xs text-white/60">
                {l.pdf_path ? (
                  <span className="inline-flex items-center gap-1 text-emerald-300">
                    <FileText className="w-3.5 h-3.5" /> PDF enviado
                    {l.pdf_page_count ? ` · ${l.pdf_page_count} páginas` : ""}
                  </span>
                ) : (
                  <span>Nenhum PDF enviado ainda.</span>
                )}
                <label className="inline-flex items-center gap-2 h-9 px-3 rounded-md border border-white/10 text-white/70 hover:text-cyan-300 hover:border-cyan-400/40 cursor-pointer transition-colors">
                  {uploadingPdf ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  {l.pdf_path ? "Trocar PDF" : "Enviar PDF"}
                  <input
                    type="file"
                    accept="application/pdf"
                    className="hidden"
                    disabled={uploadingPdf}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (f) void handlePdfUpload(f);
                    }}
                  />
                </label>
              </div>
            )}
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
            {l.content_type === "pdf" ? (
              <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-violet-500/10 text-violet-300 border border-violet-500/20">
                PDF
              </span>
            ) : l.video_url ? (
              <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
                vídeo
              </span>
            ) : null}
            <span
              className={`ml-2 text-[10px] px-1.5 py-0.5 rounded border ${
                l.is_published
                  ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/25"
                  : "bg-amber-500/10 text-amber-300 border-amber-500/25"
              }`}
            >
              {l.is_published ? "publicada" : "rascunho"}
            </span>
          </button>
        )}
        {!editing && (
          <>
            <button
              onClick={() => setShowMaterials((v) => !v)}
              className="text-xs px-2 py-1 rounded-md border border-white/10 text-white/70 hover:text-cyan-300 hover:border-cyan-400/40 transition-colors inline-flex items-center gap-1"
              title="Materiais da aula"
            >
              <Paperclip className="w-3.5 h-3.5" />
              {materialCount}
            </button>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8 text-white/50 hover:text-emerald-300"
              title={l.is_published ? "Despublicar" : "Publicar"}
              onClick={() => publishMut.mutate()}
              disabled={publishMut.isPending}
            >
              {l.is_published ? (
                <Eye className="w-3.5 h-3.5" />
              ) : (
                <EyeOff className="w-3.5 h-3.5" />
              )}
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8 text-white/50 hover:text-cyan-300"
              title="Duplicar aula"
              onClick={() => dupMut.mutate()}
              disabled={dupMut.isPending}
            >
              {dupMut.isPending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </Button>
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
              title="Excluir aula"
              onClick={() => {
                if (confirm(`Excluir aula "${l.title}"?`)) delMut.mutate();
              }}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          </>
        )}
      </div>

      {showMaterials && <MaterialsPanel lesson={l} />}
    </div>
  );
}

function MaterialsPanel({ lesson }: { lesson: Lesson }) {
  const qc = useQueryClient();
  const listFn = useServerFn(listLessonMaterials);
  const addFn = useServerFn(addLessonMaterial);
  const delFn = useServerFn(deleteLessonMaterial);
  const uploadUrlFn = useServerFn(createLessonUploadUrl);
  const assetUrlFn = useServerFn(getLessonAssetUrl);

  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<(typeof MATERIAL_KINDS)[number]["value"]>("pdf");
  const [url, setUrl] = useState("");
  const [uploading, setUploading] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["lesson-materials", lesson.id],
    queryFn: () => listFn({ data: { lessonId: lesson.id } }),
  });
  const materials = ((data?.materials ?? []) as Material[]) || [];

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["lesson-materials", lesson.id] });
    qc.invalidateQueries({ queryKey: ["my-course-tree", lesson.course_id] });
  };

  const addLinkMut = useMutation({
    mutationFn: () =>
      addFn({
        data: {
          lessonId: lesson.id,
          title: title.trim() || url.trim(),
          kind,
          externalUrl: url.trim(),
        },
      }),
    onSuccess: () => {
      toast.success("Material adicionado");
      setTitle("");
      setUrl("");
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const delMut = useMutation({
    mutationFn: (materialId: string) => delFn({ data: { materialId } }),
    onSuccess: () => {
      toast.success("Material removido");
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  async function handleUpload(file: File) {
    setUploading(true);
    try {
      const signed = await uploadUrlFn({
        data: {
          lessonId: lesson.id,
          filename: file.name,
          kind: "material",
          contentType: file.type || "application/octet-stream",
          sizeBytes: file.size,
        },
      });
      const res = await fetch(signed.signedUrl, {
        method: "PUT",
        headers: { "content-type": file.type || "application/octet-stream" },
        body: file,
      });
      if (!res.ok) throw new Error("Falha no upload do arquivo");
      await addFn({
        data: {
          lessonId: lesson.id,
          title: title.trim() || file.name,
          kind,
          path: signed.path,
          mimeType: file.type || null,
          sizeBytes: file.size,
        },
      });
      toast.success("Arquivo enviado");
      setTitle("");
      refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha no upload");
    } finally {
      setUploading(false);
    }
  }

  async function openMaterial(m: Material) {
    try {
      if (m.external_url) {
        window.open(m.external_url, "_blank", "noopener");
        return;
      }
      if (!m.file_url) return;
      const { url: signed } = await assetUrlFn({ data: { lessonId: lesson.id, path: m.file_url } });
      window.open(signed, "_blank", "noopener");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível abrir o material");
    }
  }

  return (
    <div className="border-t border-white/5 px-3 py-3 space-y-3">
      {isLoading ? (
        <div className="text-xs text-white/40">Carregando materiais…</div>
      ) : materials.length === 0 ? (
        <div className="text-xs text-white/40">Nenhum material nesta aula ainda.</div>
      ) : (
        <ul className="space-y-1.5">
          {materials.map((m) => (
            <li
              key={m.id}
              className="flex items-center gap-2 text-xs rounded-md border border-white/5 bg-white/[0.02] px-2 py-1.5"
            >
              {m.external_url ? (
                <Link2 className="w-3.5 h-3.5 text-cyan-400" />
              ) : (
                <FileText className="w-3.5 h-3.5 text-cyan-400" />
              )}
              <button
                onClick={() => openMaterial(m)}
                className="flex-1 text-left truncate hover:text-cyan-300"
              >
                {m.title}
              </button>
              <span className="text-[10px] uppercase text-white/40">{m.kind}</span>
              <Button
                size="icon"
                variant="ghost"
                className="h-7 w-7 text-red-400 hover:text-red-300"
                onClick={() => {
                  if (confirm(`Remover "${m.title}"?`)) delMut.mutate(m.id);
                }}
              >
                <Trash2 className="w-3 h-3" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
        <div className="grid gap-2 sm:grid-cols-[1fr_140px]">
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Título do material"
            className="h-9 text-sm"
          />
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as typeof kind)}
            className="h-9 rounded-md border border-white/10 bg-transparent px-2 text-sm"
          >
            {MATERIAL_KINDS.map((k) => (
              <option key={k.value} value={k.value} className="bg-slate-900">
                {k.label}
              </option>
            ))}
          </select>
        </div>
        <label className="inline-flex items-center justify-center gap-2 h-9 px-3 rounded-md border border-white/10 text-xs text-white/70 hover:text-cyan-300 hover:border-cyan-400/40 cursor-pointer transition-colors">
          {uploading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Upload className="w-3.5 h-3.5" />
          )}
          Enviar arquivo
          <input
            type="file"
            className="hidden"
            disabled={uploading}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void handleUpload(f);
            }}
          />
        </label>
      </div>

      <div className="flex gap-2">
        <Input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="…ou cole um link (https://)"
          className="h-9 text-sm"
        />
        <Button
          size="sm"
          variant="outline"
          className="gap-1"
          disabled={!url.trim() || addLinkMut.isPending}
          onClick={() => addLinkMut.mutate()}
        >
          <Plus className="w-3.5 h-3.5" /> Link
        </Button>
      </div>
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
