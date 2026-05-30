import { createFileRoute, Link } from "@tanstack/react-router";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Check, X, Sparkles, Zap, Crown, Star, TrendingDown, ShieldCheck, Flame } from "lucide-react";
import { useState } from "react";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: "Planos — Norta" },
      { name: "description", content: "Escolha seu plano e acelere sua aprovação no ENEM com a Norta." },
    ],
  }),
  component: Pricing,
});

type Plan = {
  key: "free" | "focus" | "elite";
  name: string;
  icon: typeof Sparkles;
  tagline: string;
  monthly: number;
  annualTotal: number; // valor cheio anual (cobrado de uma vez)
  features: { label: string; included: boolean }[];
  cta: string;
  ctaTo: string;
  highlight?: boolean;
  badge?: string;
};

function Pricing() {
  const [annual, setAnnual] = useState(true);

  const plans: Plan[] = [
    {
      key: "free",
      name: "Free",
      icon: Sparkles,
      tagline: "Comece sua jornada hoje, sem pagar nada.",
      monthly: 0,
      annualTotal: 0,
      ctaTo: "/diagnostico",
      cta: "Começar grátis",
      features: [
        { label: "Teste inicial de nível", included: true },
        { label: "Algumas aulas liberadas", included: true },
        { label: "Recursos limitados", included: true },
        { label: "Plano personalizado", included: false },
        { label: "Simulados completos", included: false },
        { label: "Banco de questões", included: false },
        { label: "Correção de redação", included: false },
        { label: "Mentoria + Grupo VIP", included: false },
      ],
    },
    {
      key: "focus",
      name: "Focus",
      icon: Zap,
      tagline: "O plano que aprova de verdade.",
      monthly: 39.9,
      annualTotal: 297,
      highlight: true,
      badge: "MAIS ESCOLHIDO",
      ctaTo: "/premium",
      cta: "Quero o Focus",
      features: [
        { label: "Plano de estudo personalizado", included: true },
        { label: "Aulas completas (todas as matérias)", included: true },
        { label: "Simulados ENEM ilimitados", included: true },
        { label: "Banco de questões + gabarito comentado", included: true },
        { label: "Cronograma inteligente automático", included: true },
        { label: "Gamificação: XP, níveis e ranking", included: true },
        { label: "Correção de redação", included: false },
        { label: "Mentoria + Grupo VIP", included: false },
      ],
    },
    {
      key: "elite",
      name: "Elite",
      icon: Crown,
      tagline: "Aprovação acelerada, com mentoria humana.",
      monthly: 79.9,
      annualTotal: 597,
      ctaTo: "/premium",
      cta: "Quero o Elite",
      features: [
        { label: "Tudo do Focus", included: true },
        { label: "Correção de redação ilimitada", included: true },
        { label: "IA de estudos 24/7 (tira-dúvidas)", included: true },
        { label: "Mentoria 1:1 com aprovados", included: true },
        { label: "Grupo VIP de estudo no WhatsApp", included: true },
        { label: "Plano de redação semanal", included: true },
        { label: "Garantia: aprovou ou +6 meses grátis", included: true },
        { label: "Acesso prioritário a novos conteúdos", included: true },
      ],
    },
  ];

  const fmt = (v: number) => v.toFixed(2).replace(".", ",");

  return (
    <div className="min-h-screen bg-gradient-mesh">
      <Navbar />

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16 md:py-24">
        {/* Header */}
        <div className="text-center mb-14">
          <span className="section-label justify-center mb-6">Norta · Planos</span>
          <h1 className="font-display text-4xl md:text-6xl font-light mb-5 leading-[1.05]">
            Escolha a rota que vai te <em className="italic-gold">aprovar</em>
          </h1>
          <p className="text-muted-foreground text-base md:text-lg max-w-2xl mx-auto font-light">
            Comece grátis hoje. Cancele quando quiser. Sem letras miúdas.
          </p>

          {/* Toggle anual/mensal */}
          <div className="inline-flex items-center gap-1 mt-8 p-1 bg-card border border-border/60 rounded-md">
            <button
              onClick={() => setAnnual(false)}
              className={`px-5 py-2 text-xs uppercase tracking-[0.25em] rounded-sm transition-all ${!annual ? "bg-gold text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              Mensal
            </button>
            <button
              onClick={() => setAnnual(true)}
              className={`px-5 py-2 text-xs uppercase tracking-[0.25em] rounded-sm transition-all flex items-center gap-2 ${annual ? "bg-gold text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              Anual
              <span className="text-[9px] tracking-[0.2em] text-gold-light bg-background/30 px-1.5 py-0.5 rounded">−25%</span>
            </button>
          </div>
        </div>

        {/* Cards */}
        <div className="grid md:grid-cols-3 gap-6 items-stretch">
          {plans.map((p) => {
            const economy = annual && p.monthly > 0
              ? Math.round(p.monthly * 12 - p.annualTotal)
              : 0;

            return (
              <Card
                key={p.key}
                className={`relative p-7 md:p-8 flex flex-col transition-all ${
                  p.highlight
                    ? "border border-gold/60 md:-translate-y-3 bg-gradient-card shadow-card"
                    : "border-border/60 hover:border-gold/40"
                }`}
              >
                {p.badge && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap">
                    <span className="bg-gold text-primary-foreground text-[9px] tracking-[0.3em] uppercase px-3 py-1.5 rounded-sm inline-flex items-center gap-1.5">
                      <Star className="w-2.5 h-2.5 fill-current" /> {p.badge}
                    </span>
                  </div>
                )}

                <div className="flex items-center gap-2 mb-3">
                  <p.icon className={`w-4 h-4 ${p.highlight ? "text-gold" : "text-muted-foreground"}`} />
                  <span className="section-label !text-[10px] !tracking-[0.4em]">{p.name}</span>
                </div>
                <p className="font-display text-xl font-light mb-6 leading-snug">{p.tagline}</p>

                <div className="mb-6 min-h-[110px]">
                  {p.monthly === 0 ? (
                    <div className="font-display text-5xl font-light">R$ 0</div>
                  ) : (
                    <>
                      <div className="flex items-baseline gap-1">
                        <span className="font-display text-5xl font-light">
                          R$ {fmt(p.monthly)}
                        </span>
                        <span className="text-xs text-muted-foreground uppercase tracking-widest ml-2">/mês</span>
                      </div>
                      {annual ? (
                        <div className="text-xs text-muted-foreground mt-2 font-light">
                          R$ {fmt(p.annualTotal)} cobrado anualmente
                        </div>
                      ) : (
                        <div className="text-xs text-muted-foreground mt-2 font-light">
                          ou R$ {fmt(p.annualTotal)}/ano à vista
                        </div>
                      )}
                      {economy > 0 && annual && (
                        <div className="mt-3 inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.25em] text-gold border border-gold/30 px-2.5 py-1 rounded-sm">
                          <TrendingDown className="w-3 h-3" /> Economize R$ {economy} no ano
                        </div>
                      )}
                    </>
                  )}
                </div>

                <Button
                  className="w-full"
                  variant={p.highlight ? "default" : "outline"}
                  size="lg"
                  asChild
                >
                  <Link to={p.ctaTo}>{p.cta}</Link>
                </Button>

                <div className="mt-8 pt-6 border-t border-border/40 space-y-3 flex-1">
                  {p.features.map((f) => (
                    <div key={f.label} className="flex items-start gap-2.5 text-sm font-light">
                      {f.included ? (
                        <Check className="w-3.5 h-3.5 text-gold shrink-0 mt-1" />
                      ) : (
                        <X className="w-3.5 h-3.5 text-muted-foreground/40 shrink-0 mt-1" />
                      )}
                      <span className={f.included ? "" : "text-muted-foreground/50 line-through"}>
                        {f.label}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
            );
          })}
        </div>

        {/* Garantias */}
        <div className="grid sm:grid-cols-3 gap-4 mt-16 max-w-4xl mx-auto">
          {[
            { icon: ShieldCheck, t: "7 dias de garantia", d: "Não gostou? Devolvemos 100%." },
            { icon: Zap, t: "Cancele quando quiser", d: "Sem fidelidade. Sem multa." },
            { icon: Crown, t: "Aprovação garantida", d: "Não passou? +6 meses grátis." },
          ].map((g) => (
            <div key={g.t} className="p-5 text-center border border-border/40 rounded-md bg-card/40">
              <g.icon className="w-4 h-4 text-gold mx-auto mb-3" />
              <div className="font-display text-base font-light mb-1">{g.t}</div>
              <div className="text-xs text-muted-foreground font-light">{g.d}</div>
            </div>
          ))}
        </div>

        {/* Comparativo */}
        <Card className="mt-16 p-6 md:p-10 overflow-x-auto bg-gradient-card border-border/60">
          <span className="section-label justify-center mb-2 w-full">Comparativo</span>
          <h2 className="font-display text-2xl font-light mb-8 text-center">Lado a lado</h2>
          <table className="w-full text-sm min-w-[560px]">
            <thead>
              <tr className="border-b border-border/60">
                <th className="text-left py-4 text-[10px] uppercase tracking-[0.3em] text-muted-foreground font-normal">Recurso</th>
                <th className="py-4 text-[10px] uppercase tracking-[0.3em] text-muted-foreground font-normal">Free</th>
                <th className="py-4 text-[10px] uppercase tracking-[0.3em] text-gold font-normal">Focus</th>
                <th className="py-4 text-[10px] uppercase tracking-[0.3em] text-muted-foreground font-normal">Elite</th>
              </tr>
            </thead>
            <tbody>
              {[
                ["Aulas completas", "Limitadas", "Sim", "Sim"],
                ["Plano personalizado", "—", "Sim", "Sim"],
                ["Simulados ilimitados", "—", "Sim", "Sim"],
                ["Banco de questões", "—", "Sim", "Sim"],
                ["Cronograma inteligente", "—", "Sim", "Sim"],
                ["Gamificação (XP / Ranking)", "Básica", "Completa", "Completa"],
                ["Correção de redação", "—", "—", "Ilimitada"],
                ["IA de estudos 24/7", "—", "—", "Sim"],
                ["Mentoria 1:1", "—", "—", "Sim"],
                ["Grupo VIP", "—", "—", "Sim"],
              ].map((row) => (
                <tr key={row[0]} className="border-b border-border/30 last:border-0">
                  <td className="py-3.5 text-muted-foreground font-light">{row[0]}</td>
                  <td className="py-3.5 text-center font-light text-muted-foreground">{row[1]}</td>
                  <td className="py-3.5 text-center bg-gold/[0.03]">{row[2]}</td>
                  <td className="py-3.5 text-center font-light">{row[3]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        {/* CTA final */}
        <div className="text-center mt-20">
          <span className="section-label justify-center mb-5">Sua jornada</span>
          <h3 className="font-display text-3xl md:text-4xl font-light mb-4">
            Comece <em className="italic-gold">agora</em>
          </h3>
          <p className="text-muted-foreground font-light mb-7 max-w-md mx-auto">
            Mais de 12 mil alunos já estão estudando hoje. Não fique para trás.
          </p>
          <Button size="lg" asChild>
            <Link to="/diagnostico">Fazer diagnóstico</Link>
          </Button>
        </div>
      </section>

      <Footer />
    </div>
  );
}
