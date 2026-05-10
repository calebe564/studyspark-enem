import { createFileRoute, Link, Navigate, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Sparkles, ChevronRight, ChevronLeft, CalendarDays, Clock,
  Target, GraduationCap, CheckCircle2, Brain, Calculator, BookOpen, Globe,
} from "lucide-react";
import { AREAS, type AreaKey, type StudyPlan, type OnboardingPrefs } from "@/lib/studyPlan";
import { useStudyPlan } from "@/hooks/useStudyPlan";
import { RequireAuth } from "@/components/RequireAuth";

export const Route = createFileRoute("/onboarding")({
  head: () => ({
    meta: [
      { title: "Configurar meu plano — Bom Estudo Enem" },
      { name: "description", content: "Personalize seu plano de estudos: rotina, foco, meta e data do ENEM." },
    ],
  }),
  component: OnboardingRoute,
});

function OnboardingRoute() {
  return (
    <RequireAuth>
      <Onboarding />
    </RequireAuth>
  );
}

const FOCUS_ICON: Record<AreaKey, typeof Brain> = {
  matematica: Calculator,
  linguagens: BookOpen,
  humanas: Globe,
  natureza: Brain,
};

const DAYS_OPTIONS = [3, 4, 5, 6, 7] as const;
const MINUTES_OPTIONS = [15, 30, 45, 60, 90, 120] as const;

