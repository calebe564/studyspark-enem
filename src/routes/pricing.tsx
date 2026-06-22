import { createFileRoute, Link } from "@tanstack/react-router";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Check, X, Sparkles, Zap, Crown, TrendingDown, ShieldCheck, Flame } from "lucide-react";
import { useState } from "react";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: "Planos — Norta Academy" },
      { name: "description", content: "Escolha seu plano e acelere sua aprovação no ENEM com a Norta Academy." },
    ],
  }),
  component: Pricing,
});

type Plan = {
  key: "free" | "premium" | "elite";
  name: string;
  icon: typeof Sparkles;
  tagline: string;
  monthly: number;
  annualTotal: number; // valor cheio anual (cobrado de uma vez)
  annualFrom?: number; // valor original anual para exibir desconto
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
      name: "Norta Free",
      icon: Sparkles,
      tagline: "Comece sua jornada hoje, sem pagar nada.",
      monthly: 0,
      annualTotal: 0,
      ctaTo: "/auth",
      cta: "Começar Gratuitamente",
      features: [
        { label: "Acesso a aulas gratuitas selecionadas", included: true },
        { label: "Conteúdo introdutório", included: true },
        { label: "1 simulado por mês", included: true },
        { label: "Banco de questões limitado", included: true },
        { label: "Ranking básico", included: true },
        { label: "Acesso parcial à plataforma", included: true },
        { label: "IA limitada", included: true },
        { label: "Recursos premium bloqueados", included: false },
      ],
    },
    {
      key: "premium",
      name: "Norta Premium",
      icon: Zap,
      tagline: "O plano mais popular para quem quer aprovação.",
      monthly: 39.9,
      annualTotal: 297,
      annualFrom: 478.8,
      highlight: true,
      badge: "⭐ MAIS POPULAR",
      ctaTo: "/premium",
      cta: "Assinar Premium",
      features: [
        { label: "Todos os cursos liberados", included: true },
        { label: "Todas as disciplinas do ENEM", included: true },
        { label: "Simulados ilimitados", included: true },
        { label: "Banco de questões completo", included: true },
        { label: "Redações ilimitadas", included: true },
        { label: "Correções de redação", included: true },
        { label: "Certificados", included: true },
        { label: "IA integrada", included: true },
        { label: "Ranking completo", included: true },
        { label: "Plano de estudos", included: true },
        { label: "Atualizações constantes", included: true },
      ],
    },
    {
      key: "elite",
      name: "Norta Elite",
      icon: Crown,
      tagline: "A melhor experiência para acelerar sua aprovação.",
      monthly: 59.9,
      annualTotal: 497,
      annualFrom: 718.8,
      badge: "🔥 MELHOR EXPERIÊNCIA",
      ctaTo: "/premium",
      cta: "Assinar Elite",
      features: [
        { label: "Tudo do Premium", included: true },
        { label: "Correção prioritária", included: true },
        { label: "Atendimento prioritário", included: true },
        { label: "Simulados exclusivos", included: true },
        { label: "Conteúdos avançados", included: true },
        { label: "Turmas especiais", included: true },
        { label: "Eventos exclusivos", included: true },
        { label: "Recursos liberados antecipadamente", included: true },
      ],
    },
  ];

  const fmt = (v: number) => v.toFixed(2).replace(".", ",");

  return (
    <div className="min-h-screen bg-muted/20">
      <Navbar />

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12 md:py-20">
        {/* Header */}
        <div className="text-center mb-10">
          <Badge variant="outline" className="mb-4 border-primary/40 text-primary">
            <Flame className="w-3 h-3 mr-1" /> + de 12.400 alunos estudando agora
          </Badge>
          <h1 className="text-3xl md:text-5xl font-display font-bold mb-4">
            Escolha o plano que vai te <span className="text-gradient">aprovar</span>
          </h1>
          <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
            Comece grátis hoje. Cancele quando quiser. Sem letras miúdas.
          </p>

          {/* Toggle anual/mensal */}
          <div className="inline-flex items-center gap-2 mt-6 p-1 bg-card border rounded-full shadow-card">
            <button
              onClick={() => setAnnual(false)}
              className={`px-4 py-2 text-sm rounded-full transition-all ${!annual ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
            >
              Mensal
            </button>
            <button
              onClick={() => setAnnual(true)}
              className={`px-4 py-2 text-sm rounded-full transition-all flex items-center gap-2 ${annual ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
            >
              Anual
              <Badge className="bg-success text-white text-[10px]">ECONOMIZE</Badge>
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
                className={`relative p-6 md:p-7 flex flex-col transition-all ${
                  p.highlight
                    ? "border-2 border-primary shadow-glow md:scale-105 md:-translate-y-2 bg-gradient-card"
                    : "hover:border-primary/30"
                }`}
              >
                {p.badge && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap">
                    <Badge className={`text-white shadow-glow px-3 py-1 ${p.key === "elite" ? "bg-gradient-to-r from-orange-500 to-red-500" : "bg-gradient-cta"}`}>
                      {p.badge}
                    </Badge>
                  </div>
                )}

                <div className="flex items-center gap-2 mb-2">
                  <p.icon className={`w-5 h-5 ${p.highlight ? "text-primary" : "text-muted-foreground"}`} />
                  <h3 className="font-bold text-xl">{p.name}</h3>
                </div>
                <p className="text-sm text-muted-foreground mb-5">{p.tagline}</p>

                <div className="mb-2 min-h-[110px]">
                  {p.monthly === 0 ? (
                    <div className="text-4xl font-display font-bold">R$ 0</div>
                  ) : (
                    <>
                      <div className="flex items-baseline gap-1">
                        <span className="text-4xl font-display font-bold">
                          R$ {fmt(p.monthly)}
                        </span>
                        <span className="text-sm text-muted-foreground">/mês</span>
                      </div>
                      {annual ? (
                        <>
                          {p.annualFrom ? (
                            <div className="text-xs text-muted-foreground mt-1 line-through">
                              De R$ {fmt(p.annualFrom)}
                            </div>
                          ) : null}
                          <div className="text-xs text-foreground mt-0.5 font-medium">
                            R$ {fmt(p.annualTotal)} cobrado anualmente
                          </div>
                        </>
                      ) : (
                        <div className="text-xs text-muted-foreground mt-1">
                          ou R$ {fmt(p.annualTotal)}/ano à vista
                        </div>
                      )}
                      {economy > 0 && annual && (
                        <div className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-success bg-success/10 px-2 py-1 rounded-full">
                          <TrendingDown className="w-3 h-3" /> Economize R$ {economy} no ano
                        </div>
                      )}
                    </>
                  )}
                </div>

                <Button
                  className={`w-full mt-3 ${p.highlight ? "bg-gradient-cta shadow-glow" : ""}`}
                  variant={p.highlight ? "default" : p.key === "free" ? "outline" : "secondary"}
                  size="lg"
                  asChild
                >
                  <Link to={p.ctaTo}>{p.cta}</Link>
                </Button>

                <div className="mt-6 space-y-2.5 flex-1">
                  {p.features.map((f) => (
                    <div key={f.label} className="flex items-start gap-2 text-sm">
                      {f.included ? (
                        <Check className="w-4 h-4 text-success shrink-0 mt-0.5" />
                      ) : (
                        <X className="w-4 h-4 text-muted-foreground/40 shrink-0 mt-0.5" />
                      )}
                      <span className={f.included ? "" : "text-muted-foreground/60 line-through"}>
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
        <div className="grid sm:grid-cols-3 gap-4 mt-10 max-w-4xl mx-auto text-center">
          {[
            { icon: ShieldCheck, t: "7 dias de garantia", d: "Não gostou? Devolvemos 100%." },
            { icon: Zap, t: "Cancele quando quiser", d: "Sem fidelidade. Sem multa." },
            { icon: Crown, t: "Aprovação garantida", d: "Não passou? +6 meses grátis." },
          ].map((g) => (
            <div key={g.t} className="p-4">
              <g.icon className="w-6 h-6 text-primary mx-auto mb-2" />
              <div className="font-semibold text-sm">{g.t}</div>
              <div className="text-xs text-muted-foreground">{g.d}</div>
            </div>
          ))}
        </div>

        {/* Comparativo */}
        <Card className="mt-12 p-6 md:p-8 overflow-x-auto">
          <h2 className="font-bold text-xl mb-5 text-center">Compare lado a lado</h2>
          <table className="w-full text-sm min-w-[560px]">
            <thead>
              <tr className="border-b">
                <th className="text-left py-3 font-medium text-muted-foreground">Recurso</th>
                <th className="py-3 font-semibold">Free</th>
                <th className="py-3 font-semibold text-primary">Premium</th>
                <th className="py-3 font-semibold">Elite</th>
              </tr>
            </thead>
            <tbody>
              {[
                ["Cursos e disciplinas", "Limitado", "Completo", "Completo"],
                ["Simulados", "1/mês", "Ilimitados", "Ilimitados + exclusivos"],
                ["Banco de questões", "Limitado", "Completo", "Completo"],
                ["Redações", "—", "Ilimitadas", "Ilimitadas + prioritárias"],
                ["Correção de redação", "—", "Sim", "Prioritária"],
                ["Certificados", "—", "Sim", "Sim"],
                ["IA integrada", "Limitada", "Sim", "Sim"],
                ["Ranking", "Básico", "Completo", "Completo"],
                ["Plano de estudos", "—", "Sim", "Sim"],
                ["Atendimento", "Padrão", "Padrão", "Prioritário"],
                ["Conteúdos avançados", "—", "—", "Sim"],
                ["Turmas e eventos exclusivos", "—", "—", "Sim"],
                ["Acesso antecipado a novidades", "—", "—", "Sim"],
              ].map((row) => (
                <tr key={row[0]} className="border-b last:border-0">
                  <td className="py-3 text-muted-foreground">{row[0]}</td>
                  <td className="py-3 text-center">{row[1]}</td>
                  <td className="py-3 text-center font-semibold bg-primary/5">{row[2]}</td>
                  <td className="py-3 text-center">{row[3]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        {/* CTA final */}
        <div className="text-center mt-12">
          <h3 className="text-2xl font-bold mb-3">Sua aprovação começa agora</h3>
          <p className="text-muted-foreground mb-5">
            Mais de 12 mil alunos já estão estudando hoje. Não fique para trás.
          </p>
          <Button size="lg" className="bg-gradient-cta shadow-glow text-lg px-8" asChild>
            <Link to="/diagnostico">Começar agora</Link>
          </Button>
        </div>
      </section>

      <Footer />
    </div>
  );
}
