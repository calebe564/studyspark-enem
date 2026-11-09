import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  DndContext, PointerSensor, useSensor, useSensors, closestCenter,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext, arrayMove, useSortable, verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Plus, Search, BookOpen, Layers, PlayCircle, FileText, Paperclip,
  Pencil, Trash2, Archive, Upload, ExternalLink, GripVertical,
  ChevronRight, ChevronDown, FileType, Dumbbell, Sparkles, X,
  CheckCircle2, CircleOff, Globe, Lock,
} from "lucide-react";
import {
  listCourses, getCourseTree,
  createCourse, updateCourse, setCourseStatus, deleteCourse,
  createModule, updateModule, deleteModule,
  createLesson, updateLesson, deleteLesson,
  createMaterial, updateMaterial, deleteMaterial,
  reorderItems,
} from "@/lib/course-management.functions";

export const Route = createFileRoute("/super-admin/cursos")({
  component: CoursesPage,
});

type StatusFilter = "all" | "draft" | "pending_review" | "published" | "rejected" | "archived";
type CourseRow = {
  id: string; title: string; subject: string; level: string; status: string;
  total_lessons: number; total_students: number; is_free: boolean; price_cents: number;
  subtitle: string | null; description: string | null;
};

// ============================================================
function CoursesPage() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [selected, setSelected] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const list = useServerFn(listCourses);
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["sa-courses", search, status],
    queryFn: () => list({ data: { search: search || undefined, status } }),
  });

  const courses = (data?.courses ?? []) as CourseRow[];
  const stats = useMemo(() => ({
    total: courses.length,
    published: courses.filter((c) => c.status === "published").length,
    draft: courses.filter((c) => c.status === "draft").length,
    archived: courses.filter((c) => c.status === "archived").length,
  }), [courses]);

  return (
    <div className="p-6 lg:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[10.5px] tracking-[0.2em] uppercase font-bold text-[var(--sa-primary-hover)] mb-1">Catálogo · Conteúdo</div>
          <h1 className="text-2xl font-bold text-[var(--sa-text)]">Gestão de cursos</h1>
          <p className="text-[13px] text-[var(--sa-text-soft)] mt-1">Crie, organize e publique cursos com módulos, aulas e materiais.</p>
        </div>
        <button onClick={() => setCreateOpen(true)} className="sa-btn sa-btn-primary">
          <Plus className="w-4 h-4" /> Novo curso
        </button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label="Total de cursos" value={stats.total} icon={<BookOpen className="w-4 h-4" />} />
        <StatCard label="Publicados" value={stats.published} icon={<Globe className="w-4 h-4" />} tone="emerald" />
        <StatCard label="Rascunhos" value={stats.draft} icon={<Pencil className="w-4 h-4" />} tone="amber" />
        <StatCard label="Arquivados" value={stats.archived} icon={<Archive className="w-4 h-4" />} tone="slate" />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="sa-search flex-1 min-w-[240px] max-w-md">
          <Search className="w-3.5 h-3.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por título…"
            className="bg-transparent outline-none flex-1 text-[13px] text-[var(--sa-text)]"
          />
        </div>
        <div className="flex items-center gap-1 p-1 rounded-lg border border-[var(--sa-border)] bg-white/[0.02]">
          {(["all", "pending_review", "published", "draft", "rejected", "archived"] as StatusFilter[]).map((s) => (
            <button
              key={s}
              onClick={() => setStatus(s)}
              className={`px-3 py-1.5 text-[11.5px] font-medium rounded-md transition ${
                status === s ? "bg-[var(--sa-primary)]/20 text-[var(--sa-primary-hover)]" : "text-[var(--sa-text-soft)] hover:text-white"
              }`}
            >
              {s === "all" ? "Todos" : s === "draft" ? "Rascunho" : s === "pending_review" ? "Em revisão" : s === "rejected" ? "Reprovado" : s === "published" ? "Publicado" : "Arquivado"}
            </button>
          ))}
        </div>
      </div>

      {/* Table + Editor */}
      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-4 items-start">
        <div className="rounded-xl border border-[var(--sa-border)] bg-[var(--sa-card-bg)] overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--sa-border)] flex items-center justify-between">
            <div className="text-[12px] font-semibold text-[var(--sa-text)]">Cursos</div>
            <div className="text-[11px] text-[var(--sa-text-faint)]">{courses.length}</div>
          </div>
          <div className="max-h-[70vh] overflow-y-auto">
            {isLoading ? (
              <div className="p-6 text-[12px] text-[var(--sa-text-soft)]">Carregando…</div>
            ) : courses.length === 0 ? (
              <div className="p-8 text-center text-[12px] text-[var(--sa-text-soft)]">
                Nenhum curso encontrado.
              </div>
            ) : (
              <ul>
                {courses.map((c) => (
                  <li key={c.id}>
                    <button
                      onClick={() => setSelected(c.id)}
                      className={`w-full text-left px-4 py-3 border-b border-[var(--sa-border)] hover:bg-white/[0.03] transition ${
                        selected === c.id ? "bg-[var(--sa-primary)]/10" : ""
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="text-[13px] font-semibold text-[var(--sa-text)] truncate">{c.title}</div>
                          <div className="text-[11px] text-[var(--sa-text-soft)] mt-0.5">{c.subject} · {c.level}</div>
                        </div>
                        <StatusPill status={c.status} />
                      </div>
                      <div className="mt-2 flex items-center gap-3 text-[10.5px] text-[var(--sa-text-faint)]">
                        <span>{c.total_lessons} aulas</span>
                        <span>·</span>
                        <span>{c.total_students} alunos</span>
                        <span>·</span>
                        <span>{c.is_free ? "Grátis" : `R$ ${(c.price_cents / 100).toFixed(2)}`}</span>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--sa-border)] bg-[var(--sa-card-bg)]">
          {selected ? (
            <CourseEditor courseId={selected} onChanged={() => refetch()} onClose={() => setSelected(null)} />
          ) : (
            <div className="p-12 text-center">
              <BookOpen className="w-10 h-10 text-[var(--sa-text-faint)] mx-auto mb-3" />
              <div className="text-[13px] text-[var(--sa-text-soft)]">Selecione um curso para editar conteúdo.</div>
            </div>
          )}
        </div>
      </div>

      {createOpen && <CreateCourseModal onClose={() => setCreateOpen(false)} onCreated={(id) => { setCreateOpen(false); setSelected(id); refetch(); }} />}
    </div>
  );
}

// ============================================================
function StatCard({ label, value, icon, tone = "primary" }: {
  label: string; value: number; icon: React.ReactNode; tone?: "primary" | "emerald" | "amber" | "slate";
}) {
  const toneColor = {
    primary: "text-[var(--sa-primary-hover)] bg-[var(--sa-primary)]/10",
    emerald: "text-emerald-300 bg-emerald-400/10",
    amber: "text-amber-300 bg-amber-400/10",
    slate: "text-slate-300 bg-slate-400/10",
  }[tone];
  return (
    <div className="rounded-xl border border-[var(--sa-border)] bg-[var(--sa-card-bg)] p-4">
      <div className="flex items-center justify-between">
        <div className="text-[11px] uppercase tracking-wider font-bold text-[var(--sa-text-faint)]">{label}</div>
        <div className={`w-7 h-7 rounded-lg grid place-items-center ${toneColor}`}>{icon}</div>
      </div>
      <div className="text-2xl font-bold text-[var(--sa-text)] mt-2">{value}</div>
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    draft: { label: "Rascunho", cls: "bg-amber-400/10 text-amber-300 border-amber-400/30" },
    published: { label: "Publicado", cls: "bg-emerald-400/10 text-emerald-300 border-emerald-400/30" },
    archived: { label: "Arquivado", cls: "bg-slate-400/10 text-slate-300 border-slate-400/30" },
    pending_review: { label: "Em revisão", cls: "bg-sky-400/10 text-sky-300 border-sky-400/30" },
    rejected: { label: "Reprovado", cls: "bg-rose-400/10 text-rose-300 border-rose-400/30" },
  };
  const v = map[status] ?? { label: status, cls: "bg-white/5 text-white/70 border-white/10" };
  return <span className={`text-[9.5px] uppercase tracking-wider font-bold px-1.5 py-0.5 rounded border ${v.cls}`}>{v.label}</span>;
}

// ============================================================
function CourseEditor({ courseId, onChanged, onClose }: { courseId: string; onChanged: () => void; onClose: () => void }) {
  const qc = useQueryClient();
  const getTree = useServerFn(getCourseTree);
  const { data, refetch } = useQuery({
    queryKey: ["sa-course-tree", courseId],
    queryFn: () => getTree({ data: { courseId } }),
  });

  const invalidate = () => { refetch(); onChanged(); qc.invalidateQueries({ queryKey: ["sa-course-tree", courseId] }); };

  const setStatusFn = useServerFn(setCourseStatus);
  const delCourse = useServerFn(deleteCourse);

  const statusMut = useMutation({
    mutationFn: (status: "draft" | "published" | "archived" | "rejected") => {
      let review_notes: string | undefined;
      if (status === "rejected") {
        review_notes = window.prompt("Motivo da reprovação (o professor verá esta mensagem):")?.trim() || undefined;
        if (!review_notes) return Promise.reject(new Error("Reprovação cancelada: informe o motivo."));
      }
      return setStatusFn({ data: { id: courseId, status, review_notes } });
    },
    onSuccess: (_, status) => {
      toast.success(status === "published" ? "Curso aprovado e publicado." : status === "rejected" ? "Curso reprovado." : "Status atualizado.");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const delMut = useMutation({
    mutationFn: () => delCourse({ data: { id: courseId } }),
    onSuccess: () => { toast.success("Curso excluído."); onClose(); onChanged(); },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!data) return <div className="p-8 text-[12px] text-[var(--sa-text-soft)]">Carregando curso…</div>;

  const { course, modules, lessons, materials } = data;

  return (
    <div>
      {/* Editor header */}
      <div className="px-5 py-4 border-b border-[var(--sa-border)]">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-wider font-bold text-[var(--sa-text-faint)]">Curso</div>
            <h2 className="text-[16px] font-bold text-[var(--sa-text)] mt-0.5 truncate">{course.title}</h2>
            <div className="text-[11.5px] text-[var(--sa-text-soft)] mt-1">{course.subject} · {course.level} · {course.status}</div>
          </div>
          <button onClick={onClose} className="sa-icon-btn" aria-label="Fechar"><X className="w-3.5 h-3.5" /></button>
        </div>

        <div className="flex flex-wrap gap-2 mt-4">
          {course.status !== "published" && (
            <button onClick={() => statusMut.mutate("published")} className="sa-btn sa-btn-primary">
              <Globe className="w-3.5 h-3.5" /> {course.status === "pending_review" ? "Aprovar e publicar" : "Publicar"}
            </button>
          )}
          {course.status === "pending_review" && (
            <button onClick={() => statusMut.mutate("rejected")} className="sa-btn sa-btn-ghost text-rose-300">
              <X className="w-3.5 h-3.5" /> Reprovar
            </button>
          )}
          {course.status === "published" && (
            <button onClick={() => statusMut.mutate("draft")} className="sa-btn sa-btn-secondary">
              <Lock className="w-3.5 h-3.5" /> Despublicar
            </button>
          )}
          {course.status !== "archived" ? (
            <button onClick={() => statusMut.mutate("archived")} className="sa-btn sa-btn-ghost">
              <Archive className="w-3.5 h-3.5" /> Arquivar
            </button>
          ) : (
            <button onClick={() => statusMut.mutate("draft")} className="sa-btn sa-btn-ghost">
              <CircleOff className="w-3.5 h-3.5" /> Reativar
            </button>
          )}
          <EditCourseButton course={course} onSaved={invalidate} />
          <button
            onClick={() => { if (confirm(`Excluir definitivamente o curso "${course.title}"?`)) delMut.mutate(); }}
            className="sa-btn sa-btn-ghost text-rose-300 hover:text-rose-200 ml-auto"
          >
            <Trash2 className="w-3.5 h-3.5" /> Excluir
          </button>
        </div>
      </div>

      {/* Modules tree */}
      <ModulesEditor
        courseId={courseId}
        modules={modules}
        lessons={lessons}
        materials={materials}
        onChanged={invalidate}
      />
    </div>
  );
}

function EditCourseButton({ course, onSaved }: { course: { id: string; title: string; subtitle: string | null; description: string | null; subject: string; level: string; price_cents: number; is_free: boolean }; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} className="sa-btn sa-btn-secondary">
        <Pencil className="w-3.5 h-3.5" /> Editar
      </button>
      {open && <EditCourseModal course={course} onClose={() => setOpen(false)} onSaved={() => { setOpen(false); onSaved(); }} />}
    </>
  );
}

// ============================================================
type ModuleRow = { id: string; title: string; description: string | null; order_index: number; is_published: boolean; course_id: string };
type LessonRow = { id: string; module_id: string; course_id: string; title: string; description: string | null; video_url: string | null; duration_seconds: number; order_index: number; is_published: boolean; is_preview: boolean };
type MaterialRow = { id: string; course_id: string; module_id: string | null; lesson_id: string | null; kind: string; title: string; description: string | null; file_url: string | null; external_url: string | null; order_index: number; is_published: boolean };

function ModulesEditor({ courseId, modules, lessons, materials, onChanged }: {
  courseId: string;
  modules: ModuleRow[];
  lessons: LessonRow[];
  materials: MaterialRow[];
  onChanged: () => void;
}) {
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const createMod = useServerFn(createModule);
  const reorder = useServerFn(reorderItems);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const [localModules, setLocalModules] = useState(modules);
  useEffect(() => setLocalModules(modules), [modules]);

  const onDragEnd = async (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const oldIdx = localModules.findIndex((m) => m.id === active.id);
    const newIdx = localModules.findIndex((m) => m.id === over.id);
    const next = arrayMove(localModules, oldIdx, newIdx).map((m, i) => ({ ...m, order_index: i }));
    setLocalModules(next);
    try {
      await reorder({ data: { table: "course_modules", items: next.map((m) => ({ id: m.id, order_index: m.order_index })) } });
      onChanged();
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  const addMut = useMutation({
    mutationFn: () => createMod({ data: { course_id: courseId, title } }),
    onSuccess: () => { toast.success("Módulo criado."); setTitle(""); setAdding(false); onChanged(); },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="p-5 space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-[12px] font-semibold text-[var(--sa-text)] flex items-center gap-2">
          <Layers className="w-4 h-4 text-[var(--sa-primary-hover)]" /> Módulos
          <span className="text-[10.5px] text-[var(--sa-text-faint)]">({localModules.length})</span>
        </div>
        <button onClick={() => setAdding((v) => !v)} className="sa-btn sa-btn-secondary">
          <Plus className="w-3.5 h-3.5" /> Novo módulo
        </button>
      </div>

      {adding && (
        <div className="flex gap-2 p-3 rounded-lg border border-[var(--sa-border)] bg-white/[0.02]">
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Título do módulo"
            className="flex-1 bg-transparent outline-none text-[13px] text-[var(--sa-text)] px-2"
          />
          <button onClick={() => addMut.mutate()} disabled={!title.trim() || addMut.isPending} className="sa-btn sa-btn-primary">Adicionar</button>
          <button onClick={() => { setAdding(false); setTitle(""); }} className="sa-btn sa-btn-ghost">Cancelar</button>
        </div>
      )}

      {localModules.length === 0 ? (
        <div className="p-8 text-center text-[12px] text-[var(--sa-text-soft)] border border-dashed border-[var(--sa-border)] rounded-lg">
          Nenhum módulo ainda. Crie o primeiro para começar.
        </div>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={localModules.map((m) => m.id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-2">
              {localModules.map((m) => (
                <ModuleCard
                  key={m.id}
                  module={m}
                  lessons={lessons.filter((l) => l.module_id === m.id).sort((a, b) => a.order_index - b.order_index)}
                  materials={materials.filter((mat) => mat.module_id === m.id || lessons.some((l) => l.module_id === m.id && l.id === mat.lesson_id))}
                  onChanged={onChanged}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}

      {/* Course-level materials */}
      <div className="pt-4 mt-4 border-t border-[var(--sa-border)]">
        <CourseMaterialsList
          courseId={courseId}
          materials={materials.filter((m) => !m.module_id && !m.lesson_id)}
          onChanged={onChanged}
        />
      </div>
    </div>
  );
}

// ============================================================
function ModuleCard({ module: mod, lessons, materials, onChanged }: {
  module: ModuleRow; lessons: LessonRow[]; materials: MaterialRow[]; onChanged: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: mod.id });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };
  const [open, setOpen] = useState(true);
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(mod.title);

  const upd = useServerFn(updateModule);
  const del = useServerFn(deleteModule);

  const updMut = useMutation({
    mutationFn: (patch: { title?: string; is_published?: boolean }) => upd({ data: { id: mod.id, ...patch } }),
    onSuccess: () => { toast.success("Módulo atualizado."); setEditing(false); onChanged(); },
    onError: (e: Error) => toast.error(e.message),
  });
  const delMut = useMutation({
    mutationFn: () => del({ data: { id: mod.id } }),
    onSuccess: () => { toast.success("Módulo excluído."); onChanged(); },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div ref={setNodeRef} style={style} className="rounded-lg border border-[var(--sa-border)] bg-white/[0.02]">
      <div className="flex items-center gap-2 px-3 py-2.5">
        <button {...attributes} {...listeners} className="cursor-grab active:cursor-grabbing text-[var(--sa-text-faint)] hover:text-[var(--sa-text)]" aria-label="Reordenar">
          <GripVertical className="w-4 h-4" />
        </button>
        <button onClick={() => setOpen((v) => !v)} className="text-[var(--sa-text-soft)]">
          {open ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>
        {editing ? (
          <input
            autoFocus
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            onBlur={() => { if (editTitle.trim() && editTitle !== mod.title) updMut.mutate({ title: editTitle.trim() }); else setEditing(false); }}
            onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); if (e.key === "Escape") { setEditing(false); setEditTitle(mod.title); } }}
            className="flex-1 bg-transparent outline-none text-[13px] font-semibold text-[var(--sa-text)] border-b border-[var(--sa-border-strong)]"
          />
        ) : (
          <button onClick={() => setEditing(true)} className="flex-1 text-left text-[13px] font-semibold text-[var(--sa-text)] truncate">
            {mod.title}
          </button>
        )}
        <span className="text-[10.5px] text-[var(--sa-text-faint)]">{lessons.length} aulas</span>
        <button
          onClick={() => updMut.mutate({ is_published: !mod.is_published })}
          title={mod.is_published ? "Publicado" : "Oculto"}
          className="sa-icon-btn"
        >
          {mod.is_published ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" /> : <CircleOff className="w-3.5 h-3.5 text-[var(--sa-text-faint)]" />}
        </button>
        <button
          onClick={() => { if (confirm(`Excluir módulo "${mod.title}" e todas as aulas?`)) delMut.mutate(); }}
          className="sa-icon-btn text-rose-300 hover:text-rose-200"
          aria-label="Excluir módulo"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {open && (
        <div className="px-3 pb-3 pt-1 space-y-2 border-t border-[var(--sa-border)]">
          <LessonsList moduleId={mod.id} courseId={mod.course_id} lessons={lessons} materials={materials} onChanged={onChanged} />
        </div>
      )}
    </div>
  );
}

// ============================================================
function LessonsList({ moduleId, courseId, lessons, materials, onChanged }: {
  moduleId: string; courseId: string; lessons: LessonRow[]; materials: MaterialRow[]; onChanged: () => void;
}) {
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const create = useServerFn(createLesson);
  const reorder = useServerFn(reorderItems);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const [local, setLocal] = useState(lessons);
  useEffect(() => setLocal(lessons), [lessons]);

  const onDragEnd = async (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const oldIdx = local.findIndex((l) => l.id === active.id);
    const newIdx = local.findIndex((l) => l.id === over.id);
    const next = arrayMove(local, oldIdx, newIdx).map((l, i) => ({ ...l, order_index: i }));
    setLocal(next);
    try {
      await reorder({ data: { table: "course_lessons", items: next.map((l) => ({ id: l.id, order_index: l.order_index })) } });
      onChanged();
    } catch (err) { toast.error((err as Error).message); }
  };

  const addMut = useMutation({
    mutationFn: () => create({ data: { course_id: courseId, module_id: moduleId, title, video_url: videoUrl || undefined } }),
    onSuccess: () => { toast.success("Aula criada."); setTitle(""); setVideoUrl(""); setAdding(false); onChanged(); },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-1.5">
      {local.length === 0 && !adding && (
        <div className="text-[11.5px] text-[var(--sa-text-faint)] italic px-2 py-1">Sem aulas neste módulo.</div>
      )}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={local.map((l) => l.id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-1.5">
            {local.map((l) => (
              <LessonCard
                key={l.id}
                lesson={l}
                materials={materials.filter((m) => m.lesson_id === l.id)}
                onChanged={onChanged}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      {adding ? (
        <div className="p-2 space-y-2 rounded border border-[var(--sa-border)] bg-black/30">
          <input
            autoFocus value={title} onChange={(e) => setTitle(e.target.value)}
            placeholder="Título da aula"
            className="w-full bg-transparent outline-none text-[12.5px] text-[var(--sa-text)] px-2 py-1"
          />
          <input
            value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)}
            placeholder="URL do vídeo (opcional)"
            className="w-full bg-transparent outline-none text-[12px] text-[var(--sa-text-soft)] px-2 py-1 border-t border-[var(--sa-border)]"
          />
          <div className="flex gap-2 justify-end">
            <button onClick={() => { setAdding(false); setTitle(""); setVideoUrl(""); }} className="sa-btn sa-btn-ghost">Cancelar</button>
            <button onClick={() => addMut.mutate()} disabled={!title.trim() || addMut.isPending} className="sa-btn sa-btn-primary">Adicionar</button>
          </div>
        </div>
      ) : (
        <button onClick={() => setAdding(true)} className="w-full text-[11.5px] text-[var(--sa-primary-hover)] hover:text-white text-left px-2 py-1.5 rounded hover:bg-white/[0.03] flex items-center gap-1.5">
          <Plus className="w-3 h-3" /> Adicionar aula
        </button>
      )}
    </div>
  );
}

function LessonCard({ lesson, materials, onChanged }: { lesson: LessonRow; materials: MaterialRow[]; onChanged: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: lesson.id });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };
  const [open, setOpen] = useState(false);

  const upd = useServerFn(updateLesson);
  const del = useServerFn(deleteLesson);
  const updMut = useMutation({
    mutationFn: (patch: { is_published?: boolean; is_preview?: boolean }) => upd({ data: { id: lesson.id, ...patch } }),
    onSuccess: () => onChanged(),
    onError: (e: Error) => toast.error(e.message),
  });
  const delMut = useMutation({
    mutationFn: () => del({ data: { id: lesson.id } }),
    onSuccess: () => { toast.success("Aula excluída."); onChanged(); },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div ref={setNodeRef} style={style} className="rounded border border-[var(--sa-border)] bg-black/30">
      <div className="flex items-center gap-2 px-2 py-1.5">
        <button {...attributes} {...listeners} className="cursor-grab active:cursor-grabbing text-[var(--sa-text-faint)] hover:text-white">
          <GripVertical className="w-3.5 h-3.5" />
        </button>
        <PlayCircle className="w-3.5 h-3.5 text-[var(--sa-text-soft)]" />
        <button onClick={() => setOpen((v) => !v)} className="flex-1 text-left text-[12px] text-[var(--sa-text)] truncate hover:text-[var(--sa-primary-hover)]">
          {lesson.title}
        </button>
        {lesson.is_preview && <span className="text-[9px] uppercase tracking-wider font-bold px-1 py-0.5 rounded bg-sky-400/10 text-sky-300 border border-sky-400/30">Preview</span>}
        <button onClick={() => updMut.mutate({ is_published: !lesson.is_published })} className="sa-icon-btn" title={lesson.is_published ? "Publicada" : "Oculta"}>
          {lesson.is_published ? <CheckCircle2 className="w-3 h-3 text-emerald-300" /> : <CircleOff className="w-3 h-3 text-[var(--sa-text-faint)]" />}
        </button>
        <button onClick={() => { if (confirm(`Excluir aula "${lesson.title}"?`)) delMut.mutate(); }} className="sa-icon-btn text-rose-300">
          <Trash2 className="w-3 h-3" />
        </button>
      </div>
      {open && (
        <div className="px-3 pb-3 pt-2 border-t border-[var(--sa-border)] space-y-2">
          {lesson.video_url && (
            <div className="text-[11px] text-[var(--sa-text-soft)] flex items-center gap-1.5">
              <ExternalLink className="w-3 h-3" />
              <a href={lesson.video_url} target="_blank" rel="noreferrer" className="hover:text-[var(--sa-primary-hover)] truncate">{lesson.video_url}</a>
            </div>
          )}
          <MaterialsList scope={{ courseId: lesson.course_id, moduleId: lesson.module_id, lessonId: lesson.id }} materials={materials} onChanged={onChanged} compact />
        </div>
      )}
    </div>
  );
}

// ============================================================
function CourseMaterialsList({ courseId, materials, onChanged }: { courseId: string; materials: MaterialRow[]; onChanged: () => void }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <div className="text-[12px] font-semibold text-[var(--sa-text)] flex items-center gap-2">
          <Paperclip className="w-4 h-4 text-[var(--sa-primary-hover)]" /> Materiais do curso
        </div>
      </div>
      <MaterialsList scope={{ courseId, moduleId: null, lessonId: null }} materials={materials} onChanged={onChanged} />
    </div>
  );
}

function MaterialsList({ scope, materials, onChanged, compact }: {
  scope: { courseId: string; moduleId: string | null; lessonId: string | null };
  materials: MaterialRow[];
  onChanged: () => void;
  compact?: boolean;
}) {
  const [adding, setAdding] = useState(false);
  return (
    <div className="space-y-1.5">
      {materials.map((m) => <MaterialRowCard key={m.id} material={m} onChanged={onChanged} />)}
      {adding ? (
        <AddMaterialForm scope={scope} onDone={() => { setAdding(false); onChanged(); }} onCancel={() => setAdding(false)} />
      ) : (
        <button
          onClick={() => setAdding(true)}
          className={`w-full ${compact ? "text-[11px]" : "text-[11.5px]"} text-[var(--sa-primary-hover)] hover:text-white text-left px-2 py-1.5 rounded hover:bg-white/[0.03] flex items-center gap-1.5`}
        >
          <Plus className="w-3 h-3" /> Adicionar material
        </button>
      )}
    </div>
  );
}

const MATERIAL_ICON: Record<string, React.ReactNode> = {
  pdf: <FileType className="w-3.5 h-3.5 text-rose-300" />,
  exercise: <Dumbbell className="w-3.5 h-3.5 text-amber-300" />,
  extra: <Sparkles className="w-3.5 h-3.5 text-violet-300" />,
  slide: <FileText className="w-3.5 h-3.5 text-sky-300" />,
  link: <ExternalLink className="w-3.5 h-3.5 text-emerald-300" />,
};

function MaterialRowCard({ material, onChanged }: { material: MaterialRow; onChanged: () => void }) {
  const upd = useServerFn(updateMaterial);
  const del = useServerFn(deleteMaterial);
  const updMut = useMutation({
    mutationFn: (patch: { is_published?: boolean }) => upd({ data: { id: material.id, ...patch } }),
    onSuccess: () => onChanged(),
    onError: (e: Error) => toast.error(e.message),
  });
  const delMut = useMutation({
    mutationFn: () => del({ data: { id: material.id } }),
    onSuccess: () => { toast.success("Material removido."); onChanged(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const href = material.external_url ?? material.file_url ?? null;

  return (
    <div className="flex items-center gap-2 px-2 py-1.5 rounded border border-[var(--sa-border)] bg-black/20">
      {MATERIAL_ICON[material.kind] ?? <FileText className="w-3.5 h-3.5" />}
      {href ? (
        <a href={href} target="_blank" rel="noreferrer" className="flex-1 text-[12px] text-[var(--sa-text)] truncate hover:text-[var(--sa-primary-hover)]">
          {material.title}
        </a>
      ) : (
        <span className="flex-1 text-[12px] text-[var(--sa-text)] truncate">{material.title}</span>
      )}
      <span className="text-[9.5px] uppercase tracking-wider font-bold text-[var(--sa-text-faint)]">{material.kind}</span>
      <button onClick={() => updMut.mutate({ is_published: !material.is_published })} className="sa-icon-btn">
        {material.is_published ? <CheckCircle2 className="w-3 h-3 text-emerald-300" /> : <CircleOff className="w-3 h-3 text-[var(--sa-text-faint)]" />}
      </button>
      <button onClick={() => { if (confirm("Remover material?")) delMut.mutate(); }} className="sa-icon-btn text-rose-300">
        <Trash2 className="w-3 h-3" />
      </button>
    </div>
  );
}

function AddMaterialForm({ scope, onDone, onCancel }: {
  scope: { courseId: string; moduleId: string | null; lessonId: string | null };
  onDone: () => void; onCancel: () => void;
}) {
  const [kind, setKind] = useState<"pdf" | "exercise" | "extra" | "slide" | "link">("pdf");
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const create = useServerFn(createMaterial);

  const onUpload = async (file: File) => {
    setUploading(true);
    try {
      const { supabase } = await import("@/integrations/supabase/client");
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Sessão expirada");
      const path = `${user.id}/${scope.courseId}/${Date.now()}-${file.name}`;
      const { error } = await supabase.storage.from("course-materials").upload(path, file, { upsert: false });
      if (error) throw error;
      await create({ data: {
        course_id: scope.courseId,
        module_id: scope.moduleId ?? undefined,
        lesson_id: scope.lessonId ?? undefined,
        kind,
        title: title || file.name,
        file_url: path,
        file_size_bytes: file.size,
        mime_type: file.type,
      } });
      toast.success("Material enviado.");
      onDone();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setUploading(false);
    }
  };

  const onCreateLink = async () => {
    try {
      await create({ data: {
        course_id: scope.courseId,
        module_id: scope.moduleId ?? undefined,
        lesson_id: scope.lessonId ?? undefined,
        kind,
        title,
        external_url: url,
      } });
      toast.success("Material adicionado.");
      onDone();
    } catch (e) { toast.error((e as Error).message); }
  };

  return (
    <div className="p-2 space-y-2 rounded border border-[var(--sa-border)] bg-black/40">
      <div className="flex flex-wrap gap-1">
        {(["pdf", "exercise", "extra", "slide", "link"] as const).map((k) => (
          <button
            key={k}
            onClick={() => setKind(k)}
            className={`px-2 py-1 rounded text-[10.5px] font-medium uppercase tracking-wider border ${
              kind === k ? "bg-[var(--sa-primary)]/20 text-[var(--sa-primary-hover)] border-[var(--sa-primary)]/40" : "border-[var(--sa-border)] text-[var(--sa-text-soft)] hover:text-white"
            }`}
          >
            {k}
          </button>
        ))}
      </div>
      <input
        autoFocus value={title} onChange={(e) => setTitle(e.target.value)}
        placeholder="Título do material"
        className="w-full bg-transparent outline-none text-[12px] text-[var(--sa-text)] px-2 py-1 border border-[var(--sa-border)] rounded"
      />
      {kind === "link" ? (
        <input
          value={url} onChange={(e) => setUrl(e.target.value)}
          placeholder="https://…"
          className="w-full bg-transparent outline-none text-[12px] text-[var(--sa-text)] px-2 py-1 border border-[var(--sa-border)] rounded"
        />
      ) : (
        <label className="flex items-center gap-2 px-2 py-1.5 rounded border border-dashed border-[var(--sa-border)] text-[11.5px] text-[var(--sa-text-soft)] cursor-pointer hover:text-white hover:border-[var(--sa-primary)]/40">
          <Upload className="w-3.5 h-3.5" />
          {uploading ? "Enviando…" : "Selecionar arquivo"}
          <input
            type="file"
            disabled={uploading}
            onChange={(e) => { const f = e.target.files?.[0]; if (f) onUpload(f); }}
            className="hidden"
          />
        </label>
      )}
      <div className="flex justify-end gap-2">
        <button onClick={onCancel} className="sa-btn sa-btn-ghost">Cancelar</button>
        {kind === "link" && (
          <button onClick={onCreateLink} disabled={!title.trim() || !url.trim()} className="sa-btn sa-btn-primary">Adicionar</button>
        )}
      </div>
    </div>
  );
}

// ============================================================
function CreateCourseModal({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [level, setLevel] = useState<"iniciante" | "intermediario" | "avancado">("iniciante");
  const [isFree, setIsFree] = useState(true);
  const [price, setPrice] = useState("0");
  const create = useServerFn(createCourse);

  const mut = useMutation({
    mutationFn: () => create({ data: {
      title, subject, level, is_free: isFree, price_cents: isFree ? 0 : Math.round(parseFloat(price || "0") * 100),
    } }),
    onSuccess: (res: { course: { id: string } }) => { toast.success("Curso criado."); onCreated(res.course.id); },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <ModalShell onClose={onClose} title="Novo curso">
      <div className="space-y-3">
        <Field label="Título"><input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} className="sa-input" /></Field>
        <Field label="Matéria"><input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Ex.: Matemática" className="sa-input" /></Field>
        <Field label="Nível">
          <select value={level} onChange={(e) => setLevel(e.target.value as "iniciante" | "intermediario" | "avancado")} className="sa-input">
            <option value="iniciante">Iniciante</option>
            <option value="intermediario">Intermediário</option>
            <option value="avancado">Avançado</option>
          </select>
        </Field>
        <div className="flex items-center gap-2">
          <input id="free" type="checkbox" checked={isFree} onChange={(e) => setIsFree(e.target.checked)} />
          <label htmlFor="free" className="text-[12px] text-[var(--sa-text-soft)]">Curso gratuito</label>
        </div>
        {!isFree && (
          <Field label="Preço (R$)"><input value={price} onChange={(e) => setPrice(e.target.value)} type="number" min="0" step="0.01" className="sa-input" /></Field>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <button onClick={onClose} className="sa-btn sa-btn-ghost">Cancelar</button>
          <button onClick={() => mut.mutate()} disabled={!title.trim() || !subject.trim() || mut.isPending} className="sa-btn sa-btn-primary">
            <Plus className="w-3.5 h-3.5" /> Criar curso
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

function EditCourseModal({ course, onClose, onSaved }: {
  course: { id: string; title: string; subtitle: string | null; description: string | null; subject: string; level: string; price_cents: number; is_free: boolean };
  onClose: () => void; onSaved: () => void;
}) {
  const [title, setTitle] = useState(course.title);
  const [subtitle, setSubtitle] = useState(course.subtitle ?? "");
  const [description, setDescription] = useState(course.description ?? "");
  const [subject, setSubject] = useState(course.subject);
  const [level, setLevel] = useState(course.level);
  const [isFree, setIsFree] = useState(course.is_free);
  const [price, setPrice] = useState((course.price_cents / 100).toString());

  const upd = useServerFn(updateCourse);
  const mut = useMutation({
    mutationFn: () => upd({ data: {
      id: course.id,
      title, subtitle: subtitle || null, description: description || null,
      subject, level: level as "iniciante" | "intermediario" | "avancado",
      is_free: isFree, price_cents: isFree ? 0 : Math.round(parseFloat(price || "0") * 100),
    } }),
    onSuccess: () => { toast.success("Curso atualizado."); onSaved(); },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <ModalShell onClose={onClose} title="Editar curso">
      <div className="space-y-3">
        <Field label="Título"><input value={title} onChange={(e) => setTitle(e.target.value)} className="sa-input" /></Field>
        <Field label="Subtítulo"><input value={subtitle} onChange={(e) => setSubtitle(e.target.value)} className="sa-input" /></Field>
        <Field label="Descrição"><textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={4} className="sa-input resize-none" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Matéria"><input value={subject} onChange={(e) => setSubject(e.target.value)} className="sa-input" /></Field>
          <Field label="Nível">
            <select value={level} onChange={(e) => setLevel(e.target.value)} className="sa-input">
              <option value="iniciante">Iniciante</option>
              <option value="intermediario">Intermediário</option>
              <option value="avancado">Avançado</option>
            </select>
          </Field>
        </div>
        <div className="flex items-center gap-2">
          <input id="freeE" type="checkbox" checked={isFree} onChange={(e) => setIsFree(e.target.checked)} />
          <label htmlFor="freeE" className="text-[12px] text-[var(--sa-text-soft)]">Curso gratuito</label>
        </div>
        {!isFree && <Field label="Preço (R$)"><input value={price} onChange={(e) => setPrice(e.target.value)} type="number" min="0" step="0.01" className="sa-input" /></Field>}
        <div className="flex justify-end gap-2 pt-2">
          <button onClick={onClose} className="sa-btn sa-btn-ghost">Cancelar</button>
          <button onClick={() => mut.mutate()} disabled={mut.isPending} className="sa-btn sa-btn-primary">Salvar</button>
        </div>
      </div>
    </ModalShell>
  );
}

function ModalShell({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-lg rounded-xl border border-[var(--sa-border)] bg-[var(--sa-card-bg)] shadow-2xl">
        <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--sa-border)]">
          <div className="text-[13px] font-bold text-[var(--sa-text)]">{title}</div>
          <button onClick={onClose} className="sa-icon-btn"><X className="w-3.5 h-3.5" /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--sa-text-faint)] mb-1">{label}</span>
      {children}
    </label>
  );
}
