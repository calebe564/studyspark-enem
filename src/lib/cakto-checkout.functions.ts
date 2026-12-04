import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  isCheckoutPlanKey,
  type CheckoutPlanKey,
} from "@/lib/checkout-plans";
import { isValidCallbackToken, newCallbackToken } from "@/lib/cakto-shared";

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

    // Token opaco do redirect pós-pagamento da Cakto (?callback=<token>):
    // a Cakto devolve o mesmo token no redirect e no webhook, e o webhook
    // resolve o comprador por ele — então o acesso é liberado mesmo que o
    // pagamento use outro e-mail. Para o redirect funcionar, o produto na
    // Cakto precisa ter "Redirecionar após o pagamento" configurado com
    // https://studyspark-enem.lovable.app/checkout/cakto-return?callback={{callback}}
    // (recurso liberado caso a caso pelo Compliance da Cakto).
    // Sem o token na URL, o comprador fica na tela de aprovação da Cakto e
    // o acesso continua sendo liberado pelo webhook (por e-mail).
    const token = newCallbackToken();
    if (isValidCallbackToken(token)) {
      try {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { error } = await supabaseAdmin
          .from("cakto_callbacks")
          .insert({ token, user_id: context.userId, plan: data.plan });
        if (!error) checkoutUrl.searchParams.set("callback", token);
      } catch {
        // Sem token, o fluxo continua pelo e-mail (comportamento anterior).
      }
    }

    return { url: checkoutUrl.toString() };
  });