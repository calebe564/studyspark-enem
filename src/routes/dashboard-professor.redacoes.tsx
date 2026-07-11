import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { PenSquare, Plus, Trash2, Archive, Rocket, Loader2, ChevronRight, FileText, Users } from "lucide-react";
import { toast } from "sonner";
import { RoleGuard } from "@/components/RoleGuard";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";
import {
  listMyPrompts, createPrompt, deletePrompt, updatePrompt,
} from "@/lib/teacher-essays.functions";
import { listMyCoursesForPicker } from "@/lib/teacher-questions.functions";

export const Route = createFileRoute("/dashboard-professor/redacoes")({
  component: Page,
  head: () => ({ meta: [{ title: "Redações · PROVAZ" }, { name: "robots", content: "noindex,nofollow" }] }),
});

const STATUS_STYLE: Record<string, string> = {
  rascunho: "bg-white/5 text-white/60 border-white/10",
  publicado: "bg-rose-500/10 text-rose-300 border-rose-400/20",
  arquivado: "bg-white/5 text-white/40 border-white/10",
};
const STATUS_LABEL: Record<string, string> = { rascunho: "Rascunho", publicado: "Publicado", arquivado: "Arquivado" };

function Page() {
  return (
    <RoleGuard allow={["super_admin", "admin", "teacher"]}>
      <TeacherLayout>
        <RedacoesView />
      </TeacherLayout>
    </RoleGuard>
  );
}

