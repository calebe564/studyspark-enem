import { createFileRoute, Link } from "@tanstack/react-router";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Trophy, Target, TrendingUp, ChevronRight, Sparkles, Brain, BookOpen, Calculator, Globe } from "lucide-react";

export const Route = createFileRoute("/diagnostico")({
  head: () => ({
    meta: [
      { title: "Seu diagnóstico — Bom Estudo Enem" },
      { name: "description", content: "Veja o resultado do seu diagnóstico e desbloqueie seu plano de estudos personalizado." },
    ],
  }),
  component: Diagnostico,
});

function Diagnostico() {
  const areas = [
    { icon: Calculator, n: "Matemática", v: 42, c: "oklch(0.52 0.24 290)", t: "Foco em geometria e funções" },
    { icon: BookOpen, n: "Linguagens", v: 78, c: "oklch(0.58 0.20 250)", t: "Bom nível, polir interpretação" },
    { icon: Globe, n: "Ciências Humanas", v: 55, c: "oklch(0.68 0.20 285)", t: "Reforçar história contemporânea" },
    { icon: Brain, n: "Ciências da Natureza", v: 38, c: "oklch(0.60 0.22 270)", t: "Atenção em física e química" },
  ];
  return (
    <div className="min-h-screen">
      <Navbar />
      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-12 md:py-16">
        <div className="text-center mb-10 animate-[fade-up_0.6s_ease-out]">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-success/15 text-success text-sm font-medium mb-4">
            <Sparkles className="w-4 h-4" /> Diagnóstico concluído
          </div>
          <h1 className="text-4xl md:text-5xl font-bold mb-3">Seu nível atual: <span className="text-gradient">Iniciante+</span></h1>
          <p className="text-muted-foreground max-w-xl mx-auto">Sua nota projetada hoje seria <strong>612</strong>. Com seu plano personalizado, você pode chegar a <strong className="text-primary">780+</strong> em 4 meses.</p>
        </div>

        <div className="grid md:grid-cols-3 gap-4 mb-8">
          <Card className="p-6 bg-gradient-cta text-white shadow-glow">
            <Trophy className="w-8 h-8 mb-2" />
            <div className="text-sm opacity-90">Nota atual</div>
            <div className="text-4xl font-display font-bold">612</div>
          </Card>
          <Card className="p-6">
            <Target className="w-8 h-8 mb-2 text-primary" />
            <div className="text-sm text-muted-foreground">Meta sugerida</div>
            <div className="text-4xl font-display font-bold text-gradient">780</div>
          </Card>
          <Card className="p-6">
            <TrendingUp className="w-8 h-8 mb-2 text-success" />
            <div className="text-sm text-muted-foreground">Potencial de ganho</div>
            <div className="text-4xl font-display font-bold text-success">+168</div>
          </Card>
        </div>

        <Card className="p-6 md:p-8 mb-8">
          <h2 className="font-bold text-xl mb-5">Seu desempenho por área</h2>
          <div className="space-y-5">
            {areas.map((a) => (
              <div key={a.n}>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: `${a.c.replace(")", " / 0.12)")}` }}>
                      <a.icon className="w-5 h-5" style={{ color: a.c }} />
                    </div>
                    <div>
                      <div className="font-semibold">{a.n}</div>
                      <div className="text-xs text-muted-foreground">{a.t}</div>
                    </div>
                  </div>
                  <div className="font-bold text-lg">{a.v}%</div>
                </div>
                <div className="h-2.5 rounded-full bg-muted overflow-hidden">
                  <div className="h-full rounded-full transition-all duration-1000" style={{ width: `${a.v}%`, background: a.c }} />
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-8 bg-gradient-card border-2 border-primary/20">
          <div className="flex flex-col md:flex-row items-center gap-6">
            <div className="flex-1">
              <h3 className="font-display font-bold text-2xl mb-2">Seu plano personalizado está pronto 🎯</h3>
              <p className="text-muted-foreground">Trilha de 16 semanas com aulas, exercícios e simulados desenhados para você atingir 780+.</p>
            </div>
            <Button size="lg" className="bg-gradient-cta shadow-glow h-14 px-8 w-full md:w-auto" asChild>
              <Link to="/dashboard">Ver meu plano <ChevronRight className="w-5 h-5 ml-1" /></Link>
            </Button>
          </div>
        </Card>
      </section>
      <Footer />
    </div>
  );
}
