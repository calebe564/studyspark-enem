import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ChevronRight, ChevronLeft, Sparkles, Brain } from "lucide-react";
import { useEffect, useState, useCallback } from "react";
import { QUIZ, generatePlan, AREAS } from "@/lib/studyPlan";
import { useStudyPlan } from "@/hooks/useStudyPlan";
import { trackFunnelStep } from "@/lib/analytics";

export const Route = createFileRoute("/diagnostico")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { name?: string; email?: string } => ({
    name: typeof search.name === "string" ? search.name : undefined,
    email: typeof search.email === "string" ? search.email : undefined,
  }),
  head: () => ({
    meta: [
{ title: "Teste de nível ENEM - PROVAZ" },
      { name: "description", content: "Faça o teste rápido de nível do PROVAZ e descubra onde você está em cada área do ENEM, com um plano de estudos gerado na hora." },
      { property: "og:title", content: "Teste de nível ENEM — descubra o que falta para passar" },
      { property: "og:description", content: "Um diagnóstico rápido que revela seu nível por área e gera seu plano de estudos personalizado." },
      { property: "og:url", content: "https://provazpro.com/diagnostico" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://provazpro.com/diagnostico" }],
  }),
  component: Diagnostico,
});

const PROGRESS_STORAGE_KEY = "provaz_diagnostic_progress_v1";

type PersistedProgress = {
  answers: Record<string, number>;
  step: number;
  savedAt: number;
};

function loadProgress(): PersistedProgress | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedProgress;
    if (!parsed || typeof parsed !== "object") return null;
    if (typeof parsed.step !== "number" || !parsed.answers) return null;
    // Só considera respostas ainda válidas para o QUIZ atual (ignora ids removidos).
    const validIds = new Set(QUIZ.map((q) => q.id));
    const filtered: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed.answers)) {
      if (validIds.has(k) && typeof v === "number") filtered[k] = v;
    }
    const answeredCount = Object.keys(filtered).length;
    if (answeredCount === 0) return null;
    const step = Math.min(Math.max(0, parsed.step), QUIZ.length - 1);
    return { answers: filtered, step, savedAt: parsed.savedAt ?? Date.now() };
  } catch {
    return null;
  }
}

