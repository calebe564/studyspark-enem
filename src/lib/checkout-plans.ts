// Mapa centralizado de planos -> priceId do Stripe.
// Mantenha em sincronia com os produtos criados via create_product.
export const CHECKOUT_PLANS = {
  elite_annual: "elite_annual_card",
} as const;

export type CheckoutPlanKey = keyof typeof CHECKOUT_PLANS;

export const DEFAULT_PLAN: CheckoutPlanKey = "elite_annual";

export function isCheckoutPlanKey(value: unknown): value is CheckoutPlanKey {
  return typeof value === "string" && value in CHECKOUT_PLANS;
}

export function resolvePriceId(plan: CheckoutPlanKey | undefined): string {
  return CHECKOUT_PLANS[plan ?? DEFAULT_PLAN];
}
