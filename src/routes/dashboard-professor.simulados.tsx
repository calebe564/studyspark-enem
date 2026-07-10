import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { FileText, Plus, Trash2, Archive, Rocket, Clock, ChevronRight, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { RoleGuard } from "@/components/RoleGuard";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";
import {
  listMyExams, createExam, deleteExam, setExamStatus,
} from "@/lib/teacher-exams.functions";
import { listMyCoursesForPicker } from "@/lib/teacher-questions.functions";

export const Route = createFileRoute("/dashboard-professor/simulados")({
  component: Page,
  head: () => ({ meta: [{ title: "Simulados · PROVAZ" }, { name: "robots", content: "noindex,nofollow" }] }),
});

const STATUS_STYLE: Record<string, string> = {
  draft: "bg-white/5 text-white/60 border-white/10",
  published: "bg-emerald-500/10 text-emerald-300 border-emerald-400/20",
  archived: "bg-white/5 text-white/40 border-white/10",
};
const STATUS_LABEL: Record<string, string> = { draft: "Rascunho", published: "Publicado", archived: "Arquivado" };

function Page() {
  return (
    <RoleGuard allow={["super_admin", "admin", "teacher"]}>
      <TeacherLayout>
        <SimuladosView />
      </TeacherLayout>
    </RoleGuard>
  );
}

function SimuladosView() {
  const qc = useQueryClient();
  const fetchList = useServerFn(listMyExams);
  const fetchPicker = useServerFn(listMyCoursesForPicker);
  const runCreate = useServerFn(createExam);
  const runDelete = useServerFn(deleteExam);
  const runStatus = useServerFn(setExamStatus);

  const list = useQuery({ queryKey: ["teacher-exams"], queryFn: () => fetchList() });
  const picker = useQuery({ queryKey: ["teacher-exam-picker"], queryFn: () => fetchPicker() });

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: "", description: "", course_id: "", lesson_id: "", duration_minutes: 60 });

  const createMut = useMutation({
    mutationFn: () =>
      runCreate({
        data: {
          title: form.title,
          description: form.description || undefined,
          course_id: form.course_id || null,
          lesson_id: form.lesson_id || null,
          duration_minutes: Number(form.duration_minutes) || 60,
        },
      }),
    onSuccess: () => {
      toast.success("Simulado criado");
      setOpen(false);
      setForm({ title: "", description: "", course_id: "", lesson_id: "", duration_minutes: 60 });
      qc.invalidateQueries({ queryKey: ["teacher-exams"] });
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Falha ao criar"),
  });

  const delMut = useMutation({
    mutationFn: (id: string) => runDelete({ data: { id } }),
    onSuccess: () => {
      toast.success("Simulado excluído");
      qc.invalidateQueries({ queryKey: ["teacher-exams"] });
    },
  });

  const statusMut = useMutation({
    mutationFn: (v: { id: string; status: "draft" | "published" | "archived" }) =>
      runStatus({ data: v }),
    onSuccess: () => {
      toast.success("Status atualizado");
      qc.invalidateQueries({ queryKey: ["teacher-exams"] });
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Falha ao publicar"),
  });

  const exams = list.data?.exams ?? [];
  const courses = picker.data?.courses ?? [];
  const lessons = (picker.data?.lessons ?? []).filter((l) => !form.course_id || l.course_id === form.course_id);

  return (
    <div className="p-6 md:p-8 space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="text-[10px] tracking-[0.25em] text-white/40 font-bold mb-1">AVALIAÇÃO</div>
          <h1 className="text-2xl md:text-3xl font-display font-bold flex items-center gap-3">
            <FileText className="w-7 h-7 text-emerald-300" /> Simulados
          </h1>
          <p className="text-sm text-white/50 mt-1 max-w-2xl">
            Monte simulados a partir do banco de questões, escolha curso/aula, defina duração e publique para seus alunos.
          </p>
        </div>
        <button
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 px-4 h-10 rounded-lg bg-emerald-500 text-black font-semibold text-sm hover:bg-emerald-400 transition"
        >
          <Plus className="w-4 h-4" /> Novo simulado
        </button>
      </div>

      {list.isLoading ? (
        <div className="p-10 flex items-center justify-center text-white/40">
          <Loader2 className="w-5 h-5 animate-spin" />
        </div>
      ) : exams.length === 0 ? (
        <div className="border border-dashed border-white/10 rounded-2xl p-12 text-center bg-white/[0.02]">
          <FileText className="w-10 h-10 text-white/30 mx-auto mb-3" />
          <div className="text-white/70 font-medium">Nenhum simulado ainda</div>
          <div className="text-sm text-white/40 mt-1">Clique em "Novo simulado" para começar a montar a partir do seu banco de questões.</div>
        </div>
      ) : (
        <div className="grid gap-3">
          {exams.map((e) => {
            const courseTitle = courses.find((c) => c.id === e.course_id)?.title;
            return (
              <div
                key={e.id}
                className="group flex items-center gap-4 p-4 rounded-xl bg-white/[0.03] border border-white/5 hover:border-emerald-400/20 transition"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="font-semibold truncate">{e.title}</div>
                    <span className={`text-[10px] px-2 py-0.5 rounded border font-bold uppercase tracking-wider ${STATUS_STYLE[e.status] ?? ""}`}>
                      {STATUS_LABEL[e.status] ?? e.status}
                    </span>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-white/50 mt-1">
                    <span className="inline-flex items-center gap-1"><FileText className="w-3 h-3" /> {e.question_count} questões</span>
                    <span className="inline-flex items-center gap-1"><Clock className="w-3 h-3" /> {e.duration_minutes} min</span>
                    {courseTitle && <span className="truncate">📚 {courseTitle}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {e.status !== "published" ? (
                    <button
                      onClick={() => statusMut.mutate({ id: e.id, status: "published" })}
                      className="text-xs px-3 h-8 rounded-lg bg-emerald-500/10 text-emerald-300 border border-emerald-400/20 hover:bg-emerald-500/20 inline-flex items-center gap-1.5"
                    >
                      <Rocket className="w-3.5 h-3.5" /> Publicar
                    </button>
                  ) : (
                    <button
                      onClick={() => statusMut.mutate({ id: e.id, status: "archived" })}
                      className="text-xs px-3 h-8 rounded-lg bg-white/5 text-white/60 border border-white/10 hover:bg-white/10 inline-flex items-center gap-1.5"
                    >
                      <Archive className="w-3.5 h-3.5" /> Arquivar
                    </button>
                  )}
                  <button
                    onClick={() => {
                      if (confirm("Excluir este simulado?")) delMut.mutate(e.id);
                    }}
                    className="p-2 rounded-lg text-white/40 hover:text-rose-300 hover:bg-rose-500/10"
                    aria-label="Excluir"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <Link
                    to="/dashboard-professor/simulados/$id"
                    params={{ id: e.id }}
                    className="text-xs px-3 h-8 rounded-lg bg-white text-black font-semibold hover:bg-white/90 inline-flex items-center gap-1"
                  >
                    Montar <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-50 bg-black/70 grid place-items-center p-4" onClick={() => setOpen(false)}>
          <div
            className="w-full max-w-lg rounded-2xl bg-[#0B1410] border border-white/10 p-6 space-y-4"
            onClick={(ev) => ev.stopPropagation()}
          >
            <h2 className="text-lg font-semibold">Novo simulado</h2>
            <div className="space-y-3">
              <Field label="Título">
                <input
                  autoFocus
                  value={form.title}
                  onChange={(ev) => setForm({ ...form, title: ev.target.value })}
                  placeholder="Ex: Simulado ENEM · Semana 3"
                  className="w-full h-10 rounded-lg bg-white/5 border border-white/10 px-3 text-sm outline-none focus:border-emerald-400/40"
                />
              </Field>
              <Field label="Descrição (opcional)">
                <textarea
                  value={form.description}
                  onChange={(ev) => setForm({ ...form, description: ev.target.value })}
                  rows={2}
                  className="w-full rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-sm outline-none focus:border-emerald-400/40 resize-none"
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Curso (opcional)">
                  <select
                    value={form.course_id}
                    onChange={(ev) => setForm({ ...form, course_id: ev.target.value, lesson_id: "" })}
                    className="w-full h-10 rounded-lg bg-white/5 border border-white/10 px-2 text-sm"
                  >
                    <option value="">Todos</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>{c.title}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Aula (opcional)">
                  <select
                    value={form.lesson_id}
                    onChange={(ev) => setForm({ ...form, lesson_id: ev.target.value })}
                    className="w-full h-10 rounded-lg bg-white/5 border border-white/10 px-2 text-sm"
                    disabled={!form.course_id}
                  >
                    <option value="">Todas</option>
                    {lessons.map((l) => (
                      <option key={l.id} value={l.id}>{l.title}</option>
                    ))}
                  </select>
                </Field>
              </div>
              <Field label="Duração (minutos)">
                <input
                  type="number"
                  min={1}
                  max={600}
                  value={form.duration_minutes}
                  onChange={(ev) => setForm({ ...form, duration_minutes: Number(ev.target.value) })}
                  className="w-full h-10 rounded-lg bg-white/5 border border-white/10 px-3 text-sm"
                />
              </Field>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setOpen(false)} className="px-3 h-9 rounded-lg text-sm text-white/60 hover:text-white">Cancelar</button>
              <button
                onClick={() => createMut.mutate()}
                disabled={!form.title.trim() || createMut.isPending}
                className="inline-flex items-center gap-2 px-4 h-9 rounded-lg bg-emerald-500 text-black text-sm font-semibold disabled:opacity-50"
              >
                {createMut.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Criar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="text-[11px] uppercase tracking-wider text-white/40 font-bold mb-1">{label}</div>
      {children}
    </label>
  );
}
