import { createFileRoute, Link } from "@tanstack/react-router";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Trophy, Target, TrendingUp, ChevronRight, Sparkles, Brain, BookOpen, Calculator, Globe, Lock } from "lucide-react";
import { useStudyPlan } from "@/hooks/useStudyPlan";
import type { AreaKey } from "@/lib/studyPlan";

export const Route = createFileRoute("/resultado")({
  head: () => ({
    meta: [
      { title: "Seu resultado — Bom Estudo Enem" },
      { name: "description", content: "Veja o resultado do seu diagnóstico e seu plano de estudos personalizado." },
    ],
  }),
  component: Resultado,
});

const AREA_ICON: Record<AreaKey, typeof Brain> = {
  matematica: Calculator,
  linguagens: BookOpen,
  humanas: Globe,
  natureza: Brain,
};

function Resultado() {
  const { plan, loaded, user } = useStudyPlan();

  if (!loaded) return <div className="min-h-screen" />;

  if (!plan) {
    return (
      <div className="min-h-screen">
        <Navbar />
        <section className="max-w-2xl mx-auto px-4 py-20 text-center">
          <Card className="p-10">
            <h1 className="text-2xl font-bold mb-3">Você ainda não fez o teste</h1>
            <p className="text-muted-foreground mb-6">Faça o diagnóstico de 5 minutos para gerar seu plano personalizado.</p>
            <Button size="lg" className="bg-gradient-cta shadow-glow" asChild>
              <Link to="/diagnostico">Começar teste grátis <ChevronRight className="w-5 h-5 ml-1" /></Link>
            </Button>
          </Card>
        </section>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <Navbar />
      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-12 md:py-16">
        <div className="text-center mb-10 animate-[fade-up_0.6s_ease-out]">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-success/15 text-success text-sm font-medium mb-4">
            <Sparkles className="w-4 h-4" /> Plano gerado com sucesso
          </div>
          <h1 className="text-4xl md:text-5xl font-bold mb-3">
            Seu nível: <span className="text-gradient">{plan.level}</span>
          </h1>
          <p className="text-muted-foreground max-w-xl mx-auto">
            Sua nota projetada hoje seria <strong>{plan.currentScore}</strong>. Com seu plano personalizado, você pode chegar a <strong className="text-primary">{plan.targetScore}+</strong> em 4 meses.
          </p>
        </div>

        {!user && (
          <Card className="p-5 mb-8 bg-gradient-card border-2 border-primary/30 flex flex-col md:flex-row items-center gap-4">
            <div className="flex-1">
              <h3 className="font-bold mb-1">📌 Salve seu resultado no seu perfil</h3>
              <p className="text-sm text-muted-foreground">Crie sua conta grátis para guardar suas respostas, plano e progresso em qualquer dispositivo.</p>
            </div>
            <Button asChild className="bg-gradient-cta shadow-glow w-full md:w-auto">
              <Link to="/auth">Salvar meu plano</Link>
            </Button>
          </Card>
        )}

        <div className="grid md:grid-cols-3 gap-4 mb-8">
          <Card className="p-6 bg-gradient-cta text-white shadow-glow">
            <Trophy className="w-8 h-8 mb-2" />
            <div className="text-sm opacity-90">Nota atual</div>
            <div className="text-4xl font-display font-bold">{plan.currentScore}</div>
          </Card>
          <Card className="p-6">
            <Target className="w-8 h-8 mb-2 text-primary" />
            <div className="text-sm text-muted-foreground">Meta sugerida</div>
            <div className="text-4xl font-display font-bold text-gradient">{plan.targetScore}</div>
          </Card>
          <Card className="p-6">
            <TrendingUp className="w-8 h-8 mb-2 text-success" />
            <div className="text-sm text-muted-foreground">Potencial de ganho</div>
            <div className="text-4xl font-display font-bold text-success">+{plan.targetScore - plan.currentScore}</div>
          </Card>
        </div>

        {(() => {
          const sorted = [...plan.scores].sort((a, b) => b.score - a.score);
          const fortes = sorted.slice(0, 2);
          const fracos = sorted.slice(-2).reverse();
          return (
            <div className="grid md:grid-cols-2 gap-4 mb-8">
              <Card className="p-6 border-success/30 bg-success/5">
                <div className="flex items-center gap-2 mb-3">
                  <TrendingUp className="w-5 h-5 text-success" />
                  <h3 className="font-bold">Seus pontos fortes 💪</h3>
                </div>
                <ul className="space-y-2">
                  {fortes.map((a) => (
                    <li key={a.key} className="flex justify-between text-sm">
                      <span className="font-medium">{a.name}</span>
                      <span className="font-bold text-success">{a.score}%</span>
                    </li>
                  ))}
                </ul>
              </Card>
              <Card className="p-6 border-destructive/30 bg-destructive/5">
                <div className="flex items-center gap-2 mb-3">
                  <Target className="w-5 h-5 text-destructive" />
                  <h3 className="font-bold">Pontos a melhorar 🎯</h3>
                </div>
                <ul className="space-y-2">
                  {fracos.map((a) => (
                    <li key={a.key} className="flex justify-between text-sm">
                      <span className="font-medium">{a.name}</span>
                      <span className="font-bold text-destructive">{a.score}%</span>
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
          );
        })()}

        <Card className="p-6 md:p-8 mb-8">
          <h2 className="font-bold text-xl mb-5">Seu desempenho por área</h2>
          <div className="space-y-5">
            {plan.scores.map((a) => {
              const Icon = AREA_ICON[a.key];
              return (
                <div key={a.key}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: a.color.replace(")", " / 0.12)") }}>
                        <Icon className="w-5 h-5" style={{ color: a.color }} />
                      </div>
                      <div>
                        <div className="font-semibold">{a.name}</div>
                        <div className="text-xs text-muted-foreground">{a.topic}</div>
                      </div>
                    </div>
                    <div className="font-bold text-lg">{a.score}%</div>
                  </div>
                  <div className="h-2.5 rounded-full bg-muted overflow-hidden">
                    <div className="h-full rounded-full transition-all duration-1000" style={{ width: `${a.score}%`, background: a.color }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="p-6 md:p-8 mb-8">
          <h2 className="font-bold text-xl mb-2">Suas missões de hoje 🎯</h2>
          <p className="text-sm text-muted-foreground mb-5">Geradas com base no seu diagnóstico — focadas onde você mais precisa.</p>
          <div className="space-y-2">
            {plan.missions.map((m) => (
              <div key={m.id} className="flex items-center justify-between p-3 rounded-xl border border-border">
                <div className="flex items-center gap-3">
                  {m.premium ? <Lock className="w-5 h-5 text-muted-foreground" /> : <Sparkles className="w-5 h-5 text-primary" />}
                  <div>
                    <div className="font-medium text-sm">{m.title}</div>
                    <div className="text-xs text-muted-foreground">{m.duration} min · +{m.xp} XP</div>
                  </div>
                </div>
                {m.premium && <span className="text-xs px-2 py-1 rounded-full bg-warning/15 text-warning-foreground font-semibold">PREMIUM</span>}
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-8 bg-gradient-card border-2 border-primary/20">
          <div className="flex flex-col md:flex-row items-center gap-6">
            <div className="flex-1">
              <h3 className="font-display font-bold text-2xl mb-2">Pronto pra começar? 🚀</h3>
              <p className="text-muted-foreground">Sua trilha já está te esperando no dashboard. Comece pela primeira missão e ganhe XP.</p>
            </div>
            <Button size="lg" className="bg-gradient-cta shadow-glow h-14 px-8 w-full md:w-auto" asChild>
              <Link to="/dashboard">Ir para o dashboard <ChevronRight className="w-5 h-5 ml-1" /></Link>
            </Button>
          </div>
        </Card>
      </section>
      <Footer />
    </div>
  );
}
