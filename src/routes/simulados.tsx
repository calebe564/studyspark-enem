import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AREA_META, type SimArea, type PublicSimQuestion, calculateTRI, approvalChance,
} from "@/lib/simulado";
import { getSimuladoQuestions, gradeSimulado } from "@/lib/simulado.functions";
import {
  Clock, Play, ChevronLeft, ChevronRight, Flag, CheckCircle2, XCircle,
  TrendingUp, Award, AlertTriangle, Target, BarChart3, Trophy, BookOpen,
  Sparkles, Calendar, ListChecks, Pause, Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { RequireAuth } from "@/components/RequireAuth";
import { PremiumGate } from "@/components/PremiumGate";
import { Premium402Notice, isPremium402Error } from "@/components/Premium402Notice";

type Stage = "intro" | "exam" | "result";
type GradedQuestion = {
  id: string;
  area: SimArea;
  subject: string;
  difficulty: "facil" | "medio" | "dificil";
  correct: "A" | "B" | "C" | "D" | "E";
  explanation: string;
  userAnswer: string | null;
  isCorrect: boolean;
};
type SimResult = {
  date: number;
  duration: number;
  answers: Record<string, string>;
  scoresByArea: Record<SimArea, number>;
  avg: number;
  hits: number;
  total: number;
  graded: GradedQuestion[];
};

const HISTORY_KEY = "bomestudo:simulados:history:v1";
const EXAM_DURATION = 90 * 60; // 90 minutes

export const Route = createFileRoute("/simulados")({
  component: () => (
    <RequireAuth>
      <PremiumGate
        context="Simulados ENEM"
        title="Simulados completos são Premium"
        description="Faça simulados estilo ENEM com cronômetro real, cálculo TRI e análise detalhada - exclusivo do plano Premium."
        source="simulados"
      >
        <SimuladosPage />
      </PremiumGate>
    </RequireAuth>
  ),
  head: () => ({
    meta: [
{ title: "Simulados ENEM - PROVAZ" },
      { name: "description", content: "Faça simulados no formato ENEM com cronômetro real, cálculo de nota TRI e análise detalhada de acertos por área." },
      { property: "og:title", content: "Simulados ENEM com nota TRI — PROVAZ" },
      { property: "og:description", content: "Simulados cronometrados no formato ENEM, com correção automática e estimativa de nota TRI." },
      { property: "og:url", content: "https://provazpro.com/simulados" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://provazpro.com/simulados" }],
  }),
});

function SimuladosPage() {
  const fetchQuestions = useServerFn(getSimuladoQuestions);
  const submitGrade = useServerFn(gradeSimulado);

  const [questions, setQuestions] = useState<PublicSimQuestion[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [premiumBlocked, setPremiumBlocked] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [stage, setStage] = useState<Stage>("intro");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [current, setCurrent] = useState(0);
  const [timeLeft, setTimeLeft] = useState(EXAM_DURATION);
  const [paused, setPaused] = useState(false);
  const [startedAt, setStartedAt] = useState<number>(0);
  const [result, setResult] = useState<SimResult | null>(null);
  const [history, setHistory] = useState<SimResult[]>([]);
  const [grading, setGrading] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      if (raw) setHistory(JSON.parse(raw));
    } catch {}
  }, []);

  // Fetch questions from premium-gated server fn
  useEffect(() => {
    let cancelled = false;
    setLoadError(null);
    setPremiumBlocked(false);
    fetchQuestions()
      .then((res) => { if (!cancelled) setQuestions(res.questions); })
      .catch((err) => {
        if (cancelled) return;
        if (isPremium402Error(err)) {
          setPremiumBlocked(true);
        } else {
          console.error("Falha ao carregar simulado", err);
          setLoadError("Não foi possível carregar o simulado. Recarregue a página.");
        }
      });
    return () => { cancelled = true; };
  }, [fetchQuestions, reloadKey]);

  async function finishExam() {
    if (!questions || grading) return;
    setGrading(true);
    const duration = Math.round((Date.now() - startedAt) / 1000);
    try {
      const { graded } = await submitGrade({
        data: {
          answers: answers as Record<string, "A" | "B" | "C" | "D" | "E">,
        },
      });

      const scoresByArea = {} as Record<SimArea, number>;
      (Object.keys(AREA_META) as SimArea[]).forEach((area) => {
        const areaQs = graded.filter((q) => q.area === area);
        scoresByArea[area] = calculateTRI(answers, areaQs);
      });
      const avg = Math.round(Object.values(scoresByArea).reduce((a, b) => a + b, 0) / 4);
      const hits = graded.filter((q) => q.isCorrect).length;
      const r: SimResult = {
        date: Date.now(),
        duration,
        answers,
        scoresByArea,
        avg,
        hits,
        total: graded.length,
        graded,
      };
      const newHistory = [r, ...history].slice(0, 20);
      setHistory(newHistory);
      try { localStorage.setItem(HISTORY_KEY, JSON.stringify(newHistory)); } catch {}
      setResult(r);
      setStage("result");
    } catch (err) {
      console.error("Falha ao corrigir simulado", err);
      setLoadError("Não foi possível enviar suas respostas. Tente novamente.");
    } finally {
      setGrading(false);
    }
  }

  // Timer - depends on finishExam (declared above)
  useEffect(() => {
    if (stage !== "exam" || paused) return;
    timerRef.current = window.setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          finishExam();
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => { if (timerRef.current) window.clearInterval(timerRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, paused]);

  function startExam() {
    if (!questions) return;
    setAnswers({});
    setCurrent(0);
    setTimeLeft(EXAM_DURATION);
    setPaused(false);
    setStartedAt(Date.now());
    setStage("exam");
  }

  function answer(qid: string, letter: string) {
    setAnswers((a) => ({ ...a, [qid]: letter }));
  }

  if (premiumBlocked) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <main className="max-w-2xl mx-auto px-4 py-12">
          <div className="rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 ring-1 ring-white/10 overflow-hidden">
            <Premium402Notice
              context="os simulados completos"
              source="simulados_402"
              onRetry={() => setReloadKey((k) => k + 1)}
            />
          </div>
        </main>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <main className="max-w-2xl mx-auto px-4 py-20 text-center">
          <AlertTriangle className="w-10 h-10 mx-auto text-amber-500" />
          <h1 className="font-display text-2xl font-bold mt-3">{loadError}</h1>
        </main>
      </div>
    );
  }

  if (!questions) {
    return (
      <div className="min-h-screen flex items-center justify-center text-muted-foreground">
        <Loader2 className="w-6 h-6 animate-spin" />
      </div>
    );
  }

  if (stage === "exam") {
    return (
      <ExamView
        questions={questions}
        current={current} setCurrent={setCurrent}
        answers={answers} onAnswer={answer}
        timeLeft={timeLeft} paused={paused} setPaused={setPaused}
        onFinish={finishExam}
        grading={grading}
      />
    );
  }

  if (stage === "result" && result) {
    return <ResultView result={result} history={history} onRestart={() => setStage("intro")} />;
  }

  return <IntroView questions={questions} history={history} onStart={startExam} />;
}

// ============== INTRO ==============
function IntroView({ questions, history, onStart }: { questions: PublicSimQuestion[]; history: SimResult[]; onStart: () => void }) {
  const last = history[0];
  const best = history.reduce<SimResult | null>((b, r) => (!b || r.avg > b.avg ? r : b), null);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <section className="relative overflow-hidden border-b border-border/50">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_oklch(0.7_0.18_260/0.18),_transparent_60%)]" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-14">
          <Badge className="bg-gradient-to-r from-blue-500 to-cyan-500 text-white border-0 mb-3">
            <Target className="w-3 h-3 mr-1" /> Simulados Oficiais
          </Badge>
          <h1 className="font-display text-4xl md:text-5xl font-bold leading-tight max-w-3xl">
            Treine como se fosse o <span className="text-gradient">dia da prova.</span>
          </h1>
          <p className="text-muted-foreground mt-3 max-w-xl">
            Simulado estilo ENEM com cronômetro real, questões das 4 áreas, cálculo aproximado TRI e análise detalhada do desempenho.
          </p>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-8">
            <InfoCard icon={ListChecks} value={questions.length} label="Questões" tint="text-cyan-500" />
            <InfoCard icon={Clock} value="90 min" label="Tempo total" tint="text-amber-500" />
            <InfoCard icon={BarChart3} value="4 áreas" label="ENEM completo" tint="text-fuchsia-500" />
            <InfoCard icon={Trophy} value={best ? best.avg : "—"} label="Sua melhor nota" tint="text-emerald-500" />
          </div>

          <Button size="lg" onClick={onStart} className="bg-gradient-cta shadow-glow mt-8 h-14 px-8 text-base">
            <Play className="w-5 h-5 mr-2" /> Iniciar simulado
          </Button>
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-10">
        {/* Areas */}
        <section>
          <h2 className="font-display text-2xl font-bold mb-4">Áreas avaliadas</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {(Object.keys(AREA_META) as SimArea[]).map((area) => {
              const meta = AREA_META[area];
              const count = questions.filter((q) => q.area === area).length;
              return (
                <Card key={area} className="p-5 relative overflow-hidden hover:-translate-y-0.5 transition-transform">
                  <div className={`absolute -top-10 -right-10 w-32 h-32 rounded-full bg-gradient-to-br ${meta.color} opacity-20 blur-2xl`} />
                  <div className={`relative inline-flex w-10 h-10 rounded-xl bg-gradient-to-br ${meta.color} items-center justify-center shadow-md`}>
                    <BookOpen className="w-5 h-5 text-white" />
                  </div>
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground mt-3">Área</p>
                  <p className="font-semibold">{meta.short}</p>
                  <p className="text-xs text-muted-foreground mt-1">{count} questões</p>
                </Card>
              );
            })}
          </div>
        </section>

        {/* History + Ranking */}
        <Tabs defaultValue="history">
          <TabsList>
            <TabsTrigger value="history"><Calendar className="w-4 h-4 mr-2" />Histórico</TabsTrigger>
            <TabsTrigger value="ranking"><Trophy className="w-4 h-4 mr-2" />Ranking</TabsTrigger>
          </TabsList>

          <TabsContent value="history" className="mt-6">
            {history.length === 0 ? (
              <Card className="p-10 text-center border-dashed">
                <Target className="w-10 h-10 mx-auto text-muted-foreground" />
                <p className="mt-3 font-semibold">Nenhum simulado realizado ainda</p>
                <p className="text-sm text-muted-foreground">Faça seu primeiro simulado e acompanhe sua evolução aqui.</p>
              </Card>
            ) : (
              <div className="space-y-3">
                {history.map((h, i) => (
                  <Card key={i} className="p-4 flex items-center justify-between flex-wrap gap-3">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-xl bg-gradient-cta flex items-center justify-center shadow-glow">
                        <Award className="w-6 h-6 text-white" />
                      </div>
                      <div>
                        <p className="font-display font-bold text-xl">{h.avg}</p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(h.date).toLocaleDateString("pt-BR")} · {h.hits}/{h.total} acertos
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-2 text-xs">
                      {(Object.keys(AREA_META) as SimArea[]).map((a) => (
                        <div key={a} className="px-2 py-1 rounded bg-muted">
                          <span className={AREA_META[a].tint}>{AREA_META[a].short.slice(0, 3)}</span>{" "}
                          <span className="font-bold">{h.scoresByArea[a]}</span>
                        </div>
                      ))}
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="ranking" className="mt-6">
            <Card className="overflow-hidden">
              {[
                { name: "Marina S.", score: 832 },
                { name: "Caio R.", score: 798 },
                { name: "Júlia P.", score: 765 },
                { name: "Pedro H.", score: 742 },
                { name: "Você", score: last?.avg ?? 0 },
                { name: "Larissa M.", score: 698 },
                { name: "Rafael T.", score: 671 },
                { name: "Beatriz L.", score: 645 },
              ]
                .filter((u) => u.score > 0)
                .sort((a, b) => b.score - a.score)
                .map((u, i) => {
                  const isMe = u.name === "Você";
                  return (
                    <div
                      key={i}
                      className={cn(
                        "flex items-center justify-between gap-3 px-4 py-3 border-b border-border/50 last:border-0",
                        isMe && "bg-gradient-to-r from-primary/10 to-fuchsia-500/10"
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <div className={cn(
                          "w-9 h-9 rounded-lg flex items-center justify-center font-bold text-sm",
                          i === 0 ? "bg-gradient-to-br from-yellow-400 to-amber-600 text-white" :
                          i === 1 ? "bg-gradient-to-br from-slate-300 to-slate-500 text-white" :
                          i === 2 ? "bg-gradient-to-br from-amber-700 to-amber-900 text-white" :
                          "bg-muted text-muted-foreground"
                        )}>{i + 1}</div>
                        <p className="font-semibold">{u.name}{isMe && <span className="text-primary text-xs ml-2">(você)</span>}</p>
                      </div>
                      <p className="font-display font-bold text-xl">{u.score}</p>
                    </div>
                  );
                })}
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}

function InfoCard({ icon: Icon, value, label, tint }: { icon: React.ComponentType<{ className?: string }>; value: React.ReactNode; label: string; tint: string }) {
  return (
    <Card className="p-4">
      <Icon className={`w-5 h-5 ${tint}`} />
      <p className="font-display text-2xl font-bold mt-2">{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </Card>
  );
}

// ============== EXAM ==============
type ExamViewProps = {
  questions: PublicSimQuestion[];
  current: number;
  setCurrent: (n: number) => void;
  answers: Record<string, string>;
  onAnswer: (qid: string, letter: string) => void;
  timeLeft: number;
  paused: boolean;
  setPaused: (b: boolean) => void;
  onFinish: () => void;
  grading: boolean;
};

function ExamView({
  questions, current, setCurrent, answers, onAnswer, timeLeft, paused, setPaused, onFinish, grading,
}: ExamViewProps) {
  const q = questions[current];
  const min = Math.floor(timeLeft / 60);
  const sec = timeLeft % 60;
  const progress = ((current + 1) / questions.length) * 100;
  const lowTime = timeLeft < 5 * 60;
  const meta = AREA_META[q.area];
  const answered = Object.keys(answers).length;

  return (
    <div className="min-h-screen bg-muted/30">
      {/* Top bar */}
      <header className="sticky top-0 z-50 bg-background border-b border-border shadow-sm">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-gradient-cta flex items-center justify-center">
              <Target className="w-4 h-4 text-white" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Simulado ENEM · {answered}/{questions.length} respondidas</p>
              <p className="text-sm font-semibold">Questão {current + 1} de {questions.length}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className={cn(
              "flex items-center gap-2 px-3 py-1.5 rounded-lg font-mono font-bold tabular-nums",
              lowTime ? "bg-rose-500/15 text-rose-500 animate-pulse" : "bg-muted"
            )}>
              <Clock className="w-4 h-4" />
              {String(min).padStart(2, "0")}:{String(sec).padStart(2, "0")}
            </div>
            <Button variant="outline" size="sm" onClick={() => setPaused(!paused)}>
              {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </Button>
            <Button variant="destructive" size="sm" onClick={onFinish} disabled={grading}>
              {grading ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Flag className="w-4 h-4 mr-1.5" />}
              Encerrar
            </Button>
          </div>
        </div>
        <Progress value={progress} className="h-1 rounded-none" />
      </header>

      {paused && (
        <div className="fixed inset-0 z-40 bg-background/80 backdrop-blur flex items-center justify-center">
          <Card className="p-8 text-center max-w-sm">
            <Pause className="w-10 h-10 mx-auto text-primary" />
            <h3 className="font-display font-bold text-xl mt-3">Simulado pausado</h3>
            <p className="text-sm text-muted-foreground mt-1">O cronômetro está parado.</p>
            <Button onClick={() => setPaused(false)} className="mt-5 bg-gradient-cta w-full">
              <Play className="w-4 h-4 mr-2" /> Continuar
            </Button>
          </Card>
        </div>
      )}

      <main className="max-w-5xl mx-auto px-4 py-6 grid lg:grid-cols-[1fr_280px] gap-6">
        <Card className="p-6 md:p-8 animate-fade-in">
          <div className="flex items-center gap-2 mb-4">
            <Badge className={`bg-gradient-to-r ${meta.color} text-white border-0`}>{meta.short}</Badge>
            <Badge variant="outline">{q.subject}</Badge>
            <Badge variant="outline" className="capitalize">{q.difficulty}</Badge>
          </div>

          {q.context && (
            <div className="mb-5 p-4 rounded-lg bg-muted/50 border-l-4 border-primary text-sm leading-relaxed italic">
              {q.context}
            </div>
          )}

          <p className="text-base md:text-lg leading-relaxed font-medium">{q.statement}</p>

          <div className="mt-6 space-y-2">
            {q.alternatives.map((alt) => {
              const selected = answers[q.id] === alt.letter;
              return (
                <button
                  key={alt.letter}
                  onClick={() => onAnswer(q.id, alt.letter)}
                  className={cn(
                    "w-full text-left flex items-start gap-3 p-4 rounded-xl border-2 transition-all",
                    selected
                      ? "border-primary bg-primary/5 shadow-sm"
                      : "border-border hover:border-primary/40 hover:bg-muted/40"
                  )}
                >
                  <div className={cn(
                    "w-8 h-8 rounded-lg flex items-center justify-center font-bold flex-shrink-0",
                    selected ? "bg-primary text-primary-foreground" : "bg-muted"
                  )}>
                    {alt.letter}
                  </div>
                  <span className="text-sm md:text-base leading-relaxed pt-1">{alt.text}</span>
                </button>
              );
            })}
          </div>

          <div className="flex justify-between mt-8 pt-6 border-t border-border">
            <Button variant="outline" disabled={current === 0} onClick={() => setCurrent(current - 1)}>
              <ChevronLeft className="w-4 h-4 mr-1.5" /> Anterior
            </Button>
            {current === questions.length - 1 ? (
              <Button className="bg-gradient-cta" onClick={onFinish} disabled={grading}>
                {grading ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Flag className="w-4 h-4 mr-1.5" />}
                Finalizar simulado
              </Button>
            ) : (
              <Button onClick={() => setCurrent(current + 1)}>
                Próxima <ChevronRight className="w-4 h-4 ml-1.5" />
              </Button>
            )}
          </div>
        </Card>

        {/* Question grid sidebar */}
        <aside className="lg:sticky lg:top-24 self-start">
          <Card className="p-4">
            <p className="text-xs uppercase tracking-wider text-muted-foreground mb-3">Mapa de questões</p>
            <div className="grid grid-cols-8 lg:grid-cols-5 gap-1.5">
              {questions.map((qq, i) => {
                const isCur = i === current;
                const isAns = !!answers[qq.id];
                return (
                  <button
                    key={qq.id}
                    onClick={() => setCurrent(i)}
                    className={cn(
                      "aspect-square rounded-md text-xs font-bold transition-all",
                      isCur && "ring-2 ring-primary ring-offset-2 ring-offset-background",
                      isAns ? "bg-primary text-primary-foreground" : "bg-muted hover:bg-muted-foreground/20"
                    )}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>
            <div className="mt-4 space-y-1.5 text-xs">
              <div className="flex items-center gap-2"><div className="w-3 h-3 rounded bg-primary" />Respondida</div>
              <div className="flex items-center gap-2"><div className="w-3 h-3 rounded bg-muted" />Em branco</div>
            </div>
          </Card>
        </aside>
      </main>
    </div>
  );
}

// ============== RESULT ==============
function ResultView({ result, history, onRestart }: { result: SimResult; history: SimResult[]; onRestart: () => void }) {
  const chance = approvalChance(result.avg);
  const weakest = useMemo(() => {
    return (Object.keys(AREA_META) as SimArea[])
      .map((a) => ({ area: a, score: result.scoresByArea[a] }))
      .sort((a, b) => a.score - b.score)[0];
  }, [result]);

  const subjectStats = useMemo(() => {
    const map: Record<string, { hits: number; total: number; area: SimArea }> = {};
    result.graded.forEach((q) => {
      const key = q.subject;
      if (!map[key]) map[key] = { hits: 0, total: 0, area: q.area };
      map[key].total++;
      if (q.isCorrect) map[key].hits++;
    });
    return Object.entries(map)
      .map(([subject, v]) => ({ subject, ...v, rate: v.hits / v.total }))
      .sort((a, b) => a.rate - b.rate);
  }, [result]);

  const evolution = history.slice(0, 5).reverse();
  const prev = history[1];
  const diff = prev ? result.avg - prev.avg : 0;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* Hero result */}
      <section className="relative overflow-hidden border-b border-border/50">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_oklch(0.7_0.2_280/0.2),_transparent_60%)]" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-12 text-center">
          <Badge className="bg-gradient-to-r from-emerald-500 to-cyan-500 text-white border-0 mb-3">
            <CheckCircle2 className="w-3 h-3 mr-1" /> Simulado concluído
          </Badge>
          <h1 className="font-display text-3xl md:text-4xl font-bold">Sua nota TRI estimada</h1>

          <div className="mt-6 inline-flex flex-col items-center">
            <div className="relative w-44 h-44">
              <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                <circle cx="50" cy="50" r="44" fill="none" stroke="hsl(var(--muted))" strokeWidth="8" />
                <circle
                  cx="50" cy="50" r="44" fill="none"
                  stroke="url(#grad)" strokeWidth="8" strokeLinecap="round"
                  strokeDasharray={`${(result.avg / 1000) * 276.46} 276.46`}
                  className="transition-all duration-1000"
                />
                <defs>
                  <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="oklch(0.7 0.2 280)" />
                    <stop offset="100%" stopColor="oklch(0.75 0.2 60)" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <p className="font-display text-5xl font-bold">{result.avg}</p>
                <p className="text-xs text-muted-foreground">de 1000</p>
              </div>
            </div>
            {diff !== 0 && (
              <div className={cn("mt-3 text-sm font-semibold flex items-center gap-1", diff > 0 ? "text-emerald-500" : "text-rose-500")}>
                <TrendingUp className={cn("w-4 h-4", diff < 0 && "rotate-180")} />
                {diff > 0 ? "+" : ""}{diff} desde o último simulado
              </div>
            )}
          </div>

          <div className="grid sm:grid-cols-3 gap-3 max-w-2xl mx-auto mt-8">
            <MiniStat icon={CheckCircle2} value={`${result.hits}/${result.total}`} label="Acertos" tint="text-emerald-500" />
            <MiniStat icon={Clock} value={`${Math.round(result.duration / 60)} min`} label="Tempo total" tint="text-amber-500" />
            <MiniStat icon={Trophy} value={`${chance.pct}%`} label="Chance de aprovação" tint={chance.color} />
          </div>

          <Button onClick={onRestart} className="mt-8 bg-gradient-cta shadow-glow" size="lg">
            <Play className="w-4 h-4 mr-2" /> Novo simulado
          </Button>
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-10">
        {/* Áreas */}
        <section>
          <h2 className="font-display text-2xl font-bold mb-4">Desempenho por área</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {(Object.keys(AREA_META) as SimArea[]).map((area) => {
              const meta = AREA_META[area];
              const score = result.scoresByArea[area];
              const pct = (score / 1000) * 100;
              return (
                <Card key={area} className="p-5 relative overflow-hidden">
                  <div className={`absolute -top-12 -right-12 w-32 h-32 rounded-full bg-gradient-to-br ${meta.color} opacity-15 blur-2xl`} />
                  <div className="relative">
                    <p className="text-xs uppercase tracking-wider text-muted-foreground">{meta.short}</p>
                    <p className="font-display text-3xl font-bold mt-1">{score}</p>
                    <Progress value={pct} className="h-2 mt-3" />
                  </div>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Análise */}
        <section className="grid lg:grid-cols-2 gap-6">
          <Card className="p-6">
            <h3 className="font-display text-xl font-bold flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-rose-500" /> Pontos a melhorar
            </h3>
            <p className="text-sm text-muted-foreground mt-1">
              Sua área mais fraca foi <strong className={AREA_META[weakest.area].tint}>{AREA_META[weakest.area].label}</strong> ({weakest.score} pontos).
            </p>
            <div className="mt-4 space-y-2">
              {subjectStats.slice(0, 4).map((s) => (
                <div key={s.subject} className="flex items-center justify-between gap-3 p-3 rounded-lg bg-muted/40">
                  <div className="min-w-0">
                    <p className="font-semibold text-sm truncate">{s.subject}</p>
                    <p className="text-xs text-muted-foreground">{AREA_META[s.area].short}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="font-bold">{s.hits}/{s.total}</p>
                    <p className="text-xs text-muted-foreground">{Math.round(s.rate * 100)}% acerto</p>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-6">
            <h3 className="font-display text-xl font-bold flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-emerald-500" /> Previsão & Aprovação
            </h3>
            <div className="mt-4 p-4 rounded-xl bg-gradient-to-br from-primary/10 to-fuchsia-500/10 border border-primary/20">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Chance de aprovação</p>
              <div className="flex items-baseline gap-2 mt-1">
                <p className={cn("font-display text-4xl font-bold", chance.color)}>{chance.pct}%</p>
                <p className={cn("font-semibold", chance.color)}>{chance.label}</p>
              </div>
              <Progress value={chance.pct} className="h-2 mt-3" />
            </div>
            <div className="grid grid-cols-2 gap-3 mt-4">
              <div className="p-3 rounded-lg bg-muted/40">
                <p className="text-xs text-muted-foreground">Curso de média</p>
                <p className="font-bold mt-1">{result.avg >= 700 ? "Engenharia / Direito" : result.avg >= 600 ? "Administração / Letras" : "Cursos com nota até 600"}</p>
              </div>
              <div className="p-3 rounded-lg bg-muted/40">
                <p className="text-xs text-muted-foreground">Meta sugerida</p>
                <p className="font-bold mt-1">{Math.min(950, result.avg + 50)} no próximo</p>
              </div>
            </div>
          </Card>
        </section>

        {/* Evolution */}
        {evolution.length > 1 && (
          <section>
            <h2 className="font-display text-2xl font-bold mb-4">Evolução</h2>
            <Card className="p-6">
              <div className="flex items-end justify-between gap-3 h-48">
                {evolution.map((h, i) => {
                  const height = (h.avg / 1000) * 100;
                  return (
                    <div key={i} className="flex-1 flex flex-col items-center gap-2">
                      <p className="text-xs font-bold">{h.avg}</p>
                      <div
                        className="w-full bg-gradient-to-t from-primary to-fuchsia-500 rounded-t-lg transition-all"
                        style={{ height: `${height}%` }}
                      />
                      <p className="text-[10px] text-muted-foreground">{new Date(h.date).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}</p>
                    </div>
                  );
                })}
              </div>
            </Card>
          </section>
        )}

        {/* Gabarito */}
        <section>
          <h2 className="font-display text-2xl font-bold mb-4">Gabarito comentado</h2>
          <div className="space-y-3">
            {result.graded.map((q, i) => {
              const userAns = q.userAnswer;
              const correct = q.isCorrect;
              return (
                <Card key={q.id} className="p-5">
                  <div className="flex items-start gap-3">
                    <div className={cn(
                      "w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0",
                      !userAns ? "bg-muted" : correct ? "bg-emerald-500/20 text-emerald-500" : "bg-rose-500/20 text-rose-500"
                    )}>
                      {!userAns ? i + 1 : correct ? <CheckCircle2 className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap gap-1.5 mb-2">
                        <Badge variant="outline">{AREA_META[q.area].short}</Badge>
                        <Badge variant="outline">{q.subject}</Badge>
                      </div>
                      <div className="mt-2 text-xs flex flex-wrap gap-3">
                        <span>Sua resposta: <strong className={correct ? "text-emerald-500" : "text-rose-500"}>{userAns ?? "Em branco"}</strong></span>
                        <span>Gabarito: <strong className="text-emerald-500">{q.correct}</strong></span>
                      </div>
                      <p className="mt-2 text-sm text-muted-foreground bg-muted/40 p-3 rounded-lg">{q.explanation}</p>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}

function MiniStat({ icon: Icon, value, label, tint }: { icon: React.ComponentType<{ className?: string }>; value: React.ReactNode; label: string; tint: string }) {
  return (
    <Card className="p-4">
      <Icon className={cn("w-5 h-5 mx-auto", tint)} />
      <p className="font-display text-xl font-bold mt-1">{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </Card>
  );
}
