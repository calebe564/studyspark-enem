import { createFileRoute, Link } from "@tanstack/react-router";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Lock, Check, Sparkles, Zap, ChevronRight } from "lucide-react";

export const Route = createFileRoute("/premium")({
  head: () => ({
    meta: [
      { title: "Conteúdo Premium — Bom Estudo Enem" },
      { name: "description", content: "Desbloqueie simulados, IA e o plano completo virando Premium." },
    ],
  }),
  component: Premium,
});

function Premium() {
  return (
    <div className="min-h-screen">
      <Navbar />
      <section className="max-w-4xl mx-auto px-4 sm:px-6 py-12 md:py-20">
        <Card className="overflow-hidden border-2 border-primary/30 shadow-glow">
          <div className="bg-gradient-cta text-white p-8 md:p-12 text-center relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-glow opacity-50" />
            <div className="relative">
              <div className="w-20 h-20 mx-auto rounded-3xl bg-white/15 backdrop-blur flex items-center justify-center mb-5 animate-[float_6s_ease-in-out_infinite]">
                <Lock className="w-10 h-10 text-white" />
              </div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold mb-4">
                <Sparkles className="w-3 h-3" /> CONTEÚDO PREMIUM
              </div>
              <h1 className="text-3xl md:text-5xl font-bold mb-3">Você desbloqueou seu próximo nível 🚀</h1>
              <p className="text-white/90 max-w-lg mx-auto">Continue avançando com acesso completo a simulados, IA tira-dúvidas e sua trilha personalizada inteira.</p>
            </div>
          </div>

          <div className="p-8 md:p-12">
            <div className="grid md:grid-cols-2 gap-4 mb-8">
              {[
                "Questões ilimitadas com correção comentada",
                "Simulados semanais oficiais",
                "IA tira-dúvidas 24/7 por matéria",
                "Trilha completa adaptativa de 16 semanas",
                "Modo offline para estudar onde quiser",
                "Sem anúncios, sem distrações",
              ].map((f) => (
                <div key={f} className="flex items-start gap-2">
                  <div className="w-6 h-6 rounded-full bg-success/15 flex items-center justify-center shrink-0 mt-0.5">
                    <Check className="w-4 h-4 text-success" />
                  </div>
                  <span className="text-sm">{f}</span>
                </div>
              ))}
            </div>

            <div className="bg-gradient-card rounded-2xl p-6 mb-6 border border-primary/20">
              <div className="flex items-center justify-between flex-wrap gap-4">
                <div>
                  <div className="text-sm text-muted-foreground line-through">De R$ 39,90/mês</div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-display font-bold text-gradient">R$ 24,90</span>
                    <span className="text-sm text-muted-foreground">/mês no anual</span>
                  </div>
                  <div className="text-xs text-success font-semibold mt-1">⚡ Oferta válida por 24h</div>
                </div>
                <Button size="lg" className="bg-gradient-cta shadow-glow h-14 px-8 animate-[pulse-glow_2.5s_ease-in-out_infinite]" asChild>
                  <Link to="/pricing">
                    <Zap className="w-5 h-5 mr-1" /> Virar Premium <ChevronRight className="w-5 h-5 ml-1" />
                  </Link>
                </Button>
              </div>
            </div>

            <div className="text-center">
              <Link to="/dashboard" className="text-sm text-muted-foreground hover:text-primary transition-colors">
                Voltar ao dashboard
              </Link>
              <div className="text-xs text-muted-foreground mt-3">🔒 7 dias de garantia · Cancele quando quiser</div>
            </div>
          </div>
        </Card>

        <div className="grid md:grid-cols-3 gap-4 mt-8 text-center">
          {[
            { v: "+180", l: "pontos em média no ENEM" },
            { v: "94%", l: "dos premium aprovam" },
            { v: "4.9★", l: "avaliação dos alunos" },
          ].map(s => (
            <Card key={s.l} className="p-5">
              <div className="text-2xl font-display font-bold text-gradient">{s.v}</div>
              <div className="text-xs text-muted-foreground mt-1">{s.l}</div>
            </Card>
          ))}
        </div>
      </section>
      <Footer />
    </div>
  );
}
