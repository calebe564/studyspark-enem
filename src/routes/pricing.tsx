import { createFileRoute, Link } from "@tanstack/react-router";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Check,
  X,
  Sparkles,
  Zap,
  Crown,
  TrendingDown,
  ShieldCheck,
  Flame,
  CreditCard,
  Lock,
  HelpCircle,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: "Planos - PROVAZ" },
      {
        name: "description",
        content:
          "Conheça os planos PROVAZ Free, Premium e Elite. Aulas, simulados ilimitados, correções de redação e IA integrada para sua aprovação no ENEM.",
      },
      { property: "og:title", content: "Planos e preços PROVAZ — assinatura para o ENEM" },
      { property: "og:description", content: "Compare os planos PROVAZ: simulados ilimitados, correção de redação e IA de estudos. Comece grátis ou economize no anual." },
      { property: "og:url", content: "https://provazpro.com/pricing" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://provazpro.com/pricing" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Product",
          name: "PROVAZ",
          description:
            "Plataforma de preparação para o ENEM com plano de estudos personalizado, simulados com nota TRI, correção de redação e IA de estudos.",
          brand: { "@type": "Brand", name: "PROVAZ" },
          url: "https://provazpro.com/pricing",
          offers: [
            {
              "@type": "Offer",
              name: "PROVAZ Free",
              price: "0",
              priceCurrency: "BRL",
              availability: "https://schema.org/InStock",
              url: "https://provazpro.com/pricing",
            },
            {
              "@type": "Offer",
              name: "PROVAZ Premium",
              price: "39.90",
              priceCurrency: "BRL",
              availability: "https://schema.org/InStock",
              url: "https://provazpro.com/pricing",
            },
            {
              "@type": "Offer",
              name: "PROVAZ Elite",
              price: "59.90",
              priceCurrency: "BRL",
              availability: "https://schema.org/InStock",
              url: "https://provazpro.com/pricing",
            },
          ],
        }),
      },
    ],
  }),
  component: Pricing,
});

type Plan = {
  key: string;
  name: string;
  icon: typeof Sparkles;
  tagline: string;
  monthly: number;
  annualTotal: number;
  annualFrom?: number;
  features: { label: string; included: boolean }[];
  cta: string;
  ctaTo: string;
  highlight?: boolean;
  badge?: string;
  highlightColor?: string;
};

const FALLBACK_PLANS: Plan[] = [
  {
    key: "free",
    name: "PROVAZ Free",
    icon: Sparkles,
    tagline: "Comece sua jornada hoje, sem pagar nada.",
    monthly: 0,
    annualTotal: 0,
    ctaTo: "/auth",
    cta: "Começar Gratuitamente",
    features: [
      { label: "Acesso a aulas gratuitas selecionadas", included: true },
      { label: "1 simulado por mês", included: true },
      { label: "Banco de questões limitado", included: true },
      { label: "IA de estudos ilimitada", included: true },
      { label: "Recursos premium bloqueados", included: false },
    ],
  },
  {
    key: "premium",
    name: "PROVAZ Premium",
    icon: Zap,
    tagline: "O plano mais escolhido por quem busca aprovação.",
    monthly: 39.9,
    annualTotal: 297,
    annualFrom: 478.8,
    highlight: true,
    badge: "⭐ MAIS POPULAR",
    ctaTo: "/premium",
    cta: "Assinar Premium",
    features: [
      { label: "Todos os cursos liberados", included: true },
      { label: "Simulados ilimitados", included: true },
      { label: "Redações ilimitadas com correção", included: true },
      { label: "IA integrada", included: true },
    ],
  },
  {
    key: "elite",
    name: "PROVAZ Elite",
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
      { label: "Turmas especiais", included: true },
    ],
  },
];

function iconForSlug(slug: string): typeof Sparkles {
  if (slug.includes("elite")) return Crown;
  if (slug.includes("premium") || slug.includes("pro")) return Zap;
  return Sparkles;
}