function RedacoesView() {
  const qc = useQueryClient();
  const fetchList = useServerFn(listMyPrompts);
  const fetchPicker = useServerFn(listMyCoursesForPicker);
  const runCreate = useServerFn(createPrompt);
  const runDelete = useServerFn(deletePrompt);
  const runUpdate = useServerFn(updatePrompt);

  const list = useQuery({ queryKey: ["teacher-essay-prompts"], queryFn: () => fetchList() });
  const picker = useQuery({ queryKey: ["teacher-exam-picker"], queryFn: () => fetchPicker() });

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    title: "", theme: "", motivational_text: "", criteria: "",
    min_words: 150, max_words: 400, due_at: "", course_id: "", lesson_id: "",
  });

  const createMut = useMutation({
    mutationFn: () => runCreate({
      data: {
        title: form.title,
        theme: form.theme,
        motivational_text: form.motivational_text || null,
        criteria: form.criteria || null,
        min_words: Number(form.min_words) || 150,
        max_words: Number(form.max_words) || 400,
        due_at: form.due_at ? new Date(form.due_at).toISOString() : null,
        course_id: form.course_id || null,
        lesson_id: form.lesson_id || null,
      },
    }),
    onSuccess: () => {
      toast.success("Proposta criada");
      setOpen(false);
      setForm({ title: "", theme: "", motivational_text: "", criteria: "", min_words: 150, max_words: 400, due_at: "", course_id: "", lesson_id: "" });
      qc.invalidateQueries({ queryKey: ["teacher-essay-prompts"] });
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Falha ao criar"),
  });

  const delMut = useMutation({
    mutationFn: (id: string) => runDelete({ data: { id } }),
    onSuccess: () => { toast.success("Excluída"); qc.invalidateQueries({ queryKey: ["teacher-essay-prompts"] }); },
  });

  const statusMut = useMutation({
    mutationFn: (v: { id: string; status: "rascunho" | "publicado" | "arquivado" }) => runUpdate({ data: v }),
    onSuccess: () => { toast.success("Status atualizado"); qc.invalidateQueries({ queryKey: ["teacher-essay-prompts"] }); },
  });

  const prompts = list.data?.prompts ?? [];
  const courses = picker.data?.courses ?? [];
  const lessons = (picker.data?.lessons ?? []).filter((l) => !form.course_id || l.course_id === form.course_id);

  return (
    <div className="p-6 md:p-8 space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="text-[10px] tracking-[0.25em] text-white/40 font-bold mb-1">AVALIAÇÃO</div>
          <h1 className="text-2xl md:text-3xl font-display font-bold flex items-center gap-3">
            <PenSquare className="w-7 h-7 text-rose-300" /> Redações
          </h1>
          <p className="text-sm text-white/50 mt-1 max-w-2xl">
            Proponha temas, receba redações dos alunos e corrija com as cinco competências do ENEM.
          </p>
        </div>
        <button
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 px-4 h-10 rounded-lg bg-rose-500 text-white font-semibold text-sm hover:bg-rose-400 transition"
        >
          <Plus className="w-4 h-4" /> Nova proposta
        </button>
      </div>

      {list.isLoading ? (
        <div className="p-10 flex items-center justify-center text-white/40">
          <Loader2 className="w-5 h-5 animate-spin" />
        </div>
      ) : prompts.length === 0 ? (
        <div className="border border-dashed border-white/10 rounded-2xl p-12 text-center bg-white/[0.02]">
          <PenSquare className="w-10 h-10 text-white/30 mx-auto mb-3" />
          <div className="text-white/70 font-medium">Nenhuma proposta ainda</div>
          <div className="text-sm text-white/40 mt-1">Crie um tema com texto motivador para que seus alunos possam enviar redações.</div>
        </div>
      ) : (
        <div className="grid gap-3">
          {prompts.map((p) => (
            <div key={p.id} className="group flex items-center gap-4 p-4 rounded-xl bg-white/[0.03] border border-white/5 hover:border-rose-400/20 transition">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="font-semibold truncate">{p.title}</div>
                  <span className={`text-[10px] px-2 py-0.5 rounded border font-bold uppercase tracking-wider ${STATUS_STYLE[p.status] ?? ""}`}>
                    {STATUS_LABEL[p.status] ?? p.status}
                  </span>
                </div>
                <div className="text-xs text-white/50 mt-1 truncate">{p.theme}</div>
                <div className="flex items-center gap-4 text-xs text-white/40 mt-2">
                  <span className="inline-flex items-center gap-1"><FileText className="w-3 h-3" /> {p.min_words}-{p.max_words} palavras</span>
                  <span className="inline-flex items-center gap-1"><Users className="w-3 h-3" /> {p.stats.total} envios</span>
                  {p.stats.pending > 0 && <span className="text-amber-300">⏳ {p.stats.pending} pendentes</span>}
                  {p.stats.corrected > 0 && <span className="text-emerald-300">✓ {p.stats.corrected} corrigidas</span>}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {p.status !== "publicado" ? (
                  <button
                    onClick={() => statusMut.mutate({ id: p.id, status: "publicado" })}
                    className="text-xs px-3 h-8 rounded-lg bg-rose-500/10 text-rose-300 border border-rose-400/20 hover:bg-rose-500/20 inline-flex items-center gap-1.5"
                  >
                    <Rocket className="w-3.5 h-3.5" /> Publicar
                  </button>
                ) : (
                  <button
                    onClick={() => statusMut.mutate({ id: p.id, status: "arquivado" })}
                    className="text-xs px-3 h-8 rounded-lg bg-white/5 text-white/60 border border-white/10 hover:bg-white/10 inline-flex items-center gap-1.5"
                  >
                    <Archive className="w-3.5 h-3.5" /> Arquivar
                  </button>
                )}
                <button
                  onClick={() => { if (confirm("Excluir esta proposta?")) delMut.mutate(p.id); }}
                  className="p-2 rounded-lg text-white/40 hover:text-rose-300 hover:bg-rose-500/10"
                  aria-label="Excluir"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <Link
                  to="/dashboard-professor/redacoes/$id"
                  params={{ id: p.id }}
                  className="text-xs px-3 h-8 rounded-lg bg-white text-black font-semibold hover:bg-white/90 inline-flex items-center gap-1"
                >
                  Corrigir <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-50 bg-black/70 grid place-items-center p-4" onClick={() => setOpen(false)}>
          <div
            className="w-full max-w-2xl rounded-2xl bg-[#0F0B10] border border-white/10 p-6 space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(ev) => ev.stopPropagation()}
          >
            <h2 className="text-lg font-semibold">Nova proposta de redação</h2>
            <div className="space-y-3">
              <Field label="Título">
                <input
                  autoFocus
                  value={form.title}
                  onChange={(ev) => setForm({ ...form, title: ev.target.value })}
                  placeholder="Ex: Desafios da educação pública no Brasil"
                  className="w-full h-10 rounded-lg bg-white/5 border border-white/10 px-3 text-sm outline-none focus:border-rose-400/40"
                />
              </Field>
              <Field label="Tema">
                <textarea
                  value={form.theme}
                  onChange={(ev) => setForm({ ...form, theme: ev.target.value })}
                  rows={2}
                  placeholder="Frase-tema completa"
                  className="w-full rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-sm outline-none focus:border-rose-400/40 resize-none"
                />
              </Field>
              <Field label="Texto motivador (opcional)">
                <textarea
                  value={form.motivational_text}
                  onChange={(ev) => setForm({ ...form, motivational_text: ev.target.value })}
                  rows={4}
                  className="w-full rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-sm outline-none focus:border-rose-400/40 resize-none"
                />
              </Field>
              <Field label="Critérios / instruções (opcional)">
                <textarea
                  value={form.criteria}
                  onChange={(ev) => setForm({ ...form, criteria: ev.target.value })}
                  rows={2}
                  className="w-full rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-sm outline-none focus:border-rose-400/40 resize-none"
                />
              </Field>
              <div className="grid grid-cols-3 gap-3">
                <Field label="Mín. palavras">
                  <input type="number" min={50} value={form.min_words} onChange={(ev) => setForm({ ...form, min_words: Number(ev.target.value) })}
                    className="w-full h-10 rounded-lg bg-white/5 border border-white/10 px-3 text-sm" />
                </Field>
                <Field label="Máx. palavras">
                  <input type="number" min={50} value={form.max_words} onChange={(ev) => setForm({ ...form, max_words: Number(ev.target.value) })}
                    className="w-full h-10 rounded-lg bg-white/5 border border-white/10 px-3 text-sm" />
                </Field>
                <Field label="Prazo (opcional)">
                  <input type="datetime-local" value={form.due_at} onChange={(ev) => setForm({ ...form, due_at: ev.target.value })}
                    className="w-full h-10 rounded-lg bg-white/5 border border-white/10 px-2 text-sm" />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Curso (opcional)">
                  <select value={form.course_id} onChange={(ev) => setForm({ ...form, course_id: ev.target.value, lesson_id: "" })}
                    className="w-full h-10 rounded-lg bg-white/5 border border-white/10 px-2 text-sm">
                    <option value="">Todos</option>
                    {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                  </select>
                </Field>
                <Field label="Aula (opcional)">
                  <select value={form.lesson_id} onChange={(ev) => setForm({ ...form, lesson_id: ev.target.value })} disabled={!form.course_id}
                    className="w-full h-10 rounded-lg bg-white/5 border border-white/10 px-2 text-sm">
                    <option value="">Todas</option>
                    {lessons.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
                  </select>
                </Field>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setOpen(false)} className="px-3 h-9 rounded-lg text-sm text-white/60 hover:text-white">Cancelar</button>
              <button
                onClick={() => createMut.mutate()}
                disabled={!form.title.trim() || !form.theme.trim() || createMut.isPending}
                className="inline-flex items-center gap-2 px-4 h-9 rounded-lg bg-rose-500 text-white text-sm font-semibold disabled:opacity-50"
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
