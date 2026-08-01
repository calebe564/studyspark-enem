import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { motion } from "framer-motion";
import { Bot, Sparkles, ClipboardList, BookOpen, Wand2, Loader2, Check, Copy } from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { Card, Field, PageHeader, ActionButton, StatusBadge } from "@/components/core";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";
import {
  generateQuestions,
  saveGeneratedQuestions,
  generateLessonPlan,
  simplifyExplanation,
  type AIGeneratedQuestion,
} from "@/lib/teacher-ai.functions";
import { toast } from "sonner";

export const Route = createFileRoute("/dashboard-professor/ia")({
  component: Page,
  head: () => ({
    meta: [
      { title: "IA para professores · PROVAZ" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

type Tab = "questoes" | "plano" | "simplificar";

function Page() {
  const [tab, setTab] = useState<Tab>("questoes");

  return (
    <RoleGuard allow={["super_admin", "admin", "teacher"]}>
      <TeacherLayout>
        <div className="p-6 max-w-6xl mx-auto space-y-6">
          <PageHeader
            eyebrow="Ferramentas"
            title="IA para professores"
            description="Gere questões no padrão ENEM, planos de aula estruturados e explicações simplificadas."
            className="pb-4 mb-0"
          />

          <div className="flex flex-wrap gap-2">
            <TabButton active={tab === "questoes"} onClick={() => setTab("questoes")} icon={ClipboardList} label="Gerar questões" />
            <TabButton active={tab === "plano"} onClick={() => setTab("plano")} icon={BookOpen} label="Plano de aula" />
            <TabButton active={tab === "simplificar"} onClick={() => setTab("simplificar")} icon={Wand2} label="Simplificar explicação" />
          </div>

          {tab === "questoes" && <QuestionsTool />}
          {tab === "plano" && <LessonPlanTool />}
          {tab === "simplificar" && <SimplifyTool />}
        </div>
      </TeacherLayout>
    </RoleGuard>
  );
}

function TabButton({
  active, onClick, icon: Icon, label,
}: { active: boolean; onClick: () => void; icon: typeof Bot; label: string }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 px-3.5 h-9 rounded-lg text-sm transition-all border ${
        active
          ? "bg-primary/10 border-primary/30 text-foreground"
          : "bg-surface-muted/40 border-border text-muted-foreground hover:text-foreground hover:border-primary/30"
      }`}
    >
      <Icon className={`w-4 h-4 ${active ? "text-primary" : ""}`} />
      {label}
    </button>
  );
}

const inputCls =
  "w-full px-3 h-10 rounded-lg bg-surface-muted border border-border text-body-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none";
const textareaCls =
  "w-full px-3 py-2 rounded-lg bg-surface-muted border border-border text-body-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none min-h-[110px]";
const btnPrimary =
  "inline-flex items-center gap-2 px-4 h-10 rounded-lg bg-primary text-primary-foreground font-semibold text-body-sm shadow-sm hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed";

// -------------------- QUESTIONS --------------------

function QuestionsTool() {
  const gen = useServerFn(generateQuestions);
  const save = useServerFn(saveGeneratedQuestions);
  const [topic, setTopic] = useState("");
  const [subject, setSubject] = useState("");
  const [quantity, setQuantity] = useState(5);
  const [difficulty, setDifficulty] = useState<"facil" | "medio" | "dificil" | "mista">("mista");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [questions, setQuestions] = useState<AIGeneratedQuestion[]>([]);

  async function handleGenerate() {
    if (topic.trim().length < 3) return toast.error("Descreva o tópico.");
    setLoading(true);
    try {
      const r = await gen({ data: { topic, quantity, difficulty, subject: subject || undefined } });
      setQuestions(r.questions);
      if (!r.questions.length) toast.error("A IA não retornou questões.");
    } catch (e) {
      const msg = e instanceof Response ? await e.text() : (e as Error).message;
      toast.error(msg || "Falha ao gerar.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSave() {
    if (!questions.length) return;
    setSaving(true);
    try {
      const r = await save({
        data: {
          subject: subject || null,
          questions: questions.map((q) => ({
            statement: q.statement,
            choices: q.choices,
            explanation: q.explanation,
            difficulty: q.difficulty,
            tags: q.tags,
          })),
        },
      });
      toast.success(`${r.savedCount} questões salvas no banco.`);
    } catch (e) {
      const msg = e instanceof Response ? await e.text() : (e as Error).message;
      toast.error(msg || "Falha ao salvar.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card bodyClassName="space-y-4">
      <div className="grid md:grid-cols-2 gap-4">
        <Field label="Tópico ou tema"><input className={inputCls} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Ex.: Termoquímica — entalpia de reação" /></Field>
        <Field label="Matéria (opcional)"><input className={inputCls} value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Química" /></Field>
        <Field label="Quantidade">
          <input type="number" min={1} max={10} className={inputCls} value={quantity} onChange={(e) => setQuantity(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
        </Field>
        <Field label="Dificuldade">
          <select className={inputCls} value={difficulty} onChange={(e) => setDifficulty(e.target.value as never)}>
            <option value="mista">Mista</option>
            <option value="facil">Fácil</option>
            <option value="medio">Média</option>
            <option value="dificil">Difícil</option>
          </select>
        </Field>
      </div>

      <div className="flex flex-wrap gap-2">
        <button onClick={handleGenerate} disabled={loading} className={btnPrimary}>
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          Gerar questões
        </button>
        {questions.length > 0 && (
          <button onClick={handleSave} disabled={saving} className="inline-flex items-center gap-2 px-4 h-10 rounded-lg bg-surface-muted border border-border text-body-sm text-foreground hover:bg-surface-muted/70 disabled:opacity-50">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            Salvar todas no Banco
          </button>
        )}
      </div>

      {questions.length > 0 && (
        <div className="space-y-3 pt-2">
          {questions.map((q, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.03 }}
              className="rounded-xl border border-border bg-surface-muted/40 p-4 space-y-2"
            >
              <div className="flex items-center gap-2 text-[10px] font-bold tracking-[0.2em] text-muted-foreground">
                <span>QUESTÃO {i + 1}</span>
                <span className="px-1.5 py-0.5 rounded bg-surface-muted border border-border">{q.difficulty.toUpperCase()}</span>
              </div>
              <p className="text-body-sm text-foreground whitespace-pre-wrap">{q.statement}</p>
              <ol className="text-body-sm space-y-1 pl-1">
                {q.choices.map((c, j) => (
                  <li key={j} className={`flex gap-2 ${c.correct ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"}`}>
                    <span className="font-bold w-5">{String.fromCharCode(65 + j)})</span>
                    <span>{c.text}</span>
                    {c.correct && <Check className="w-3.5 h-3.5 shrink-0 mt-1" />}
                  </li>
                ))}
              </ol>
              {q.explanation && (
                <div className="text-body-xs text-muted-foreground border-t border-border pt-2">
                  <span className="text-foreground font-semibold">Gabarito comentado: </span>{q.explanation}
                </div>
              )}
            </motion.div>
          ))}
        </div>
      )}
    </Card>
  );
}

