import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  isCheckoutPlanKey,
  type CheckoutPlanKey,
} from "@/lib/checkout-plans";

const CHECKOUT_URL_ENV: Record<CheckoutPlanKey, string> = {
  premium_monthly: "CAKTO_CHECKOUT_URL_PREMIUM_MONTHLY",
  premium_annual: "CAKTO_CHECKOUT_URL_PREMIUM_ANNUAL",
  elite_monthly: "CAKTO_CHECKOUT_URL_ELITE_MONTHLY",
  elite_annual: "CAKTO_CHECKOUT_URL_ELITE_ANNUAL",
  elite_annual_card: "CAKTO_CHECKOUT_URL_ELITE_ANNUAL",
};

export const getCaktoCheckoutUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { plan: unknown }) => {
    if (!isCheckoutPlanKey(data.plan)) {
      throw new Error("Plano inválido.");
    }

    return { plan: data.plan };
  })
  .handler(async ({ data, context }) => {
    const envName = CHECKOUT_URL_ENV[data.plan];
    const configuredUrl = process.env[envName];

    if (!configuredUrl) {
      throw new Error("O checkout deste plano ainda não está configurado.");
    }

    let checkoutUrl: URL;
    try {
      checkoutUrl = new URL(configuredUrl);
    } catch {
      throw new Error("O checkout deste plano está configurado incorretamente.");
    }

    if (checkoutUrl.protocol !== "https:") {
      throw new Error("O checkout deve usar uma conexão segura.");
    }

    // Pré-preenche o e-mail da conta: o webhook da Cakto libera o acesso
    // buscando o usuário pelo e-mail do pagamento. Se o comprador pagasse
    // com outro e-mail, a liberação falhava (user_not_found) sem retry.
    const email = typeof context.claims.email === "string" ? context.claims.email : undefined;
    if (email) checkoutUrl.searchParams.set("email", email);

    return { url: checkoutUrl.toString() };
  });