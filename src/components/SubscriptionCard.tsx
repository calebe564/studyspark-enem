import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Crown, Sparkles, ExternalLink, AlertTriangle, CheckCircle2, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useSubscription, type SubscriptionStatus } from "@/hooks/useSubscription";
import { createPortalSession } from "@/utils/payments.functions";
import { getStripeEnvironment } from "@/lib/stripe";

const STATUS_LABEL: Record<SubscriptionStatus, string> = {
  active: "Ativa",
  trialing: "Em teste gratuito",
  past_due: "Pagamento pendente",
  canceled: "Cancelada",
  inactive: "Inativa",
};

const PLAN_LABEL: Record<string, string> = {
  pro_monthly: "Premium mensal",
  pro_yearly: "Premium anual",
  premium_monthly: "Premium mensal",
  premium_annual: "Premium anual",
  premium_yearly: "Premium anual",
  premium: "Premium",
  elite_monthly: "Elite mensal",
  elite_annual: "Elite anual",
  elite_yearly: "Elite anual",
  elite: "Elite",
};

function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  try {
    return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
  } catch {
    return null;
  }
}

export function SubscriptionCard() {
  const { isPremium, status, plan, currentPeriodEnd, cancelAtPeriodEnd, loading, subscription } = useSubscription();
  const openPortal = useServerFn(createPortalSession);
  const [portalLoading, setPortalLoading] = useState(false);

  if (loading) {
    return (
      <Card className="p-6 flex items-center gap-3 text-muted-foreground">
        <Loader2 className="w-5 h-5 animate-spin" />
        <span className="text-sm">Carregando informações da assinatura…</span>
      </Card>
    );
  }

  const periodEndLabel = formatDate(currentPeriodEnd);
  const planLabel = plan ? (PLAN_LABEL[plan] ?? plan) : isPremium ? "Premium" : "Free";

  const handlePortal = async () => {
    if (!subscription?.stripe_customer_id) {
      toast.error("Nenhuma assinatura encontrada para gerenciar.");
      return;
    }
    setPortalLoading(true);
    try {
      const url = await openPortal({
        data: {
          environment: getStripeEnvironment(),
          returnUrl: window.location.href,
        },
      });
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Não foi possível abrir o portal.";
      toast.error(message);
    } finally {
      setPortalLoading(false);
    }
  };

  // FREE / sem assinatura
  if (!subscription || status === "inactive") {
    return (
      <Card className="p-6 bg-gradient-to-br from-primary/5 to-transparent border-primary/20">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
            <Sparkles className="w-6 h-6 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <h3 className="font-display font-bold text-lg">Seu plano</h3>
              <Badge variant="outline">FREE</Badge>
            </div>
            <p className="text-sm text-muted-foreground mb-4">
              Desbloqueie aulas avançadas, simulados completos e correção de redação com IA.
            </p>
            <Button asChild className="bg-gradient-cta shadow-glow">
              <Link to="/pricing">
                <Crown className="w-4 h-4 mr-1.5" />
                Conhecer o Premium
              </Link>
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  // Status visual
  const isCanceledWithGrace = status === "canceled" && isPremium;
  const isPastDue = status === "past_due";
  const isEndingSoon = cancelAtPeriodEnd && isPremium;
  const isExpired = !isPremium && (status === "canceled" || status === "past_due");

  const accentClass = isPastDue || isExpired
    ? "from-destructive/10 border-destructive/30"
    : isCanceledWithGrace || isEndingSoon
      ? "from-amber-500/10 border-amber-500/30"
      : "from-primary/10 border-primary/30";

  const Icon = isPastDue || isExpired ? AlertTriangle : isCanceledWithGrace || isEndingSoon ? AlertTriangle : CheckCircle2;
  const iconColor = isPastDue || isExpired
    ? "text-destructive"
    : isCanceledWithGrace || isEndingSoon
      ? "text-amber-500"
      : "text-emerald-500";

  return (
    <Card className={`p-6 bg-gradient-to-br ${accentClass}`}>
      <div className="flex items-start gap-4">
        <div className="w-12 h-12 rounded-xl bg-background/60 flex items-center justify-center shrink-0">
          <Crown className="w-6 h-6 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <h3 className="font-display font-bold text-lg">Seu plano</h3>
            <Badge className="bg-primary/15 text-primary border-primary/30">
              {isPremium ? "PREMIUM" : "EXPIRADO"}
            </Badge>
            <Badge variant="outline" className="text-[10px] uppercase tracking-wide">
              {planLabel}
            </Badge>
          </div>

          <div className={`flex items-center gap-1.5 text-sm font-medium mb-1 ${iconColor}`}>
            <Icon className="w-4 h-4" />
            <span>{STATUS_LABEL[status]}</span>
          </div>

          <p className="text-sm text-muted-foreground mb-4">
            {isPastDue && "Seu último pagamento falhou. Atualize sua forma de pagamento para manter o acesso."}
            {isEndingSoon && periodEndLabel && `Cancelamento agendado - você mantém acesso até ${periodEndLabel}.`}
            {isCanceledWithGrace && periodEndLabel && `Assinatura cancelada - acesso ativo até ${periodEndLabel}.`}
            {!isEndingSoon && !isCanceledWithGrace && !isPastDue && !isExpired && periodEndLabel &&
              `Próxima cobrança em ${periodEndLabel}.`}
            {isExpired && "Sua assinatura encerrou. Reative para voltar a usar o Premium."}
          </p>

          <div className="flex flex-wrap gap-2">
            {isExpired ? (
              <Button asChild className="bg-gradient-cta shadow-glow">
                <Link to="/pricing">
                  <RefreshCw className="w-4 h-4 mr-1.5" />
                  Reativar assinatura
                </Link>
              </Button>
            ) : (
              <Button onClick={handlePortal} disabled={portalLoading}>
                {portalLoading ? (
                  <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                ) : (
                  <ExternalLink className="w-4 h-4 mr-1.5" />
                )}
                Gerenciar assinatura
              </Button>
            )}
            {isPastDue && (
              <Button variant="outline" asChild>
                <Link to="/pricing">Ver planos</Link>
              </Button>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}
