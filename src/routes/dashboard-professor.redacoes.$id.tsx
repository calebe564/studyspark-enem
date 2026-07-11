import { useState, useEffect } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, PenSquare, Loader2, Save, Send, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { RoleGuard } from "@/components/RoleGuard";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";
import { getPrompt, correctSubmission } from "@/lib/teacher-essays.functions";

export const Route = createFileRoute("/dashboard-professor/redacoes/$id")({
  component: Page,
  head: () => ({ meta: [{ title: "Correção · PROVAZ" }, { name: "robots", content: "noindex,nofollow" }] }),
});

function Page() {
  const { id } = Route.useParams();
  return (
    <RoleGuard allow={["super_admin", "admin", "teacher"]}>
      <TeacherLayout>
        <CorrectionView id={id} />
      </TeacherLayout>
    </RoleGuard>
  );
}

type Submission = {
  id: string;
  student_id: string;
  content: string;
  word_count: number;
  status: string;
  submitted_at: string | null;
  c1_score: number | null;
  c2_score: number | null;
  c3_score: number | null;
  c4_score: number | null;
  c5_score: number | null;
  total_score: number | null;
  general_comment: string | null;
  next_steps: string | null;
};

const COMPETENCIAS = [
  { key: "c1_score", label: "C1 · Norma culta" },
  { key: "c2_score", label: "C2 · Compreensão" },
  { key: "c3_score", label: "C3 · Argumentação" },
  { key: "c4_score", label: "C4 · Coesão" },
  { key: "c5_score", label: "C5 · Proposta" },
] as const;

type CorrectPayload = {
  submission_id: string;
  c1_score: number; c2_score: number; c3_score: number; c4_score: number; c5_score: number;
  general_comment: string | null; next_steps: string | null;
  annotations: never[]; release: boolean;
};

