import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Lock, Sparkles, Crown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { usePlan } from "@/hooks/usePlan";
import {
  type FeatureKey,
  type PlanTier,
  getPlan,
  requiredTierFor,
} from "@/lib/plan-features";

interface FeatureGateProps {
  /** Feature exigida. Se ausente, usa `tier`. */
  feature?: FeatureKey;
  /** Tier mínimo exigido (alternativa a `feature`). */
  tier?: PlanTier;
  children: ReactNode;
  /** Custom fallback. Se omitido, mostra card de upgrade. */
  fallback?: ReactNode;
  /** Mostra nada quando bloqueado (em vez do card). */
  silent?: boolean;
}

/**
 * Bloqueia automaticamente recursos não incluídos no plano do usuário.
 *
 * <FeatureGate feature="ai.unlimited"> <ChatIA /> </FeatureGate>
 * <FeatureGate tier="elite"> <CorrecaoPrioritaria /> </FeatureGate>
 */
export function FeatureGate({
  feature,
  tier,
  children,
  fallback,
  silent,
}: FeatureGateProps) {
  const { can, requireTier, loading } = usePlan();

  if (loading) return null;

  const allowed = feature ? can(feature) : tier ? requireTier(tier) : true;
  if (allowed) return <>{children}</>;
  if (silent) return null;
  if (fallback !== undefined) return <>{fallback}</>;

  const target: PlanTier = feature ? requiredTierFor(feature) : tier ?? "premium";
  return <UpgradeCard target={target} />;
}

interface UpgradeCardProps {
  target: PlanTier;
  title?: string;
  description?: string;
}

export function UpgradeCard({ target, title, description }: UpgradeCardProps) {
  const targetPlan = getPlan(target);
  const Icon = target === "elite" ? Crown : Sparkles;
  const ctaPlanParam = target === "elite" ? "elite_monthly" : "premium_monthly";

  return (
    <Card className="border-dashed">
      <CardHeader className="text-center">
        <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
          <Lock className="h-6 w-6 text-primary" />
        </div>
        <CardTitle className="flex items-center justify-center gap-2">
          <Icon className="h-4 w-4" />
          {title ?? `Recurso ${targetPlan.label}`}
        </CardTitle>
        <CardDescription>
          {description ??
            `Disponível no plano ${targetPlan.label}. Faça upgrade para desbloquear.`}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex justify-center gap-2">
        <Button asChild>
          <Link to="/checkout" search={{ plan: ctaPlanParam, source: "feature-gate" }}>
            Fazer upgrade
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/pricing">Ver planos</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