function Onboarding() {
  const { plan, loaded, setPlan, user } = useStudyPlan();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [daysPerWeek, setDaysPerWeek] = useState<number>(5);
  const [minutesPerDay, setMinutesPerDay] = useState<number>(45);
  const [primaryFocus, setPrimaryFocus] = useState<AreaKey | null>(null);
  const [examDate, setExamDate] = useState<string>("");
  const [goal, setGoal] = useState<string>("");
  const [saving, setSaving] = useState(false);

  if (!loaded) return <div className="min-h-screen" />;

  // Sem plano ainda? Direciona para o diagnóstico.
  if (!plan) {
    return (
      <div className="min-h-screen bg-muted/20">
        <Navbar />
        <section className="max-w-2xl mx-auto px-4 py-20 text-center">
          <Card className="p-10">
            <Sparkles className="w-12 h-12 text-primary mx-auto mb-4" />
            <h1 className="text-2xl font-bold mb-3">Faça o diagnóstico antes</h1>
            <p className="text-muted-foreground mb-6">Precisamos do seu nível atual para configurar um plano realista.</p>
            <Button size="lg" className="bg-gradient-cta shadow-glow" asChild>
              <Link to="/diagnostico">Começar diagnóstico</Link>
            </Button>
          </Card>
        </section>
        <Footer />
      </div>
    );
  }

  // Já configurou? Vai pro dashboard.
  if (plan.onboarding) {
    return <Navigate to="/dashboard" replace />;
  }

  // Pré-seleciona o foco com a área de menor score
  if (primaryFocus === null && plan.scores.length) {
    const weakest = [...plan.scores].sort((a, b) => a.score - b.score)[0];
    setPrimaryFocus(weakest.key);
  }

  const STEPS = ["Rotina", "Foco", "Meta"] as const;
  const totalSteps = STEPS.length;
  const progress = Math.round(((step + 1) / totalSteps) * 100);

  const canNext =
    step === 0
      ? daysPerWeek > 0 && minutesPerDay > 0
      : step === 1
      ? !!primaryFocus
      : true;

  const finish = async () => {
    if (!primaryFocus) return;
    setSaving(true);
    const onboarding: OnboardingPrefs = {
      daysPerWeek,
      minutesPerDay,
      primaryFocus,
      examDate: examDate || undefined,
      goal: goal.trim() || undefined,
      completedAt: Date.now(),
    };
    const next: StudyPlan = { ...plan, onboarding };
    setPlan(next);
    setTimeout(() => navigate({ to: "/dashboard" }), 600);
  };

  return (
    <div className="min-h-screen bg-muted/20">
      <Navbar />
      <main id="main-content">
      <section className="max-w-2xl mx-auto px-4 sm:px-6 py-10 md:py-16">
        <div className="mb-6">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground mb-2">
            <span className="uppercase tracking-[0.2em]">Configuração do plano</span>
            <span>
              Passo {step + 1} de {totalSteps}
            </span>
          </div>
          <div className="h-2 rounded-full bg-muted overflow-hidden">
            <div
              className="h-full bg-gradient-cta transition-all"
              style={{ width: `${progress}%` }}
              aria-valuenow={progress}
              aria-valuemin={0}
              aria-valuemax={100}
              role="progressbar"
            />
          </div>
        </div>

        <Card className="p-6 md:p-8">
          {step === 0 && (
            <div>
              <div className="flex items-center gap-3 mb-1">
                <div className="w-10 h-10 rounded-xl bg-gradient-cta/15 flex items-center justify-center text-primary">
                  <CalendarDays className="w-5 h-5" />
                </div>
                <h1 className="text-xl md:text-2xl font-bold">Sua rotina de estudo</h1>
              </div>
              <p className="text-sm text-muted-foreground mb-6">
                Quanto tempo realista você consegue dedicar? Vamos calibrar as missões diárias.
              </p>

              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Dias por semana
              </label>
              <div className="grid grid-cols-5 gap-2 mt-2 mb-6" role="radiogroup" aria-label="Dias de estudo por semana">
                {DAYS_OPTIONS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    role="radio"
                    aria-checked={daysPerWeek === d}
                    onClick={() => setDaysPerWeek(d)}
                    className={`py-3 rounded-lg text-sm font-semibold transition-all border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                      daysPerWeek === d
                        ? "bg-gradient-cta text-white border-transparent shadow-glow"
                        : "bg-muted/40 hover:bg-muted border-border/50"
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>

              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" /> Minutos por dia
              </label>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mt-2" role="radiogroup" aria-label="Minutos de estudo por dia">
                {MINUTES_OPTIONS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={minutesPerDay === m}
                    onClick={() => setMinutesPerDay(m)}
                    className={`py-3 rounded-lg text-sm font-semibold transition-all border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                      minutesPerDay === m
                        ? "bg-gradient-cta text-white border-transparent shadow-glow"
                        : "bg-muted/40 hover:bg-muted border-border/50"
                    }`}
                  >
                    {m}min
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 1 && (
            <div>
              <div className="flex items-center gap-3 mb-1">
                <div className="w-10 h-10 rounded-xl bg-gradient-cta/15 flex items-center justify-center text-primary">
                  <Target className="w-5 h-5" />
                </div>
                <h1 className="text-xl md:text-2xl font-bold">Qual área priorizar?</h1>
              </div>
              <p className="text-sm text-muted-foreground mb-6">
                Vamos puxar mais missões dessa área. Sugerimos a sua área mais fraca pelo diagnóstico.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Área prioritária">
                {AREAS.map((a) => {
                  const Icon = FOCUS_ICON[a.key];
                  const score = plan.scores.find((s) => s.key === a.key)?.score ?? 0;
                  const active = primaryFocus === a.key;
                  return (
                    <button
                      key={a.key}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setPrimaryFocus(a.key)}
                      className={`text-left p-4 rounded-xl border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                        active
                          ? "bg-gradient-to-br from-primary/15 to-fuchsia-500/10 border-primary/50 ring-1 ring-primary/40"
                          : "bg-muted/30 hover:bg-muted/50 border-border/50"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-2">
                          <Icon className="w-4 h-4 text-primary" aria-hidden="true" />
                          <span className="font-semibold text-sm">{a.name}</span>
                        </div>
                        {active && <CheckCircle2 className="w-4 h-4 text-primary" aria-hidden="true" />}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        Seu nível atual: <span className="font-semibold text-foreground">{score}/100</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 2 && (
            <div>
              <div className="flex items-center gap-3 mb-1">
                <div className="w-10 h-10 rounded-xl bg-gradient-cta/15 flex items-center justify-center text-primary">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <h1 className="text-xl md:text-2xl font-bold">Sua meta</h1>
              </div>
              <p className="text-sm text-muted-foreground mb-6">
                Opcional, mas ajuda a IA a ajustar a intensidade.
              </p>

              <label htmlFor="goal" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Curso ou objetivo
              </label>
              <input
                id="goal"
                type="text"
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="Ex: Medicina USP, Engenharia UFRJ..."
                className="w-full mt-2 mb-5 h-10 px-3 rounded-lg bg-muted/60 border border-border/50 focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20 text-sm"
              />

              <label htmlFor="exam" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Data do ENEM (1º dia)
              </label>
              <input
                id="exam"
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="w-full mt-2 h-10 px-3 rounded-lg bg-muted/60 border border-border/50 focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20 text-sm"
              />
            </div>
          )}

          <div className="mt-8 flex items-center justify-between gap-3">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              disabled={step === 0}
            >
              <ChevronLeft className="w-4 h-4 mr-1" /> Voltar
            </Button>

            {step < totalSteps - 1 ? (
              <Button
                type="button"
                className="bg-gradient-cta shadow-glow"
                disabled={!canNext}
                onClick={() => setStep((s) => Math.min(totalSteps - 1, s + 1))}
              >
                Continuar <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            ) : (
              <Button
                type="button"
                className="bg-gradient-cta shadow-glow"
                disabled={saving || !primaryFocus}
                onClick={finish}
              >
                {saving ? "Salvando..." : "Concluir e ir para o dashboard"}
                <Sparkles className="w-4 h-4 ml-1" />
              </Button>
            )}
          </div>
        </Card>

        {!user && (
          <p className="mt-4 text-center text-xs text-muted-foreground">
            Dica: <Link to="/auth" className="text-primary underline">crie sua conta</Link> para salvar essas preferências na nuvem.
          </p>
        )}
      </section>
      </main>
      <Footer />
    </div>
  );
}
