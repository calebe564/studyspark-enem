// Sistema central de permissões baseado no plano do usuário.
// Edite este arquivo para ajustar limites e features por plano.

export type PlanTier = "free" | "premium" | "elite";

export type FeatureKey =
  // Conteúdo
  | "courses.full"
  | "courses.exclusive"
  // Simulados
  | "simulados.unlimited"
  // IA
  | "ai.unlimited"
  // Redações
  | "essays.submit"
  | "essays.priority_review"
  // Certificados
  | "certificates.issue"
  // Benefícios
  | "benefits.advanced";

export interface PlanLimits {
  // -1 = ilimitado
  coursesPerMonth: number;
  simuladosPerMonth: number;
  aiMessagesPerDay: number;
  essaysPerMonth: number;
}

export interface PlanDefinition {
  tier: PlanTier;
  label: string;
  features: ReadonlySet<FeatureKey>;
  limits: PlanLimits;
}

// IA é ilimitada para TODOS os alunos autenticados, em qualquer plano.
const FREE_FEATURES: FeatureKey[] = ["ai.unlimited"];

const PREMIUM_FEATURES: FeatureKey[] = [
  "courses.full",
  "simulados.unlimited",
  "ai.unlimited",
  "essays.submit",
  "certificates.issue",
];

const ELITE_FEATURES: FeatureKey[] = [
  ...PREMIUM_FEATURES,
  "essays.priority_review",
  "courses.exclusive",
  "benefits.advanced",
];

export const PLANS: Record<PlanTier, PlanDefinition> = {
  free: {
    tier: "free",
    label: "PROVAZ Free",
    features: new Set(FREE_FEATURES),
    limits: {
      coursesPerMonth: 3,
      simuladosPerMonth: 3,
      aiMessagesPerDay: -1,
      essaysPerMonth: 0,
    },
  },
  premium: {
    tier: "premium",
    label: "PROVAZ Premium",
    features: new Set(PREMIUM_FEATURES),
    limits: {
      coursesPerMonth: -1,
      simuladosPerMonth: -1,
      aiMessagesPerDay: -1,
      essaysPerMonth: 8,
    },
  },
  elite: {
    tier: "elite",
    label: "PROVAZ Elite",
    features: new Set(ELITE_FEATURES),
    limits: {
      coursesPerMonth: -1,
      simuladosPerMonth: -1,
      aiMessagesPerDay: -1,
      essaysPerMonth: -1,
    },
  },
};

const TIER_RANK: Record<PlanTier, number> = { free: 0, premium: 1, elite: 2 };

/**
 * Resolve o tier do plano a partir do slug salvo em `subscriptions.plan`
 * e do estado de assinatura. Aceita slugs variados: "premium", "provaz_premium",
 * "premium_annual", "elite_monthly", etc.
 */
export function resolvePlanTier(
  rawPlan: string | null | undefined,
  isActive: boolean,
): PlanTier {
  if (!isActive) return "free";
  const slug = (rawPlan ?? "").toLowerCase();
  if (!slug) return "free";
  if (slug === "founder" || slug.includes("elite")) return "elite";
  if (slug.includes("premium")) return "premium";
  return "free";
}

export function getPlan(tier: PlanTier): PlanDefinition {
  return PLANS[tier];
}

export function hasFeature(tier: PlanTier, feature: FeatureKey): boolean {
  return PLANS[tier].features.has(feature);
}

export function meetsTier(current: PlanTier, required: PlanTier): boolean {
  return TIER_RANK[current] >= TIER_RANK[required];
}

/**
 * Retorna o menor plano que inclui a feature. Útil para mostrar
 * o CTA de upgrade correto.
 */
export function requiredTierFor(feature: FeatureKey): PlanTier {
  if (PLANS.elite.features.has(feature) && !PLANS.premium.features.has(feature)) {
    return "elite";
  }
  if (PLANS.premium.features.has(feature)) return "premium";
  return "elite";
}