// -------------------- LESSON PLAN --------------------

type LessonPlan = {
  titulo: string;
  objetivos: string[];
  recursos: string[];
  etapas: { nome: string; minutos: number; descricao: string }[];
  atividade_pratica: string;
  tarefa_casa: string;
  avaliacao: string;
};

function LessonPlanTool() {
  const gen = useServerFn(generateLessonPlan);
  const [topic, setTopic] = useState("");
  const [duration, setDuration] = useState(50);
  const [audience, setAudience] = useState("");
  const [loading, setLoading] = useState(false);
  const [plan, setPlan] = useState<LessonPlan | null>(null);

  async function handleGenerate() {
    if (topic.trim().length < 3) return toast.error("Descreva o tópico.");
    setLoading(true);
    try {
      const r = await gen({ data: { topic, duration, audience: audience || undefined } });
      setPlan(r.plan as LessonPlan);
    } catch (e) {
      const msg = e instanceof Response ? await e.text() : (e as Error).message;
      toast.error(msg || "Falha ao gerar.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card bodyClassName="space-y-4">
      <div className="grid md:grid-cols-3 gap-4">
        <div className="md:col-span-2"><Field label="Tópico da aula"><input className={inputCls} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Ex.: Função quadrática e vértice da parábola" /></Field></div>
        <Field label="Duração (min)"><input type="number" min={20} max={240} className={inputCls} value={duration} onChange={(e) => setDuration(Math.max(20, Math.min(240, Number(e.target.value) || 50)))} /></Field>
        <div className="md:col-span-3"><Field label="Público (opcional)"><input className={inputCls} value={audience} onChange={(e) => setAudience(e.target.value)} placeholder="Ex.: turma do 3º ano, pré-vestibular" /></Field></div>
      </div>
      <button onClick={handleGenerate} disabled={loading} className={btnPrimary}>
        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
        Gerar plano de aula
      </button>

      {plan && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-xl border border-border bg-surface-muted/40 p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[10px] tracking-[0.2em] font-bold text-primary">PLANO DE AULA</div>
              <h3 className="font-display font-bold text-lg">{plan.titulo}</h3>
            </div>
            <button
              onClick={() => { navigator.clipboard.writeText(JSON.stringify(plan, null, 2)); toast.success("Plano copiado."); }}
              className="p-2 rounded-lg hover:bg-surface-muted text-muted-foreground hover:text-foreground" aria-label="Copiar"
            ><Copy className="w-4 h-4" /></button>
          </div>

          {plan.objetivos?.length > 0 && (
            <section><h4 className="text-body-xs font-bold uppercase tracking-[0.15em] text-muted-foreground mb-1.5">Objetivos</h4>
              <ul className="list-disc pl-5 text-sm text-foreground space-y-0.5">{plan.objetivos.map((o, i) => <li key={i}>{o}</li>)}</ul>
            </section>
          )}

          {plan.recursos?.length > 0 && (
            <section><h4 className="text-body-xs font-bold uppercase tracking-[0.15em] text-muted-foreground mb-1.5">Recursos</h4>
              <ul className="list-disc pl-5 text-sm text-foreground space-y-0.5">{plan.recursos.map((r, i) => <li key={i}>{r}</li>)}</ul>
            </section>
          )}

          {plan.etapas?.length > 0 && (
            <section><h4 className="text-body-xs font-bold uppercase tracking-[0.15em] text-muted-foreground mb-1.5">Etapas</h4>
              <div className="space-y-2">{plan.etapas.map((e, i) => (
                <div key={i} className="rounded-lg border border-border bg-surface-muted/40 p-3">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-body-xs font-bold text-primary">{i + 1}. {e.nome}</span>
                    <span className="text-[10px] text-muted-foreground px-1.5 py-0.5 rounded bg-surface-muted border border-border">{e.minutos} min</span>
                  </div>
                  <p className="text-body-sm text-muted-foreground">{e.descricao}</p>
                </div>
              ))}</div>
            </section>
          )}

          {plan.atividade_pratica && <Section title="Atividade prática" body={plan.atividade_pratica} />}
          {plan.tarefa_casa && <Section title="Tarefa de casa" body={plan.tarefa_casa} />}
          {plan.avaliacao && <Section title="Avaliação" body={plan.avaliacao} />}
        </motion.div>
      )}
    </Card>
  );
}

function Section({ title, body }: { title: string; body: string }) {
  return (
    <section>
      <h4 className="text-body-xs font-bold uppercase tracking-[0.15em] text-muted-foreground mb-1.5">{title}</h4>
      <p className="text-body-sm text-foreground whitespace-pre-wrap">{body}</p>
    </section>
  );
}

// -------------------- SIMPLIFY --------------------

function SimplifyTool() {
  const gen = useServerFn(simplifyExplanation);
  const [text, setText] = useState("");
  const [level, setLevel] = useState<"fundamental" | "medio" | "vestibular">("medio");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ summary: string; simplified: string; analogy: string; keyPoints: string[] } | null>(null);

  async function handleGenerate() {
    if (text.trim().length < 10) return toast.error("Cole o texto que quer simplificar.");
    setLoading(true);
    try {
      const r = await gen({ data: { text, level } });
      setResult(r);
    } catch (e) {
      const msg = e instanceof Response ? await e.text() : (e as Error).message;
      toast.error(msg || "Falha ao gerar.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card bodyClassName="space-y-4">
      <Field label="Texto para simplificar">
        <textarea className={textareaCls} value={text} onChange={(e) => setText(e.target.value)} placeholder="Cole aqui a explicação que quer reescrever…" />
      </Field>
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-48"><Field label="Nível">
          <select className={inputCls} value={level} onChange={(e) => setLevel(e.target.value as never)}>
            <option value="fundamental">Ensino Fundamental</option>
            <option value="medio">Ensino Médio</option>
            <option value="vestibular">Vestibular</option>
          </select>
        </Field></div>
        <button onClick={handleGenerate} disabled={loading} className={btnPrimary}>
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
          Simplificar
        </button>
      </div>

      {result && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-xl border border-border bg-surface-muted/40 p-5 space-y-4">
          {result.summary && <Section title="Resumo" body={result.summary} />}
          <Section title="Versão simples" body={result.simplified} />
          {result.analogy && <Section title="Analogia" body={result.analogy} />}
          {result.keyPoints.length > 0 && (
            <section>
              <h4 className="text-body-xs font-bold uppercase tracking-[0.15em] text-muted-foreground mb-1.5">Pontos-chave</h4>
              <ul className="list-disc pl-5 text-sm text-foreground space-y-0.5">{result.keyPoints.map((p, i) => <li key={i}>{p}</li>)}</ul>
            </section>
          )}
        </motion.div>
      )}
    </Card>
  );
}
