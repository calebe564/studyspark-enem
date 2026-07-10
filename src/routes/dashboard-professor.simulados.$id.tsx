import { useMemo, useState } from "react";
import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowLeft, Plus, Trash2, Loader2, Search, GripVertical, Save, Rocket, X, CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";
import {
  DndContext, closestCenter, PointerSensor, useSensor, useSensors, type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, useSortable, arrayMove, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { RoleGuard } from "@/components/RoleGuard";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";
import {
  getExamDetail, listAvailableQuestions, addExamQuestions,
  removeExamQuestion, reorderExamQuestions, updateExam,
  updateExamQuestionPoints, setExamStatus,
} from "@/lib/teacher-exams.functions";
import { listMyCoursesForPicker } from "@/lib/teacher-questions.functions";

export const Route = createFileRoute("/dashboard-professor/simulados/$id")({
  component: Page,
  head: () => ({ meta: [{ title: "Montar simulado · PROVAZ" }, { name: "robots", content: "noindex,nofollow" }] }),
});

const DIFF_STYLE: Record<string, string> = {
  facil: "text-emerald-300 bg-emerald-500/10 border-emerald-400/20",
  media: "text-amber-300 bg-amber-500/10 border-amber-400/20",
  dificil: "text-rose-300 bg-rose-500/10 border-rose-400/20",
};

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
  const { id } = useParams({ from: "/dashboard-professor/simulados/$id" });
  const qc = useQueryClient();
  const fetchDetail = useServerFn(getExamDetail);
  const fetchAvail = useServerFn(listAvailableQuestions);
  const fetchPicker = useServerFn(listMyCoursesForPicker);
  const runAdd = useServerFn(addExamQuestions);
  const runRemove = useServerFn(removeExamQuestion);
  const runReorder = useServerFn(reorderExamQuestions);
  const runUpdate = useServerFn(updateExam);
  const runPoints = useServerFn(updateExamQuestionPoints);
  const runStatus = useServerFn(setExamStatus);

  const detail = useQuery({
    queryKey: ["teacher-exam", id],
    queryFn: () => fetchDetail({ data: { id } }),
  });
  const picker = useQuery({ queryKey: ["teacher-exam-picker"], queryFn: () => fetchPicker() });

  const [pickerOpen, setPickerOpen] = useState(false);
  const [filters, setFilters] = useState({
    search: "",
    difficulty: "all" as "all" | "facil" | "media" | "dificil",
    course_id: "",
    lesson_id: "",
    only_published: false,
  });
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const avail = useQuery({
    queryKey: ["teacher-exam-avail", id, filters],
    queryFn: () =>
      fetchAvail({
        data: {
          exam_id: id,
          search: filters.search || undefined,
          difficulty: filters.difficulty,
          course_id: filters.course_id || undefined,
          lesson_id: filters.lesson_id || undefined,
          only_published: filters.only_published,
        },
      }),
    enabled: pickerOpen,
  });

  const items = detail.data?.items ?? [];
  const exam = detail.data?.exam;

  const totalPoints = useMemo(
    () => items.reduce((s, it) => s + Number(it.points ?? 0), 0),
    [items],
  );

  const [meta, setMeta] = useState<{ title?: string; duration_minutes?: number }>({});
  const currentTitle = meta.title ?? exam?.title ?? "";
  const currentDuration = meta.duration_minutes ?? exam?.duration_minutes ?? 60;

  const saveMut = useMutation({
    mutationFn: () =>
      runUpdate({
        data: {
          id,
          title: currentTitle,
          duration_minutes: Number(currentDuration),
        },
      }),
    onSuccess: () => {
      toast.success("Salvo");
      setMeta({});
      qc.invalidateQueries({ queryKey: ["teacher-exam", id] });
    },
  });

  const addMut = useMutation({
    mutationFn: () => runAdd({ data: { exam_id: id, question_ids: Array.from(selected) } }),
    onSuccess: (r) => {
      toast.success(`${r.added} questão(ões) adicionada(s)`);
      setSelected(new Set());
      setPickerOpen(false);
      qc.invalidateQueries({ queryKey: ["teacher-exam", id] });
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Falha ao adicionar"),
  });

  const removeMut = useMutation({
    mutationFn: (linkId: string) => runRemove({ data: { id: linkId } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["teacher-exam", id] });
    },
  });

  const reorderMut = useMutation({
    mutationFn: (ordered_ids: string[]) => runReorder({ data: { exam_id: id, ordered_ids } }),
  });

  const pointsMut = useMutation({
    mutationFn: (v: { id: string; points: number }) => runPoints({ data: v }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["teacher-exam", id] }),
  });

  const statusMut = useMutation({
    mutationFn: (status: "published" | "draft" | "archived") =>
      runStatus({ data: { id, status } }),
    onSuccess: () => {
      toast.success("Status atualizado");
      qc.invalidateQueries({ queryKey: ["teacher-exam", id] });
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Falha ao publicar"),
  });

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));
  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = items.findIndex((i) => i.id === active.id);
    const newIndex = items.findIndex((i) => i.id === over.id);
    const next = arrayMove(items, oldIndex, newIndex);
    qc.setQueryData(["teacher-exam", id], (prev: unknown) => {
      if (!prev || typeof prev !== "object") return prev;
      return { ...(prev as object), items: next };
    });
    reorderMut.mutate(next.map((it) => it.id));
  };

  const courses = picker.data?.courses ?? [];
  const lessons = (picker.data?.lessons ?? []).filter(
    (l) => !filters.course_id || l.course_id === filters.course_id,
  );

  if (detail.isLoading) {
    return (
      <div className="p-10 flex items-center justify-center text-white/40">
        <Loader2 className="w-5 h-5 animate-spin" />
      </div>
    );
  }
  if (!exam) {
    return <div className="p-10 text-white/50">Simulado não encontrado.</div>;
  }

  return (
    <div className="p-6 md:p-8 space-y-6">
      <div className="flex items-center gap-2 text-xs text-white/40">
        <Link to="/dashboard-professor/simulados" className="inline-flex items-center gap-1 hover:text-white">
          <ArrowLeft className="w-3.5 h-3.5" /> Simulados
        </Link>
      </div>

      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex-1 min-w-0 space-y-2">
          <input
            value={currentTitle}
            onChange={(ev) => setMeta((m) => ({ ...m, title: ev.target.value }))}
            className="text-2xl md:text-3xl font-display font-bold bg-transparent w-full outline-none focus:bg-white/[0.03] rounded px-1 -mx-1"
          />
          <div className="flex items-center gap-4 text-sm text-white/50 flex-wrap">
            <label className="inline-flex items-center gap-2">
              Duração:
              <input
                type="number"
                min={1}
                max={600}
                value={currentDuration}
                onChange={(ev) => setMeta((m) => ({ ...m, duration_minutes: Number(ev.target.value) }))}
                className="w-20 h-8 rounded-md bg-white/5 border border-white/10 px-2 text-sm"
              />
              min
            </label>
            <span>· {items.length} questões</span>
            <span>· {totalPoints.toFixed(1)} pontos</span>
            <span className="text-[10px] px-2 py-0.5 rounded border border-white/10 bg-white/5 uppercase font-bold tracking-wider">
              {exam.status}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => saveMut.mutate()}
            disabled={!Object.keys(meta).length || saveMut.isPending}
            className="inline-flex items-center gap-2 px-3 h-9 rounded-lg bg-white/5 border border-white/10 text-sm hover:bg-white/10 disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" /> Salvar
          </button>
          {exam.status !== "published" ? (
            <button
              onClick={() => statusMut.mutate("published")}
              className="inline-flex items-center gap-2 px-3 h-9 rounded-lg bg-emerald-500 text-black text-sm font-semibold hover:bg-emerald-400"
            >
              <Rocket className="w-3.5 h-3.5" /> Publicar
            </button>
          ) : (
            <button
              onClick={() => statusMut.mutate("draft")}
              className="inline-flex items-center gap-2 px-3 h-9 rounded-lg bg-white/5 border border-white/10 text-sm hover:bg-white/10"
            >
              Despublicar
            </button>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-white/5 bg-white/[0.02] overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
          <div className="text-sm font-semibold">Questões do simulado</div>
          <button
            onClick={() => setPickerOpen(true)}
            className="inline-flex items-center gap-2 px-3 h-8 rounded-lg bg-emerald-500 text-black text-xs font-semibold hover:bg-emerald-400"
          >
            <Plus className="w-3.5 h-3.5" /> Adicionar do banco
          </button>
        </div>

        {items.length === 0 ? (
          <div className="p-12 text-center text-white/50">
            <p>Nenhuma questão ainda.</p>
            <p className="text-xs text-white/40 mt-1">Adicione questões do seu banco para começar a montar o simulado.</p>
          </div>
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
              <div className="divide-y divide-white/5">
                {items.map((it, idx) => (
                  <QuestionRow
                    key={it.id}
                    index={idx + 1}
                    item={it}
                    onRemove={() => removeMut.mutate(it.id)}
                    onPoints={(pts) => pointsMut.mutate({ id: it.id, points: pts })}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        )}
      </div>

      {pickerOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 grid place-items-center p-4" onClick={() => setPickerOpen(false)}>
          <div
            className="w-full max-w-3xl max-h-[85vh] rounded-2xl bg-[#0B1410] border border-white/10 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
              <div>
                <h2 className="text-lg font-semibold">Banco de questões</h2>
                <p className="text-xs text-white/40">Escolha questões para adicionar ao simulado</p>
              </div>
              <button onClick={() => setPickerOpen(false)} className="p-2 rounded-md hover:bg-white/5">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-5 py-3 border-b border-white/5 grid gap-2 md:grid-cols-4">
              <div className="relative md:col-span-2">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
                <input
                  placeholder="Buscar enunciado…"
                  value={filters.search}
                  onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
                  className="w-full h-9 pl-9 pr-3 rounded-lg bg-white/5 border border-white/10 text-sm outline-none focus:border-emerald-400/40"
                />
              </div>
              <select
                value={filters.difficulty}
                onChange={(e) => setFilters((f) => ({ ...f, difficulty: e.target.value as typeof f.difficulty }))}
                className="h-9 rounded-lg bg-white/5 border border-white/10 px-2 text-sm"
              >
                <option value="all">Todas dificuldades</option>
                <option value="facil">Fácil</option>
                <option value="media">Média</option>
                <option value="dificil">Difícil</option>
              </select>
              <select
                value={filters.course_id}
                onChange={(e) => setFilters((f) => ({ ...f, course_id: e.target.value, lesson_id: "" }))}
                className="h-9 rounded-lg bg-white/5 border border-white/10 px-2 text-sm"
              >
                <option value="">Todos cursos</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>{c.title}</option>
                ))}
              </select>
              <select
                value={filters.lesson_id}
                onChange={(e) => setFilters((f) => ({ ...f, lesson_id: e.target.value }))}
                disabled={!filters.course_id}
                className="h-9 rounded-lg bg-white/5 border border-white/10 px-2 text-sm md:col-span-2"
              >
                <option value="">Todas aulas</option>
                {lessons.map((l) => (
                  <option key={l.id} value={l.id}>{l.title}</option>
                ))}
              </select>
              <label className="inline-flex items-center gap-2 text-xs text-white/60 md:col-span-2">
                <input
                  type="checkbox"
                  checked={filters.only_published}
                  onChange={(e) => setFilters((f) => ({ ...f, only_published: e.target.checked }))}
                />
                Apenas publicadas
              </label>
            </div>

            <div className="flex-1 overflow-y-auto p-3">
              {avail.isLoading ? (
                <div className="p-10 flex justify-center text-white/40"><Loader2 className="w-5 h-5 animate-spin" /></div>
              ) : (avail.data?.questions?.length ?? 0) === 0 ? (
                <div className="p-10 text-center text-white/40 text-sm">Nenhuma questão encontrada.</div>
              ) : (
                <div className="space-y-2">
                  {avail.data!.questions.map((q) => {
                    const disabled = q.already_added;
                    const isSel = selected.has(q.id);
                    return (
                      <button
                        key={q.id}
                        disabled={disabled}
                        onClick={() =>
                          setSelected((s) => {
                            const next = new Set(s);
                            next.has(q.id) ? next.delete(q.id) : next.add(q.id);
                            return next;
                          })
                        }
                        className={`w-full text-left p-3 rounded-lg border transition ${
                          disabled
                            ? "bg-white/[0.02] border-white/5 opacity-50 cursor-not-allowed"
                            : isSel
                              ? "bg-emerald-500/10 border-emerald-400/40"
                              : "bg-white/[0.02] border-white/5 hover:border-white/20"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div className={`w-4 h-4 mt-1 rounded border grid place-items-center shrink-0 ${
                            isSel ? "bg-emerald-500 border-emerald-500" : "border-white/20"
                          }`}>
                            {isSel && <CheckCircle2 className="w-3 h-3 text-black" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-sm line-clamp-2">{q.statement}</div>
                            <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[10px]">
                              <span className={`px-1.5 py-0.5 rounded border font-bold uppercase tracking-wider ${DIFF_STYLE[q.difficulty] ?? ""}`}>
                                {q.difficulty}
                              </span>
                              {q.subject && <span className="text-white/40">· {q.subject}</span>}
                              {q.topic && <span className="text-white/40">· {q.topic}</span>}
                              {disabled && <span className="text-emerald-300">· já adicionada</span>}
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between px-5 py-3 border-t border-white/5">
              <div className="text-xs text-white/50">{selected.size} selecionada(s)</div>
              <div className="flex gap-2">
                <button onClick={() => setPickerOpen(false)} className="px-3 h-9 rounded-lg text-sm text-white/60 hover:text-white">
                  Cancelar
                </button>
                <button
                  onClick={() => addMut.mutate()}
                  disabled={selected.size === 0 || addMut.isPending}
                  className="inline-flex items-center gap-2 px-4 h-9 rounded-lg bg-emerald-500 text-black text-sm font-semibold disabled:opacity-50"
                >
                  {addMut.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Adicionar {selected.size > 0 && `(${selected.size})`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function QuestionRow({
  index, item, onRemove, onPoints,
}: {
  index: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  item: any;
  onRemove: () => void;
  onPoints: (pts: number) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };
  const q = item.teacher_questions;
  const [pts, setPts] = useState<string>(String(item.points ?? 1));

  return (
    <div ref={setNodeRef} style={style} className="flex items-start gap-3 p-4 hover:bg-white/[0.02]">
      <button {...attributes} {...listeners} className="cursor-grab active:cursor-grabbing p-1 text-white/30 hover:text-white/60 mt-0.5">
        <GripVertical className="w-4 h-4" />
      </button>
      <div className="text-xs font-mono text-white/40 w-6 pt-1">{String(index).padStart(2, "0")}</div>
      <div className="flex-1 min-w-0">
        <div className="text-sm line-clamp-2">{q?.statement ?? "(questão removida)"}</div>
        <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[10px]">
          {q?.difficulty && (
            <span className={`px-1.5 py-0.5 rounded border font-bold uppercase tracking-wider ${DIFF_STYLE[q.difficulty] ?? ""}`}>
              {q.difficulty}
            </span>
          )}
          {q?.subject && <span className="text-white/40">{q.subject}</span>}
          {q?.topic && <span className="text-white/40">· {q.topic}</span>}
          {q?.status && q.status !== "published" && (
            <span className="text-amber-300">· {q.status}</span>
          )}
        </div>
      </div>
      <label className="flex items-center gap-1.5 text-xs text-white/50 shrink-0">
        <input
          type="number"
          min={0}
          max={100}
          step={0.5}
          value={pts}
          onChange={(e) => setPts(e.target.value)}
          onBlur={() => {
            const n = Number(pts);
            if (!Number.isNaN(n) && n !== Number(item.points)) onPoints(n);
          }}
          className="w-16 h-8 rounded-md bg-white/5 border border-white/10 px-2 text-sm text-center"
        />
        pts
      </label>
      <button
        onClick={onRemove}
        className="p-2 rounded-lg text-white/40 hover:text-rose-300 hover:bg-rose-500/10 shrink-0"
        aria-label="Remover"
      >
        <Trash2 className="w-4 h-4" />
      </button>
    </div>
  );
}
