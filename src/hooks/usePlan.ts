import { useMemo } from "react";
import { useSubscription } from "@/hooks/useSubscription";
import {
  type FeatureKey,
  type PlanTier,
  PLANS,
  getPlan,
  hasFeature,
  meetsTier,
  requiredTierFor,
  resolvePlanTier,
} from "@/lib/plan-features";

/**
 * Hook central para checagem de permissões por plano.
 *
 * Uso:
 *   const { tier, can, requireTier, limits } = usePlan();
 *   if (!can("ai.unlimited")) return <UpgradeCTA target={requiredTierFor("ai.unlimited")} />
 */
export function usePlan() {
  const { plan, isActive, isFounder, loading } = useSubscription();

  const tier: PlanTier = useMemo(() => {
    if (isFounder) return "elite";
    return resolvePlanTier(plan, isActive);
  }, [plan, isActive, isFounder]);

  const definition = getPlan(tier);

  return {
    tier,
    plan: definition,
    label: definition.label,
    limits: definition.limits,
    loading,
    /** Verifica se o plano atual inclui a feature. */
    can: (feature: FeatureKey) => hasFeature(tier, feature),
    /** Verifica se o plano atual atende um nível mínimo. */
    requireTier: (required: PlanTier) => meetsTier(tier, required),
    /** Retorna o menor plano que destrava a feature. */
    upgradeTargetFor: (feature: FeatureKey) => requiredTierFor(feature),
    isFree: tier === "free",
    isPremium: tier === "premium",
    isElite: tier === "elite",
    allPlans: PLANS,
  };
}
