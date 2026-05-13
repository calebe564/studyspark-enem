import { EmbeddedCheckoutProvider, EmbeddedCheckout } from "@stripe/react-stripe-js";
import { useServerFn } from "@tanstack/react-start";
import { useMemo } from "react";
import { getStripe, getStripeEnvironment } from "@/lib/stripe";
import { createCheckoutSession } from "@/utils/payments.functions";

interface StripeEmbeddedCheckoutProps {
  priceId: string;
  quantity?: number;
  customerEmail?: string;
  userId?: string;
  returnUrl?: string;
}

export function StripeEmbeddedCheckout({
  priceId,
  quantity,
  customerEmail,
  userId,
  returnUrl,
}: StripeEmbeddedCheckoutProps) {
  const createSession = useServerFn(createCheckoutSession);

  const checkoutOptions = useMemo(
    () => ({
      fetchClientSecret: async (): Promise<string> =>
        createSession({
          data: {
            priceId,
            quantity,
            customerEmail,
            userId,
            returnUrl: returnUrl || window.location.href,
            environment: getStripeEnvironment(),
          },
        }),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [priceId, quantity, customerEmail, userId, returnUrl],
  );

  return (
    <div id="checkout">
      <EmbeddedCheckoutProvider stripe={getStripe()} options={checkoutOptions}>
        <EmbeddedCheckout />
      </EmbeddedCheckoutProvider>
    </div>
  );
}
