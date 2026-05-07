import { createFileRoute, Link } from "@tanstack/react-router";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Check, X, Sparkles, Zap, Crown, Star, TrendingDown, ShieldCheck } from "lucide-react";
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

type Plan = {
  key: "free" | "intermediario" | "premium";
  name: string;
  icon: typeof Sparkles;
  tagline: string;
  monthly: number;
  annual: number; // preço/mês na cobrança anual
  features: { label: string; included: boolean }[];
  cta: string;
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
      tagline: "Comece sua jornada hoje.",
      monthly: 0,
      annual: 0,
      features: [
        { label: "Teste de nível inicial", included: true },
        { label: "3 aulas por semana", included: true },
        { label: "Plano básico", included: true },
        { label: "Ranking semanal", included: true },
        { label: "Simulados ENEM completos", included: false },
        { label: "Correção de redação", included: false },
        { label: "Mentoria com aprovados", included: false },
      ],
      cta: "Começar grátis",
    },
    {
      key: "intermediario",
      name: "Intermediário",
      icon: Zap,
      tagline: "O plano que aprova.",
      monthly: 49.9,
      annual: 29.9,
      highlight: true,
      badge: "MAIS ESCOLHIDO",
      features: [
        { label: "Tudo do Free", included: true },
        { label: "Acesso completo às aulas", included: true },
        { label: "Plano de estudo 100% personalizado", included: true },
        { label: "Simulados ENEM ilimitados", included: true },
        { label: "Correção de redação por IA", included: true },
        { label: "IA tira-dúvidas 24/7", included: true },
        { label: "Mentoria 1:1 com aprovados", included: false },
      ],
      cta: "Quero esse plano",
    },
    {
      key: "premium",
      name: "Premium",
      icon: Crown,
      tagline: "Aprovação acelerada.",
      monthly: 99.9,
      annual: 69.9,
      features: [
        { label: "Tudo do Intermediário", included: true },
        { label: "Mentoria 1:1 com aprovados", included: true },
        { label: "Correção avançada por professores", included: true },
        { label: "Plano de redação semanal", included: true },
        { label: "Simulados com cronômetro real", included: true },
        { label: "Grupo VIP de estudo", included: true },
        { label: "Garantia: aprovou ou + 6 meses grátis", included: true },
      ],
      cta: "Quero o Premium",
    },
  ];

  return (
    <div className="min-h-screen bg-muted/20">
      <Navbar />

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12 md:py-20">
        {/* Header */}
        <div className="text-center mb-10">
          <Badge variant="outline" className="mb-4 border-primary/40 text-primary">
            <Star className="w-3 h-3 mr-1 fill-current" /> + de 12.400 alunos estudando agora
          </Badge>
          <h1 className="text-3xl md:text-5xl font-display font-bold mb-4">
            Escolha o plano que vai te <span className="text-gradient">aprovar</span>
          </h1>
          <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
            Comece grátis hoje. Cancele quando quiser. Sem letras miúdas.
          </p>

          {/* Toggle anual/mensal */}
          <div className="inline-flex items-center gap-3 mt-6 p-1 bg-card border rounded-full shadow-card">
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
              <Badge className="bg-success text-white text-[10px]">-40%</Badge>
            </button>
          </div>
        </div>

        {/* Cards */}
        <div className="grid md:grid-cols-3 gap-6 items-stretch">
          {plans.map((p) => {
            const price = annual ? p.annual : p.monthly;
            const economy = annual && p.monthly > 0
              ? Math.round((p.monthly - p.annual) * 12)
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
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <Badge className="bg-gradient-cta text-white shadow-glow px-3 py-1">
                      <Star className="w-3 h-3 mr-1 fill-current" /> {p.badge}
                    </Badge>
                  </div>
                )}

                <div className="flex items-center gap-2 mb-2">
                  <p.icon className={`w-5 h-5 ${p.highlight ? "text-primary" : "text-muted-foreground"}`} />
                  <h3 className="font-bold text-xl">{p.name}</h3>
                </div>
                <p className="text-sm text-muted-foreground mb-5">{p.tagline}</p>

                <div className="mb-2">
                  {price === 0 ? (
                    <div className="text-4xl font-display font-bold">Grátis</div>
                  ) : (
                    <>
                      <div className="flex items-baseline gap-1">
                        <span className="text-4xl font-display font-bold">
                          R$ {price.toFixed(2).replace(".", ",")}
                        </span>
                        <span className="text-sm text-muted-foreground">/mês</span>
                      </div>
                      {annual && (
                        <div className="text-xs text-muted-foreground mt-1">
                          cobrado anualmente · R$ {(p.annual * 12).toFixed(2).replace(".", ",")}
                        </div>
                      )}
                      {!annual && p.monthly > 0 && (
                        <div className="text-xs text-muted-foreground mt-1 line-through opacity-60">
                          De R$ {(p.monthly * 1.4).toFixed(2).replace(".", ",")}
                        </div>
                      )}
                    </>
                  )}
                  {economy > 0 && (
                    <div className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-success bg-success/10 px-2 py-1 rounded-full">
                      <TrendingDown className="w-3 h-3" /> Economize R$ {economy} no ano
                    </div>
                  )}
                </div>

                <Button
                  className={`w-full mt-5 ${p.highlight ? "bg-gradient-cta shadow-glow" : ""}`}
                  variant={p.highlight ? "default" : p.key === "free" ? "outline" : "secondary"}
                  size="lg"
                  asChild
                >
                  <Link to={p.key === "free" ? "/diagnostico" : "/premium"}>
                    {p.cta}
                  </Link>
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

        {/* Comparativo rápido */}
        <Card className="mt-12 p-6 md:p-8 overflow-x-auto">
          <h2 className="font-bold text-xl mb-5 text-center">Compare os planos</h2>
          <table className="w-full text-sm min-w-[500px]">
            <thead>
              <tr className="border-b">
                <th className="text-left py-3 font-medium text-muted-foreground">Recurso</th>
                <th className="py-3 font-semibold">Free</th>
                <th className="py-3 font-semibold text-primary">Intermediário</th>
                <th className="py-3 font-semibold">Premium</th>
              </tr>
            </thead>
            <tbody>
              {[
                ["Aulas", "Limitadas", "Completo", "Completo"],
                ["Plano personalizado", "Básico", "Avançado", "Avançado"],
                ["Simulados ENEM", "—", "Ilimitados", "Ilimitados"],
                ["Correção de redação", "—", "Por IA", "IA + professor"],
                ["Mentoria 1:1", "—", "—", "Sim"],
                ["Garantia de aprovação", "—", "—", "Sim"],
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
          <p className="text-muted-foreground mb-5">Mais de 12 mil alunos já estão estudando hoje. Não fique para trás.</p>
          <Button size="lg" className="bg-gradient-cta shadow-glow text-lg px-8" asChild>
            <Link to="/diagnostico">Começar agora</Link>
          </Button>
        </div>
      </section>

      <Footer />
    </div>
  );
}
