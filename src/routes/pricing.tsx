import { createFileRoute, Link } from "@tanstack/react-router";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Check, Sparkles, Zap, Crown } from "lucide-react";
import { useState } from "react";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: "Planos — Bom Estudo Enem" },
      { name: "description", content: "Escolha seu plano e acelere sua aprovação no ENEM." },
    ],
  }),
  component: Pricing,
});

function Pricing() {
  const [annual, setAnnual] = useState(true);
  const plans = [
    {
      name: "Free", icon: Sparkles, price: 0, priceA: 0, desc: "Comece sua jornada agora.",
      features: ["Diagnóstico completo", "Plano básico personalizado", "100 questões/mês", "Ranking semanal"],
      cta: "Começar grátis", to: "/diagnostico" as const, highlight: false,
    },
    {
      name: "Premium", icon: Zap, price: 39.9, priceA: 24.9, desc: "Para quem quer passar de verdade.",
      features: ["Tudo do Free", "Questões ilimitadas", "Simulados semanais corrigidos", "IA tira-dúvidas 24/7", "Trilha completa adaptativa", "Sem anúncios", "Modo offline"],
      cta: "Assinar Premium", to: "/premium" as const, highlight: true,
    },
    {
      name: "Elite", icon: Crown, price: 89.9, priceA: 59.9, desc: "Mentoria + tudo incluso.",
      features: ["Tudo do Premium", "Mentoria 1:1 mensal", "Correção de redação ilimitada", "Grupo VIP no Discord", "Aulas ao vivo semanais"],
      cta: "Quero ser Elite", to: "/premium" as const, highlight: false,
    },
  ];
  return (
    <div className="min-h-screen">
      <Navbar />
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 md:py-20">
        <div className="text-center mb-10">
          <h1 className="text-4xl md:text-5xl font-bold mb-3">Escolha o plano da sua <span className="text-gradient">aprovação</span></h1>
          <p className="text-muted-foreground max-w-xl mx-auto">Cancele quando quiser. Sem letras miúdas.</p>
          <div className="inline-flex items-center gap-3 mt-6 p-1 rounded-full bg-muted">
            <button onClick={() => setAnnual(false)} className={`px-4 py-2 rounded-full text-sm font-medium transition ${!annual ? "bg-card shadow" : "text-muted-foreground"}`}>Mensal</button>
            <button onClick={() => setAnnual(true)} className={`px-4 py-2 rounded-full text-sm font-medium transition ${annual ? "bg-card shadow" : "text-muted-foreground"}`}>
              Anual <span className="text-xs text-success ml-1">−38%</span>
            </button>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {plans.map((p) => (
            <Card key={p.name} className={`p-8 relative flex flex-col ${p.highlight ? "border-2 border-primary shadow-glow scale-105 bg-gradient-card" : ""}`}>
              {p.highlight && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-gradient-cta text-white text-xs font-semibold shadow-glow">MAIS POPULAR</div>
              )}
              <div className="flex items-center gap-2 mb-2">
                <p.icon className={`w-6 h-6 ${p.highlight ? "text-primary" : "text-muted-foreground"}`} />
                <h3 className="font-display font-bold text-2xl">{p.name}</h3>
              </div>
              <p className="text-sm text-muted-foreground mb-6">{p.desc}</p>
              <div className="mb-6">
                <div className="flex items-end gap-1">
                  <span className="text-4xl font-display font-bold">R$ {(annual ? p.priceA : p.price).toFixed(2).replace(".", ",")}</span>
                  <span className="text-muted-foreground text-sm pb-1">/mês</span>
                </div>
                {annual && p.price > 0 && <div className="text-xs text-muted-foreground">cobrado anualmente</div>}
              </div>
              <ul className="space-y-3 mb-8 flex-1">
                {p.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm">
                    <Check className="w-5 h-5 text-success shrink-0 mt-0.5" />{f}
                  </li>
                ))}
              </ul>
              <Button size="lg" className={`w-full ${p.highlight ? "bg-gradient-cta shadow-glow" : ""}`} variant={p.highlight ? "default" : "outline"} asChild>
                <Link to={p.to}>{p.cta}</Link>
              </Button>
            </Card>
          ))}
        </div>

        <div className="text-center mt-12 text-sm text-muted-foreground">
          🔒 Pagamento seguro · 7 dias de garantia · Cancele quando quiser
        </div>
      </section>
      <Footer />
    </div>
  );
}
