import { Link, useLocation } from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import {
  Lock, Crown, Check, Sparkles, ShieldCheck, Flame, ArrowRight,
  Zap, GraduationCap, FileText, PenLine, BookOpen, AlertTriangle,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DEFAULT_PLAN, type CheckoutPlanKey } from "@/lib/checkout-plans";
import { track, trackFunnelStep, resolveContext } from "@/lib/analytics";

export interface PremiumLockScreenProps {
  /** Título principal — ex: "Esta aula é Premium" */
  title?: string;
  /** Frase de apoio sob o título */
  description?: string;
  /** Ícone temático ao topo (default: Lock) */
  icon?: ReactNode;
  /** Etiqueta da área bloqueada — ex: "Simulado", "Redação PRO" */
  context?: string;
  /** Variante visual: completa (página) ou compacta (inline) */
  variant?: "page" | "inline";
  /** Plano a ser pré-selecionado no checkout. Default: DEFAULT_PLAN */
  plan?: CheckoutPlanKey;
  /** Identificador da seção/feature que originou o upsell (ex: "aulas", "redacao", "simulados") */
  source?: string;
}

const DEFAULT_BENEFITS = [
  { icon: GraduationCap, text: "Aulas completas e trilhas avançadas" },
  { icon: FileText, text: "Simulados ENEM ilimitados com gabarito" },
  { icon: PenLine, text: "Correção de redação por IA com nota" },
  { icon: BookOpen, text: "Banco de 200+ temas e materiais exclusivos" },
  { icon: Zap, text: "IA tutora 24h e plano 100% personalizado" },
  { icon: ShieldCheck, text: "Garantia incondicional de 7 dias" },
];

export function PremiumLockScreen({
  title = "Conteúdo exclusivo Premium",
  description = "Desbloqueie agora e continue evoluindo sem limites para sua aprovação no ENEM.",
  icon,
  context,
  variant = "page",
  plan,
  source,
}: PremiumLockScreenProps) {
  const location = useLocation();
  const resolvedSource = source ?? "premium_gate";
  const resolvedPlan = plan ?? DEFAULT_PLAN;
  const analyticsContext = resolveContext(resolvedSource);
  const checkoutSearch = {
    plan: resolvedPlan,
    source: resolvedSource,
    from: location.pathname,
  };

  // Evento: visualização da tela de bloqueio (dispara apenas no mount).
  useEffect(() => {
    track("premium_lock_viewed", {
      context: analyticsContext,
      source: resolvedSource,
      from: location.pathname,
      plan: resolvedPlan,
      variant,
      label: context,
    });
    // Funil: bloqueio premium visto (segmentado por contexto)
    trackFunnelStep("premium_block_viewed", {
      context: analyticsContext,
      source: resolvedSource,
      from: location.pathname,
      plan: resolvedPlan,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUpgradeClick = () => {
    track("upgrade_clicked", {
      context: analyticsContext,
      source: resolvedSource,
      from: location.pathname,
      plan: resolvedPlan,
      cta: "desbloquear_agora",
    });
  };

  const Wrapper = variant === "page" ? "section" : "div";
  return (
    <Wrapper
      className={
        variant === "page"
          ? "min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12 bg-gradient-mesh"
          : "py-6"
      }
    >
      <Card
        className="relative w-full max-w-3xl overflow-hidden border border-gold/30 bg-gradient-card shadow-card"
        role="region"
        aria-label="Conteúdo bloqueado — assine o Premium"
      >
        {/* Editorial header */}
        <div className="relative px-6 py-10 sm:px-12 sm:py-14 overflow-hidden border-b border-border/60">
          <div className="absolute inset-0 bg-gradient-glow opacity-70 pointer-events-none" />
          <div className="relative text-center">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-full border border-gold/40 bg-background/40 backdrop-blur mb-6 north-glow">
              {icon ?? <Lock className="w-6 h-6 text-gold" aria-hidden="true" />}
            </div>

            <div className="flex items-center justify-center gap-3 flex-wrap mb-5">
              <span className="section-label">
                <AlertTriangle className="w-3 h-3" /> Acesso bloqueado
              </span>
              {context && (
                <span className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground border-l border-border/60 pl-3">
                  {context}
                </span>
              )}
            </div>

            <h1 className="font-display font-light text-3xl sm:text-4xl md:text-5xl leading-[1.1] mb-4">
              {title.includes("Premium") ? (
                <>
                  {title.split("Premium")[0]}
                  <em className="italic-gold">Premium</em>
                  {title.split("Premium")[1]}
                </>
              ) : title}
            </h1>
            <p className="text-muted-foreground text-sm sm:text-base max-w-xl mx-auto font-light">
              {description}
            </p>
          </div>
        </div>

        <div className="px-6 py-8 sm:px-12 sm:py-10">
          {/* Benefits grid */}
          <div
            className="grid sm:grid-cols-2 gap-x-8 gap-y-4 mb-8"
            aria-label="Benefícios do Premium"
          >
            {DEFAULT_BENEFITS.map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-start gap-3 text-sm font-light">
                <div className="mt-0.5 w-7 h-7 rounded-full border border-gold/30 bg-background/40 flex items-center justify-center shrink-0">
                  <Icon className="w-3.5 h-3.5 text-gold" aria-hidden="true" />
                </div>
                <span className="leading-snug pt-1">{text}</span>
              </div>
            ))}
          </div>

          <div className="gold-rule mb-8" />

          {/* Trust strip */}
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 mb-8 text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Flame className="w-3 h-3 text-gold" aria-hidden="true" />
              Oferta limitada
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3 h-3 text-gold" aria-hidden="true" />
              Garantia 7 dias
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="w-3 h-3 text-gold" aria-hidden="true" />
              Cancele quando quiser
            </span>
          </div>

          {/* CTAs */}
          <div className="flex flex-col sm:flex-row gap-3">
            <Button size="lg" asChild className="flex-1 h-12 sm:h-14">
              <Link to="/checkout" search={checkoutSearch} onClick={handleUpgradeClick}>
                <Crown className="w-4 h-4 mr-2" aria-hidden="true" />
                Desbloquear agora
                <ArrowRight className="w-4 h-4 ml-2" aria-hidden="true" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild className="h-12 sm:h-14">
              <Link to="/pricing">Comparar planos</Link>
            </Button>
          </div>

          <p className="text-center text-[10px] uppercase tracking-[0.25em] text-muted-foreground mt-6">
            Pagamento seguro · Stripe · Cancele a qualquer momento
          </p>
        </div>
      </Card>
    </Wrapper>
  );
}