function Pricing() {
  const [annual, setAnnual] = useState(true);
  const [dbPlans, setDbPlans] = useState<Plan[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    supabase
      .from("pricing_plans")
      .select("*")
      .eq("is_active", true)
      .order("display_order", { ascending: true })
      .then(({ data, error }) => {
        if (cancelled || error || !data || data.length === 0) return;
        const mapped: Plan[] = data.map((row) => {
          const benefits = Array.isArray(row.benefits) ? (row.benefits as string[]) : [];
          const isFree = Number(row.monthly_price) === 0 && Number(row.annual_price) === 0;
          return {
            key: row.slug,
            name: row.name,
            icon: iconForSlug(row.slug),
            tagline: row.tagline ?? "",
            monthly: Number(row.monthly_price),
            annualTotal: Number(row.annual_price),
            annualFrom: row.annual_from_price ? Number(row.annual_from_price) : undefined,
            highlight: row.is_highlighted,
            badge: row.badge ?? undefined,
            highlightColor: row.highlight_color,
            cta: row.cta_label ?? (isFree ? "Começar Gratuitamente" : `Assinar ${row.name}`),
            ctaTo: isFree ? "/auth" : "/checkout",
            features: benefits.map((b) => ({ label: b, included: true })),
          };
        });
        setDbPlans(mapped);
      });
    return () => { cancelled = true; };
  }, []);

  const plans: Plan[] = useMemo(() => dbPlans ?? FALLBACK_PLANS, [dbPlans]);

  const fmt = (v: number) => v.toFixed(2).replace(".", ",");

  // Reorder for mobile: Premium first (most important). Desktop uses grid order.
  const orderedForDesktop = plans;

  return (
    <div className="min-h-screen bg-muted/20">
      <Navbar />

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,hsl(var(--primary)/0.15),transparent_60%)]"
        />
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 md:pt-20 pb-6 text-center">
          <Badge variant="outline" className="mb-4 border-primary/40 text-primary">
            <Flame className="w-3 h-3 mr-1" /> + de 12.400 alunos estudando agora
          </Badge>
          <h1 className="text-4xl md:text-6xl font-display font-bold tracking-tight mb-4">
            Planos feitos para a sua{" "}
            <span className="text-gradient">aprovação</span>
          </h1>
          <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
            Comece grátis hoje. Cancele quando quiser. Sem letras miúdas.
          </p>

          {/* Toggle */}
          <div className="inline-flex items-center gap-1 mt-7 p-1 bg-card border rounded-full shadow-card">
            <button
              onClick={() => setAnnual(false)}
              className={`px-5 py-2 text-sm font-medium rounded-full transition-all ${
                !annual ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Mensal
            </button>
            <button
              onClick={() => setAnnual(true)}
              className={`px-5 py-2 text-sm font-medium rounded-full transition-all flex items-center gap-2 ${
                annual ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Anual
              <Badge className="bg-success text-white text-[10px] px-1.5 py-0">
                -38%
              </Badge>
            </button>
          </div>
        </div>
      </section>

      {/* Cards */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-12">
        <div className="grid md:grid-cols-3 gap-6 md:gap-5 items-stretch pt-8">
          {orderedForDesktop.map((p) => {
            const economy =
              annual && p.monthly > 0 ? Math.round(p.monthly * 12 - p.annualTotal) : 0;
            const economyPct =
              annual && p.monthly > 0
                ? Math.round(((p.monthly * 12 - p.annualTotal) / (p.monthly * 12)) * 100)
                : 0;

            return (
              <Card
                key={p.key}
                className={`relative p-6 md:p-7 flex flex-col transition-all duration-300 ${
                  p.highlight
                    ? "order-first md:order-none border-2 border-primary shadow-glow md:scale-[1.04] md:-translate-y-3 bg-gradient-card z-10"
                    : "hover:border-primary/30 hover:-translate-y-1 md:mt-2"
                }`}
              >
                {p.badge && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap">
                    <Badge
                      className={`text-white shadow-glow px-3 py-1 text-xs font-semibold ${
                        p.key === "elite"
                          ? "bg-gradient-to-r from-orange-500 to-red-500"
                          : "bg-gradient-cta"
                      }`}
                    >
                      {p.badge}
                    </Badge>
                  </div>
                )}

                <div className="flex items-center gap-2 mb-2">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                      p.highlight
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    <p.icon className="w-5 h-5" />
                  </div>
                  <h2 className="font-bold text-xl">{p.name}</h2>
                </div>
                <p className="text-sm text-muted-foreground mb-5 min-h-[40px]">
                  {p.tagline}
                </p>

                <div className="mb-2 min-h-[130px]">
                  {p.monthly === 0 ? (
                    <>
                      <div className="text-5xl font-display font-bold">R$ 0</div>
                      <div className="text-xs text-muted-foreground mt-2">
                        Para sempre. Sem cartão.
                      </div>
                    </>
                  ) : annual ? (
                    <>
                      <div className="flex items-baseline gap-1">
                        <span className="text-5xl font-display font-bold tracking-tight">
                          R$ {fmt(p.annualTotal / 12)}
                        </span>
                        <span className="text-sm text-muted-foreground">/mês</span>
                      </div>
                      {p.annualFrom ? (
                        <div className="text-xs text-muted-foreground mt-1">
                          <span className="line-through">De R$ {fmt(p.annualFrom)}</span>{" "}
                          por <span className="font-semibold text-foreground">R$ {fmt(p.annualTotal)}</span>/ano
                        </div>
                      ) : (
                        <div className="text-xs text-muted-foreground mt-1">
                          R$ {fmt(p.annualTotal)} cobrado anualmente
                        </div>
                      )}
                      {economy > 0 && (
                        <div className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-success bg-success/10 px-2 py-1 rounded-full">
                          <TrendingDown className="w-3 h-3" /> Economize R$ {economy}{" "}
                          ({economyPct}%) no ano
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <div className="flex items-baseline gap-1">
                        <span className="text-5xl font-display font-bold tracking-tight">
                          R$ {fmt(p.monthly)}
                        </span>
                        <span className="text-sm text-muted-foreground">/mês</span>
                      </div>
                      <div className="text-xs text-muted-foreground mt-2">
                        ou R$ {fmt(p.annualTotal)}/ano à vista
                      </div>
                      <button
                        onClick={() => setAnnual(true)}
                        className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                      >
                        <TrendingDown className="w-3 h-3" /> Mude para anual e economize{" "}
                        R$ {Math.round(p.monthly * 12 - p.annualTotal)}
                      </button>
                    </>
                  )}
                </div>

                <Button
                  className={`w-full mt-4 ${
                    p.highlight ? "bg-gradient-cta shadow-glow hover:opacity-95" : ""
                  }`}
                  variant={p.highlight ? "default" : p.key === "free" ? "outline" : "secondary"}
                  size="lg"
                  asChild
                >
                  {p.key === "free" ? (
                    <Link to="/auth">{p.cta}</Link>
                  ) : (
                    <Link
                      to="/checkout"
                      search={{
                        plan: `${p.key}_${annual ? "annual" : "monthly"}` as
                          | "premium_monthly"
                          | "premium_annual"
                          | "elite_monthly"
                          | "elite_annual",
                        source: "pricing",
                      }}
                    >
                      {p.cta}
                    </Link>
                  )}
                </Button>

                <div className="mt-6 space-y-2.5 flex-1">
                  {p.key !== "free" && (
                    <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                      {p.key === "elite" ? "Tudo do Premium e mais:" : "O que está incluído:"}
                    </div>
                  )}
                  {p.features.map((f) => (
                    <div key={f.label} className="flex items-start gap-2 text-sm">
                      {f.included ? (
                        <div className="w-5 h-5 rounded-full bg-success/15 flex items-center justify-center shrink-0 mt-0.5">
                          <Check className="w-3 h-3 text-success" strokeWidth={3} />
                        </div>
                      ) : (
                        <div className="w-5 h-5 rounded-full bg-muted flex items-center justify-center shrink-0 mt-0.5">
                          <X className="w-3 h-3 text-muted-foreground/60" />
                        </div>
                      )}
                      <span
                        className={
                          f.included
                            ? "text-foreground/90"
                            : "text-muted-foreground/60 line-through"
                        }
                      >
                        {f.label}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
            );
          })}
        </div>

        {/* Trust strip */}
        <div className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4" /> Pagamento 100% seguro
          </div>
          <div className="flex items-center gap-2">
            <CreditCard className="w-4 h-4" /> Pix, cartão e boleto
          </div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4" /> 7 dias de garantia
          </div>
        </div>

        {/* Garantias */}
        <div className="grid sm:grid-cols-3 gap-4 mt-12 max-w-4xl mx-auto">
          {[
            {
              icon: ShieldCheck,
              t: "7 dias de garantia",
              d: "Experimente. Se não gostar, devolvemos 100% do valor.",
            },
            {
              icon: Zap,
              t: "Cancele quando quiser",
              d: "Sem fidelidade, sem multa, sem perguntas.",
            },
            {
              icon: Crown,
              t: "Aprovação garantida",
              d: "Não passou? Ganhe mais 6 meses de acesso por nossa conta.",
            },
          ].map((g) => (
            <Card key={g.t} className="p-5 text-center">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-3">
                <g.icon className="w-5 h-5 text-primary" />
              </div>
              <div className="font-semibold text-sm mb-1">{g.t}</div>
              <div className="text-xs text-muted-foreground leading-relaxed">{g.d}</div>
            </Card>
          ))}
        </div>

        {/* Comparativo */}
        <Card className="mt-14 p-6 md:p-8 overflow-x-auto">
          <div className="text-center mb-6">
            <h2 className="font-display font-bold text-2xl md:text-3xl mb-2">
              Compare lado a lado
            </h2>
            <p className="text-sm text-muted-foreground">
              Veja exatamente o que cada plano oferece.
            </p>
          </div>
          <table className="w-full text-sm min-w-[640px]">
            <thead>
              <tr className="border-b">
                <th className="text-left py-3 font-medium text-muted-foreground">
                  Recurso
                </th>
                <th className="py-3 font-semibold">Free</th>
                <th className="py-3 font-semibold text-primary bg-primary/5 rounded-t-lg">
                  Premium ⭐
                </th>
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
                  <td className="py-3 text-center font-semibold bg-primary/5">
                    {row[2]}
                  </td>
                  <td className="py-3 text-center">{row[3]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        {/* FAQ */}
        <div className="mt-14 max-w-3xl mx-auto">
          <div className="text-center mb-6">
            <h2 className="font-display font-bold text-2xl md:text-3xl mb-2">
              Perguntas frequentes
            </h2>
            <p className="text-sm text-muted-foreground">
              Tudo o que você precisa saber antes de assinar.
            </p>
          </div>
          <div className="space-y-3">
            {[
              {
                q: "Posso cancelar a qualquer momento?",
                a: "Sim. Você cancela direto pela plataforma, sem multa e sem precisar falar com ninguém. O acesso continua até o fim do período já pago.",
              },
              {
                q: "Como funciona a garantia de 7 dias?",
                a: "Se em 7 dias você não amar a PROVAZ, devolvemos 100% do valor pago - sem perguntas e sem burocracia.",
              },
              {
                q: "Qual a diferença entre Premium e Elite?",
                a: "O Premium libera tudo da plataforma: aulas, simulados, redações, IA e certificados. O Elite adiciona correção e atendimento prioritários, turmas e eventos exclusivos, e acesso antecipado a novidades.",
              },
              {
                q: "Quais formas de pagamento são aceitas?",
                a: "Pix, cartão de crédito (em até 12x) e boleto. O acesso é liberado imediatamente após a confirmação.",
              },
              {
                q: "O plano anual vale mais a pena?",
                a: "Sim. No anual você paga o equivalente a cerca de 7 meses e ganha 12 - uma economia de até 38% em relação ao mensal.",
              },
            ].map((f) => (
              <details
                key={f.q}
                className="group rounded-xl border bg-card p-4 md:p-5 transition-colors hover:border-primary/30"
              >
                <summary className="flex items-center justify-between gap-4 cursor-pointer list-none">
                  <span className="font-semibold text-sm md:text-base flex items-center gap-2">
                    <HelpCircle className="w-4 h-4 text-primary shrink-0" />
                    {f.q}
                  </span>
                  <span className="text-primary text-xl leading-none transition-transform group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="text-sm text-muted-foreground mt-3 pl-6 leading-relaxed">
                  {f.a}
                </p>
              </details>
            ))}
          </div>
        </div>

        {/* CTA final */}
        <div className="relative text-center mt-16 p-8 md:p-12 rounded-3xl bg-gradient-card border overflow-hidden">
          <div
            aria-hidden
            className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,hsl(var(--primary)/0.18),transparent_70%)]"
          />
          <Badge className="bg-gradient-cta text-white mb-4">
            <Flame className="w-3 h-3 mr-1" /> Oferta por tempo limitado
          </Badge>
          <h2 className="text-2xl md:text-4xl font-display font-bold mb-3">
            Sua aprovação <span className="text-gradient">começa agora</span>
          </h2>
          <p className="text-muted-foreground mb-6 max-w-xl mx-auto">
            Mais de 12 mil alunos já estão estudando hoje. Não fique para trás.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button
              size="lg"
              className="bg-gradient-cta shadow-glow text-base px-8"
              asChild
            >
              <Link
                to="/checkout"
                search={{
                  plan: annual ? "premium_annual" : "premium_monthly",
                  source: "pricing",
                }}
              >
                Assinar Premium
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link to="/auth">Começar gratuitamente</Link>
            </Button>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