function CorrectionView({ id }: { id: string }) {
  const qc = useQueryClient();
  const fetchPrompt = useServerFn(getPrompt);
  const runCorrect = useServerFn(correctSubmission);

  const q = useQuery({ queryKey: ["essay-prompt", id], queryFn: () => fetchPrompt({ data: { id } }) });

  const prompt = q.data?.prompt;
  const subs = (q.data?.submissions ?? []) as Submission[];
  const [activeId, setActiveId] = useState<string | null>(null);
  const active = subs.find((s) => s.id === activeId) ?? subs[0] ?? null;

  useEffect(() => {
    if (!activeId && subs[0]) setActiveId(subs[0].id);
  }, [subs, activeId]);

  const correctMut = useMutation({
    mutationFn: (payload: CorrectPayload) => runCorrect({ data: payload }),
    onSuccess: () => {
      toast.success("Correção salva");
      qc.invalidateQueries({ queryKey: ["essay-prompt", id] });
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Falha ao salvar"),
  });

  if (q.isLoading) {
    return <div className="p-10 flex items-center justify-center text-white/40"><Loader2 className="w-5 h-5 animate-spin" /></div>;
  }
  if (!prompt) {
    return <div className="p-10 text-white/60">Proposta não encontrada.</div>;
  }

  return (
    <div className="p-6 md:p-8 space-y-6">
      <div className="flex items-center gap-3 text-sm text-white/50">
        <Link to="/dashboard-professor/redacoes" className="inline-flex items-center gap-1 hover:text-white">
          <ArrowLeft className="w-4 h-4" /> Redações
        </Link>
        <span>/</span>
        <span className="text-white/80 truncate">{prompt.title}</span>
      </div>

      <div className="rounded-2xl bg-white/[0.03] border border-white/5 p-5">
        <div className="text-[10px] tracking-[0.25em] text-rose-300 font-bold mb-1">TEMA</div>
        <h1 className="text-xl font-display font-bold flex items-center gap-2">
          <PenSquare className="w-5 h-5 text-rose-300" /> {prompt.title}
        </h1>
        <p className="text-sm text-white/70 mt-2">{prompt.theme}</p>
        {prompt.motivational_text && (
          <div className="mt-3 text-xs text-white/50 whitespace-pre-wrap border-l-2 border-white/10 pl-3">
            {prompt.motivational_text}
          </div>
        )}
      </div>

      {subs.length === 0 ? (
        <div className="border border-dashed border-white/10 rounded-2xl p-12 text-center bg-white/[0.02]">
          <div className="text-white/60">Nenhuma redação enviada ainda.</div>
        </div>
      ) : (
        <div className="grid grid-cols-12 gap-4">
          <aside className="col-span-12 lg:col-span-3 space-y-1.5">
            <div className="text-[10px] uppercase tracking-wider text-white/40 font-bold mb-2 px-2">Envios ({subs.length})</div>
            {subs.map((s) => (
              <button
                key={s.id}
                onClick={() => setActiveId(s.id)}
                className={`w-full text-left px-3 py-2 rounded-lg text-sm border transition ${
                  active?.id === s.id
                    ? "bg-rose-500/10 border-rose-400/30 text-white"
                    : "bg-white/[0.02] border-white/5 text-white/70 hover:bg-white/[0.05]"
                }`}
              >
                <div className="font-medium truncate">Aluno #{s.student_id.slice(0, 6)}</div>
                <div className="flex items-center justify-between text-[11px] text-white/40 mt-0.5">
                  <span>{s.word_count} palavras</span>
                  {s.total_score != null ? (
                    <span className="text-emerald-300 font-bold">{s.total_score}</span>
                  ) : (
                    <span className="text-amber-300">Pendente</span>
                  )}
                </div>
              </button>
            ))}
          </aside>

          {active && <CorrectionPanel key={active.id} submission={active} onSubmit={(p) => correctMut.mutate(p)} pending={correctMut.isPending} />}
        </div>
      )}
    </div>
  );
}

function CorrectionPanel({
  submission, onSubmit, pending,
}: {
  submission: Submission;
  onSubmit: (p: {
    submission_id: string;
    c1_score: number; c2_score: number; c3_score: number; c4_score: number; c5_score: number;
    general_comment: string | null; next_steps: string | null;
    annotations: never[]; release: boolean;
  }) => void;
  pending: boolean;
}) {
  const [scores, setScores] = useState({
    c1_score: submission.c1_score ?? 0,
    c2_score: submission.c2_score ?? 0,
    c3_score: submission.c3_score ?? 0,
    c4_score: submission.c4_score ?? 0,
    c5_score: submission.c5_score ?? 0,
  });
  const [comment, setComment] = useState(submission.general_comment ?? "");
  const [nextSteps, setNextSteps] = useState(submission.next_steps ?? "");

  const total = scores.c1_score + scores.c2_score + scores.c3_score + scores.c4_score + scores.c5_score;

  const build = (release: boolean) => ({
    submission_id: submission.id,
    ...scores,
    general_comment: comment || null,
    next_steps: nextSteps || null,
    annotations: [] as never[],
    release,
  });

  return (
    <>
      <section className="col-span-12 lg:col-span-5 rounded-2xl bg-white/[0.03] border border-white/5 p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="text-[10px] uppercase tracking-wider text-white/40 font-bold">Redação do aluno</div>
          <div className="text-xs text-white/50">{submission.word_count} palavras</div>
        </div>
        <div className="text-sm text-white/85 whitespace-pre-wrap leading-relaxed max-h-[60vh] overflow-y-auto pr-2">
          {submission.content}
        </div>
      </section>

      <section className="col-span-12 lg:col-span-4 space-y-4">
        <div className="rounded-2xl bg-white/[0.03] border border-white/5 p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="text-[10px] uppercase tracking-wider text-white/40 font-bold">Competências</div>
            <div className="text-2xl font-display font-bold text-rose-300">{total}<span className="text-xs text-white/40">/1000</span></div>
          </div>
          <div className="space-y-3">
            {COMPETENCIAS.map((c) => (
              <div key={c.key}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-white/70">{c.label}</span>
                  <span className="text-white/50">{scores[c.key]}/200</span>
                </div>
                <input
                  type="range" min={0} max={200} step={40}
                  value={scores[c.key]}
                  onChange={(ev) => setScores({ ...scores, [c.key]: Number(ev.target.value) })}
                  className="w-full accent-rose-500"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-white/[0.03] border border-white/5 p-5 space-y-3">
          <label className="block">
            <div className="text-[10px] uppercase tracking-wider text-white/40 font-bold mb-1">Comentário geral</div>
            <textarea value={comment} onChange={(ev) => setComment(ev.target.value)} rows={4}
              className="w-full rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-sm outline-none focus:border-rose-400/40 resize-none" />
          </label>
          <label className="block">
            <div className="text-[10px] uppercase tracking-wider text-white/40 font-bold mb-1">Próximos passos</div>
            <textarea value={nextSteps} onChange={(ev) => setNextSteps(ev.target.value)} rows={3}
              className="w-full rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-sm outline-none focus:border-rose-400/40 resize-none" />
          </label>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => onSubmit(build(false))}
            disabled={pending}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 h-10 rounded-lg bg-white/5 border border-white/10 text-sm hover:bg-white/10 disabled:opacity-50"
          >
            {pending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Salvar rascunho
          </button>
          <button
            onClick={() => onSubmit(build(true))}
            disabled={pending}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 h-10 rounded-lg bg-rose-500 text-white font-semibold text-sm hover:bg-rose-400 disabled:opacity-50"
          >
            {pending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Devolver ao aluno
          </button>
        </div>

        {submission.status === "devolvida" && (
          <div className="text-xs text-emerald-300 inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" /> Já devolvida ao aluno
          </div>
        )}
      </section>
    </>
  );
}