function Diagnostico() {
  const { name: queryName, email: queryEmail } = Route.useSearch();
  const [{ step, answers }, setProgress] = useState<{ step: number; answers: Record<string, number> }>(() => {
    const restored = loadProgress();
    return restored ? { step: restored.step, answers: restored.answers } : { step: 0, answers: {} };
  });
  const [resumed, setResumed] = useState<boolean>(() => !!loadProgress());
  const [generating, setGenerating] = useState(false);
  const [prefill, setPrefill] = useState<{ name?: string; email?: string }>({});
  const navigate = useNavigate();
  const { setPlan } = useStudyPlan();

  const setStep = useCallback((updater: number | ((prev: number) => number)) => {
    setProgress((prev) => ({
      ...prev,
      step: typeof updater === "function" ? (updater as (p: number) => number)(prev.step) : updater,
    }));
  }, []);

  // Persiste e recupera nome/e-mail vindos do modal "Começar agora".
  useEffect(() => {
    const name = queryName || (typeof window !== "undefined" ? localStorage.getItem("provaz_diagnostic_name") || undefined : undefined);
    const email = queryEmail || (typeof window !== "undefined" ? localStorage.getItem("provaz_diagnostic_email") || undefined : undefined);
    if (name) {
      try { localStorage.setItem("provaz_diagnostic_name", name); } catch {}
    }
    if (email) {
      try { localStorage.setItem("provaz_diagnostic_email", email); } catch {}
    }
    setPrefill({ name, email });
  }, [queryName, queryEmail]);

  // Auto-save: grava respostas + step atual sempre que qualquer um mudar.
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (generating) return;
    try {
      if (Object.keys(answers).length === 0) {
        localStorage.removeItem(PROGRESS_STORAGE_KEY);
        return;
      }
      const payload: PersistedProgress = { answers, step, savedAt: Date.now() };
      localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      /* quota / disabled storage - ignora */
    }
  }, [answers, step, generating]);

  // Funil: diagnóstico iniciado
  useEffect(() => {
    trackFunnelStep("diagnostic_started", { context: "geral", source: "diagnostico" });
  }, []);

  const resetProgress = useCallback(() => {
    try { localStorage.removeItem(PROGRESS_STORAGE_KEY); } catch {}
    setProgress({ step: 0, answers: {} });
    setResumed(false);
  }, []);

  const total = QUIZ.length;
  const q = QUIZ[step];
  const areaInfo = AREAS.find((a) => a.key === q.area)!;
  const progress = Math.round(((step) / total) * 100);

  const choose = (weight: number) => {
    const next = { ...answers, [q.id]: weight };
    const isLast = step >= total - 1;
    setProgress({ answers: next, step });
    setResumed(false);
    if (!isLast) {
      setTimeout(() => setStep((s) => Math.min(total - 1, s + 1)), 150);
    } else {
      setGenerating(true);
      const plan = generatePlan(next);

      // Deriva a seção recomendada a partir do plano:
      //  - Linguagens fraca  → Redação (correção/competências)
      //  - Avançado overall  → Simulados (treinar pra prova real)
      //  - Caso contrário    → Aulas (precisa de conteúdo)
      const scoresByArea = Object.fromEntries(
        plan.scores.map((s) => [s.key, s.score]),
      ) as Record<"matematica" | "linguagens" | "humanas" | "natureza", number>;
      const weakest = [...plan.scores].sort((a, b) => a.score - b.score)[0];
      const overall =
        plan.scores.reduce((sum, s) => sum + s.score, 0) / plan.scores.length;

      let recommendedSection: "aulas" | "redacao" | "simulados" = "aulas";
      if (weakest.key === "linguagens" && weakest.score < 60) {
        recommendedSection = "redacao";
      } else if (overall >= 70) {
        recommendedSection = "simulados";
      } else {
        recommendedSection = "aulas";
      }

      // Funil: diagnóstico concluído - segmentado pela seção que o aluno
      // será empurrado em seguida (rastreia conversão até o premium por seção).
      trackFunnelStep("diagnostic_completed", {
        context: recommendedSection,
        source: `diagnostico_${recommendedSection}`,
        from: "/diagnostico",
        answersCount: Object.keys(next).length,
        level: plan.level,
        currentScore: plan.currentScore,
        targetScore: plan.targetScore,
        overallScore: Math.round(overall),
        weakestArea: weakest.key,
        weakestScore: weakest.score,
        scoresByArea,
        recommendedSection,
      });

      // Diagnóstico concluído: limpa progresso salvo para não "colar" na próxima tentativa.
      try { localStorage.removeItem(PROGRESS_STORAGE_KEY); } catch {}

      setTimeout(() => {
        setPlan(plan, next);
        navigate({ to: "/resultado" });
      }, 1200);
    }
  };


  return (
    <div className="min-h-screen">
      <Navbar />
      <main id="main-content">
      <section className="max-w-2xl mx-auto px-4 sm:px-6 py-12 md:py-16">
        <h1 className="sr-only">Teste de Nível ENEM — diagnóstico PROVAZ</h1>
        {generating ? (
          <Card className="p-12 text-center">
            <div className="w-20 h-20 mx-auto rounded-3xl bg-gradient-cta flex items-center justify-center shadow-glow mb-6 animate-[float_2s_ease-in-out_infinite]">
              <Brain className="w-10 h-10 text-white" />
            </div>
            <h2 className="text-2xl font-bold mb-2">Gerando seu plano personalizado...</h2>
            <p className="text-muted-foreground">Analisando suas respostas 🧠</p>
            <div className="mt-6 h-2 rounded-full bg-muted overflow-hidden max-w-xs mx-auto">
              <div className="h-full bg-gradient-cta animate-[fade-up_1.2s_ease-out]" style={{ width: "100%" }} />
            </div>
          </Card>
        ) : (
          <>
            {prefill.name && (
              <div className="mb-4 animate-[fade-up_0.4s_ease-out]">
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary text-sm font-semibold">
                  <Sparkles className="w-4 h-4" />
                  Vamos lá, {prefill.name}! 💪
                </div>
              </div>
            )}
            {resumed && (
              <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm animate-[fade-up_0.4s_ease-out]">
                <span className="text-muted-foreground">
                  Retomamos de onde você parou - <strong className="text-foreground">pergunta {step + 1}</strong>.
                </span>
                <button
                  type="button"
                  onClick={resetProgress}
                  className="font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
                >
                  Recomeçar
                </button>
              </div>
            )}
            <div className="mb-6">
              <div className="flex items-center justify-between text-sm mb-2">
                <span className="font-medium">Pergunta {step + 1} de {total}</span>
                <span className="text-muted-foreground">{progress}%</span>
              </div>
              <div className="h-2 rounded-full bg-muted overflow-hidden">
                <div className="h-full rounded-full bg-gradient-cta transition-all duration-500" style={{ width: `${((step + 1) / total) * 100}%` }} />
              </div>
            </div>

            <Card className="p-6 md:p-8 animate-[fade-up_0.4s_ease-out]" key={q.id}>
              <div className="flex items-center gap-2 mb-4 flex-wrap">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold" style={{ background: areaInfo.color.replace(")", " / 0.12)"), color: areaInfo.color }}>
                  <Sparkles className="w-3 h-3" /> {areaInfo.name}
                </div>
                <span className={`text-xs font-semibold px-2 py-1 rounded-full ${q.difficulty === "facil" ? "bg-success/15 text-success" : q.difficulty === "medio" ? "bg-warning/15 text-warning-foreground" : "bg-destructive/15 text-destructive"}`}>
                  {q.difficulty === "facil" ? "Fácil" : q.difficulty === "medio" ? "Médio" : "Difícil"}
                </span>
              </div>
              <h2 className="text-2xl font-bold mb-6">{q.question}</h2>
              <div className="space-y-2" role="radiogroup" aria-label={`Opções da pergunta ${step + 1}`}>
                {q.options.map((o, i) => {
                  const selected = answers[q.id] === o.weight;
                  return (
                  <button
                    key={i}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => choose(o.weight)}
                    className={`w-full text-left p-4 rounded-xl border-2 transition-all hover:border-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${selected ? "border-primary bg-accent" : "border-border"}`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center text-xs font-bold ${selected ? "bg-primary border-primary text-primary-foreground" : "border-muted-foreground/30"}`}>
                        {String.fromCharCode(65 + i)}
                      </div>
                      <span className="font-medium">{o.label}</span>
                    </div>
                  </button>
                  );
                })}
              </div>
              <div className="flex justify-between mt-6">
                <Button variant="ghost" onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0}>
                  <ChevronLeft className="w-4 h-4 mr-1" /> Voltar
                </Button>
                <span className="text-xs text-muted-foreground self-center">Selecione uma opção para avançar</span>
              </div>
            </Card>
          </>
        )}
      </section>
      </main>
      <Footer />
    </div>
  );
}
