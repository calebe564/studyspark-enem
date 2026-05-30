import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ChevronRight, ChevronLeft, Sparkles, Brain } from "lucide-react";
import { useEffect, useState } from "react";
import { QUIZ, generatePlan, AREAS } from "@/lib/studyPlan";
import { useStudyPlan } from "@/hooks/useStudyPlan";
import { trackFunnelStep } from "@/lib/analytics";

export const Route = createFileRoute("/diagnostico")({
  head: () => ({
    meta: [
      { title: "Teste de nível — Norta" },
      { name: "description", content: "Faça o teste rápido e descubra seu nível atual no ENEM." },
    ],
  }),
  component: Diagnostico,
});

function Diagnostico() {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [generating, setGenerating] = useState(false);
  const navigate = useNavigate();
  const { setPlan } = useStudyPlan();

  // Funil: diagnóstico iniciado
  useEffect(() => {
    trackFunnelStep("diagnostic_started", { context: "geral", source: "diagnostico" });
  }, []);

  const total = QUIZ.length;
  const q = QUIZ[step];
  const areaInfo = AREAS.find((a) => a.key === q.area)!;
  const progress = Math.round(((step) / total) * 100);

  const choose = (weight: number) => {
    const next = { ...answers, [q.id]: weight };
    setAnswers(next);
    if (step < total - 1) {
      setTimeout(() => setStep(step + 1), 150);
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

      // Funil: diagnóstico concluído — segmentado pela seção que o aluno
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

      setTimeout(() => {
        setPlan(plan, next);
        navigate({ to: "/resultado" });
      }, 1200);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-mesh">
      <Navbar />
      <main id="main-content">
      <section className="max-w-2xl mx-auto px-4 sm:px-6 py-12 md:py-20">
        {generating ? (
          <Card className="p-12 text-center bg-gradient-card border-border/60">
            <span className="section-label justify-center mb-6">Norta · Diagnóstico</span>
            <div className="w-16 h-16 mx-auto rounded-full border border-gold/40 flex items-center justify-center mb-6 north-glow">
              <Brain className="w-7 h-7 text-gold" />
            </div>
            <h2 className="font-display text-3xl font-light mb-2">
              Compondo seu <em className="italic-gold">plano</em>
            </h2>
            <p className="text-muted-foreground font-light">Analisando suas respostas e calibrando sua rota.</p>
            <div className="mt-8 h-px w-32 mx-auto bg-gold/40" />
          </Card>
        ) : (
          <>
            <div className="mb-8">
              <div className="flex items-center justify-between mb-3">
                <span className="section-label">Pergunta {step + 1} / {total}</span>
                <span className="text-xs text-muted-foreground tracking-widest">{progress}%</span>
              </div>
              <div className="h-px w-full bg-border/60 overflow-hidden">
                <div className="h-full bg-gold transition-all duration-500" style={{ width: `${((step + 1) / total) * 100}%` }} />
              </div>
            </div>

            <Card className="p-6 md:p-10 hero-rise bg-gradient-card border-border/60" key={q.id}>
              <div className="flex items-center gap-3 mb-6 flex-wrap">
                <span className="inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.3em] text-gold">
                  <Sparkles className="w-3 h-3" /> {areaInfo.name}
                </span>
                <span className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground border-l border-border/60 pl-3">
                  {q.difficulty === "facil" ? "Fácil" : q.difficulty === "medio" ? "Médio" : "Difícil"}
                </span>
              </div>
              <h2 className="font-display text-2xl md:text-3xl font-light leading-tight mb-8">{q.question}</h2>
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
                    className={`group w-full text-left p-4 rounded-md border transition-all hover:border-gold/60 hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold ${selected ? "border-gold bg-accent/60" : "border-border/60"}`}
                  >
                    <div className="flex items-center gap-4">
                      <div className={`w-7 h-7 rounded-full border flex items-center justify-center text-[11px] tracking-widest transition-colors ${selected ? "bg-gold border-gold text-primary-foreground" : "border-border/60 text-muted-foreground group-hover:border-gold/60"}`}>
                        {String.fromCharCode(65 + i)}
                      </div>
                      <span className="font-light">{o.label}</span>
                    </div>
                  </button>
                  );
                })}
              </div>
              <div className="flex justify-between items-center mt-8 pt-6 border-t border-border/40">
                <Button variant="ghost" onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0}>
                  <ChevronLeft className="w-4 h-4 mr-1" /> Voltar
                </Button>
                <span className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground self-center">Selecione para avançar <ChevronRight className="inline w-3 h-3 ml-1" /></span>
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
