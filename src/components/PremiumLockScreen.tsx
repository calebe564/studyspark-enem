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
  /** Título principal - ex: "Esta aula é Premium" */
  title?: string;
  /** Frase de apoio sob o título */
  description?: string;
  /** Ícone temático ao topo (default: Lock) */
  icon?: ReactNode;
  /** Etiqueta da área bloqueada - ex: "Simulado", "Redação PRO" */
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
          ? "min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-10 bg-gradient-to-br from-background via-background to-primary/5"
          : "py-6"
      }
    >
      <Card
        className="relative w-full max-w-3xl overflow-hidden border-2 border-primary/30 shadow-glow"
        role="region"
        aria-label="Conteúdo bloqueado - assine o Premium"
      >
        {/* Glow header */}
        <div className="relative bg-gradient-cta text-white px-6 py-8 sm:px-10 sm:py-10 overflow-hidden">
          <div className="absolute inset-0 bg-gradient-glow opacity-40 pointer-events-none" />
          <div className="relative text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-white/15 backdrop-blur mb-4 animate-scale-in">
              {icon ?? <Lock className="w-8 h-8" aria-hidden="true" />}
            </div>

            <div className="flex items-center justify-center gap-2 flex-wrap mb-3">
              <Badge className="bg-white/20 text-white border-white/30 backdrop-blur">
                <AlertTriangle className="w-3 h-3 mr-1" /> ACESSO BLOQUEADO
              </Badge>
              {context && (
                <Badge variant="outline" className="border-white/40 text-white">
                  {context}
                </Badge>
              )}
            </div>

            <h1 className="font-display font-bold text-2xl sm:text-3xl md:text-4xl leading-tight mb-3">
              {title}
            </h1>
            <p className="text-white/90 text-sm sm:text-base max-w-xl mx-auto">
              {description}
            </p>
          </div>
        </div>

        <div className="px-6 py-7 sm:px-10 sm:py-8 bg-card">
          {/* Benefits grid */}
          <div
            className="grid sm:grid-cols-2 gap-x-5 gap-y-3 mb-6"
            aria-label="Benefícios do Premium"
          >
            {DEFAULT_BENEFITS.map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-start gap-2.5 text-sm">
                <div className="mt-0.5 w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4 text-primary" aria-hidden="true" />
                </div>
                <span className="leading-snug">
                  <Check className="inline w-3.5 h-3.5 text-emerald-500 mr-0.5 align-[-2px]" aria-hidden="true" />
                  {text}
                </span>
              </div>
            ))}
          </div>

          {/* Trust strip */}
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 mb-6 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-warning" aria-hidden="true" />
              Oferta por tempo limitado
            </span>
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
              7 dias de garantia
            </span>
            <span className="inline-flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
              Cancele quando quiser
            </span>
          </div>

          {/* CTAs */}
          <div className="flex flex-col sm:flex-row gap-3">
            <Button
              size="lg"
              asChild
              className="flex-1 bg-gradient-cta shadow-glow hover:opacity-90 text-base h-12 sm:h-14 animate-[pulse-glow_2.5s_ease-in-out_infinite]"
            >
              <Link to="/checkout" search={checkoutSearch} onClick={handleUpgradeClick}>
                <Crown className="w-5 h-5 mr-1.5" aria-hidden="true" />
                Desbloquear agora
                <ArrowRight className="w-5 h-5 ml-1.5" aria-hidden="true" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild className="h-12 sm:h-14">
              <Link to="/pricing">Comparar planos</Link>
            </Button>
          </div>

          <p className="text-center text-[11px] text-muted-foreground mt-4">
            Pagamento 100% seguro processado por Stripe · Você pode cancelar a qualquer momento
          </p>
        </div>
      </Card>
    </Wrapper>
  );
}
