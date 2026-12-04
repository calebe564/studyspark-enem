// Catálogo de planos exibido no site.
// ─── DE ONDE VEM CADA VALOR ──────────────────────────────────────────────
// Os planos são vendidos 100% pela Cakto (checkout hospedado). O VALOR
// COBRADO é o configurado em cada link de checkout no painel da Cakto
// (envs CAKTO_CHECKOUT_URL_* em src/lib/cakto-checkout.functions.ts).
// Os valores abaixo são APENAS exibição: precisam ser iguais aos do painel
// Cakto. Se o preço mudar na Cakto, mude aqui também — e vice-versa.
// Não existe API da Cakto consultada em tempo real para buscar o preço;
// por isso o checkout mostra o aviso "valor confirmado na página da Cakto".
// Valores conferidos em 2026-12-04 contra o painel Cakto:
//   Premium mensal R$ 39,90 · Premium anual R$ 297,00
//   Elite mensal R$ 59,90 · Elite anual R$ 497,00
// ─────────────────────────────────────────────────────────────────────────
export const CHECKOUT_PLANS = {
  premium_monthly: "premium_monthly",
  premium_annual: "premium_annual",
  elite_monthly: "elite_monthly",
  elite_annual: "elite_annual",
  // Compat: chave histórica usada antes do redesign do checkout.
  elite_annual_card: "elite_annual",
} as const;

/** Origem do valor cobrado — sempre o painel Cakto, nunca o Stripe. */
export const PRICE_SOURCE = "Cakto (painel do produto — link de checkout)" as const;

export type CheckoutPlanKey = keyof typeof CHECKOUT_PLANS;

export const DEFAULT_PLAN: CheckoutPlanKey = "premium_annual";

export function isCheckoutPlanKey(value: unknown): value is CheckoutPlanKey {
  return typeof value === "string" && value in CHECKOUT_PLANS;
}

export type PlanTier = "premium" | "elite";
export type BillingCycle = "monthly" | "annual";

export type PlanDisplay = {
  key: CheckoutPlanKey;
  tier: PlanTier;
  billing: BillingCycle;
  name: string;
  tagline: string;
  monthlyEquivalent: number; // R$/mês para exibição
  total: number; // valor total exibido — deve ser igual ao do link Cakto (ver cabeçalho)
  fullPrice?: number; // valor "de" para exibir economia (apenas anual)
  /** De onde vem o valor cobrado (exibição ≠ cobrança: a cobrança é na Cakto). */
  priceSource: typeof PRICE_SOURCE;
  benefits: string[];
};

export const PLAN_CATALOG: Record<CheckoutPlanKey, PlanDisplay> = {
  premium_monthly: {
    key: "premium_monthly",
    tier: "premium",
    billing: "monthly",
    name: "PROVAZ Premium",
    tagline: "O plano mais escolhido por quem busca aprovação.",
    monthlyEquivalent: 39.9,
    total: 39.9,
    priceSource: PRICE_SOURCE,
    benefits: [
      "Todos os cursos liberados",
      "Todas as disciplinas do ENEM",
      "Simulados ilimitados",
      "Banco de questões completo",
      "Redações ilimitadas com correção",
      "Certificados",
      "IA integrada",
      "Plano de estudos",
    ],
  },
  premium_annual: {
    key: "premium_annual",
    tier: "premium",
    billing: "annual",
    name: "PROVAZ Premium",
    tagline: "12 meses de acesso completo com a melhor economia.",
    monthlyEquivalent: 24.75,
    total: 297,
    priceSource: PRICE_SOURCE,
    fullPrice: 478.8,
    benefits: [
      "Todos os cursos liberados",
      "Todas as disciplinas do ENEM",
      "Simulados ilimitados",
      "Banco de questões completo",
      "Redações ilimitadas com correção",
      "Certificados",
      "IA integrada",
      "Plano de estudos",
    ],
  },
  elite_monthly: {
    key: "elite_monthly",
    tier: "elite",
    billing: "monthly",
    name: "PROVAZ Elite",
    tagline: "A melhor experiência para acelerar sua aprovação.",
    monthlyEquivalent: 59.9,
    total: 59.9,
    priceSource: PRICE_SOURCE,
    benefits: [
      "Tudo do Premium",
      "Correção prioritária",
      "Atendimento prioritário",
      "Simulados exclusivos",
      "Conteúdos avançados",
      "Turmas especiais",
      "Eventos exclusivos",
      "Recursos liberados antecipadamente",
    ],
  },
  elite_annual: {
    key: "elite_annual",
    tier: "elite",
    billing: "annual",
    name: "PROVAZ Elite",
    tagline: "Experiência completa por 12 meses com economia máxima.",
    monthlyEquivalent: 41.42,
    total: 497,
    priceSource: PRICE_SOURCE,
    fullPrice: 718.8,
    benefits: [
      "Tudo do Premium",
      "Correção prioritária",
      "Atendimento prioritário",
      "Simulados exclusivos",
      "Conteúdos avançados",
      "Turmas especiais",
      "Eventos exclusivos",
      "Recursos liberados antecipadamente",
    ],
  },
  elite_annual_card: {
    key: "elite_annual_card",
    tier: "elite",
    billing: "annual",
    name: "PROVAZ Elite",
    tagline: "Experiência completa por 12 meses com economia máxima.",
    monthlyEquivalent: 41.42,
    total: 497,
    priceSource: PRICE_SOURCE,
    fullPrice: 718.8,
    benefits: [
      "Tudo do Premium",
      "Correção prioritária",
      "Atendimento prioritário",
      "Simulados exclusivos",
      "Conteúdos avançados",
      "Turmas especiais",
      "Eventos exclusivos",
      "Recursos liberados antecipadamente",
    ],
  },
};

export function getPlanDisplay(plan: CheckoutPlanKey | undefined): PlanDisplay {
  return PLAN_CATALOG[plan ?? DEFAULT_PLAN];
}

export function togglePlanBilling(plan: CheckoutPlanKey, billing: BillingCycle): CheckoutPlanKey {
  const tier = PLAN_CATALOG[plan].tier;
  return `${tier}_${billing}` as CheckoutPlanKey;
}
