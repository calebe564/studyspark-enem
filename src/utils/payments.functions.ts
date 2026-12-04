import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { type StripeEnv, createStripeClient } from "@/lib/stripe.server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Same-origin validation for Stripe return_url to prevent open-redirect abuse.
// Accepts only URLs whose origin matches the current request's Origin/Referer/Host,
// or an explicit APP_URL allowlist via env. Also blocks dangerous schemes like javascript:.
function assertSameOriginReturnUrl(url: string) {
  const trimmed = url.trim();
  if (trimmed.length === 0) throw new Error("Invalid returnUrl: empty");
  if (/[\x00-\x1f\x7f]/.test(trimmed)) throw new Error("Invalid returnUrl: contains control characters");

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("Invalid returnUrl: malformed URL");
  }

  const dangerousSchemes = new Set(["javascript:", "data:", "blob:", "file:", "ftp:", "vbscript:"]);
  if (dangerousSchemes.has(parsed.protocol)) {
    throw new Error("Invalid returnUrl: unsafe URL scheme");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("Invalid returnUrl: unsupported URL scheme");
  }
  if (parsed.username || parsed.password) {
    throw new Error("Invalid returnUrl: credentials not allowed");
  }

  const allowedOrigins = new Set<string>();
  const appUrl = process.env.APP_URL;
  if (appUrl) {
    try {
      allowedOrigins.add(new URL(appUrl).origin);
    } catch { /* ignore */ }
  }
  try {
    const req = getRequest();
    const origin = req?.headers.get("origin");
    const referer = req?.headers.get("referer");
    const host = req?.headers.get("host");
    const proto = req?.headers.get("x-forwarded-proto") ?? "https";
    if (origin) {
      try { allowedOrigins.add(new URL(origin).origin); } catch { /* ignore */ }
    }
    if (referer) {
      try { allowedOrigins.add(new URL(referer).origin); } catch { /* ignore */ }
    }
    if (host) {
      try { allowedOrigins.add(new URL(`${proto}://${host}`).origin); } catch { /* ignore */ }
    }
  } catch { /* getRequest may be unavailable */ }
  if (!allowedOrigins.has(parsed.origin)) {
    throw new Error("Invalid returnUrl: cross-origin not allowed");
  }
}

async function resolveOrCreateCustomer(
  stripe: ReturnType<typeof createStripeClient>,
  options: { email?: string; userId: string },
): Promise<string> {
  const found = await stripe.customers.search({
    query: `metadata['userId']:'${options.userId}'`,
    limit: 1,
  });
  if (found.data.length) return found.data[0].id;

  if (options.email) {
    const existing = await stripe.customers.list({ email: options.email, limit: 1 });
    if (existing.data.length) {
      const customer = existing.data[0];
      if (customer.metadata?.userId !== options.userId) {
        await stripe.customers.update(customer.id, {
          metadata: { ...customer.metadata, userId: options.userId },
        });
      }
      return customer.id;
    }
  }
  const created = await stripe.customers.create({
    ...(options.email && { email: options.email }),
    metadata: { userId: options.userId },
  });
  return created.id;
}

export const createCheckoutSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: {
    priceId: string;
    quantity?: number;
    returnUrl: string;
    environment: StripeEnv;
  }) => {
    if (!/^[a-zA-Z0-9_-]+$/.test(data.priceId)) throw new Error("Invalid priceId");
    if (data.environment !== "sandbox" && data.environment !== "live") {
      throw new Error("Invalid environment");
    }
    // O ambiente é escolhido pelo cliente: em produção, sandbox (cartão de
    // teste do Stripe) concedia assinatura real, porque o webhook e
    // `has_active_subscription` não distinguiam o ambiente. Só DEV/preview
    // pode usar sandbox.
    if (data.environment === "sandbox" && process.env.NODE_ENV === "production") {
      throw new Error("Sandbox indisponível em produção.");
    }
    if (typeof data.returnUrl !== "string" || data.returnUrl.length > 2048) {
      throw new Error("Invalid returnUrl");
    }
    assertSameOriginReturnUrl(data.returnUrl);
    if (data.quantity !== undefined && data.quantity !== 1) {
      throw new Error("Invalid quantity");
    }
    return data;
  })
  .handler(async ({ data, context }) => {
    const stripe = createStripeClient(data.environment);

    // Identity is enforced from the verified JWT claims, not from client input.
    const userId = context.userId;
    const customerEmail =
      typeof context.claims.email === "string" ? context.claims.email : undefined;

    const prices = await stripe.prices.list({ lookup_keys: [data.priceId] });
    if (!prices.data.length) throw new Error("Price not found");
    const stripePrice = prices.data[0];
    const isRecurring = stripePrice.type === "recurring";

    const customerId = await resolveOrCreateCustomer(stripe, {
      email: customerEmail,
      userId,
    });

    const session = await stripe.checkout.sessions.create({
      line_items: [{ price: stripePrice.id, quantity: 1 }],
      mode: isRecurring ? "subscription" : "payment",
      ui_mode: "embedded_page" as any,
      return_url: data.returnUrl,
      customer: customerId,
      metadata: { userId },
      ...(isRecurring && { subscription_data: { metadata: { userId } } }),
    } as any);

    return (session as any).client_secret as string;
  });

export type CheckoutSessionStatus = {
  status: "complete" | "open" | "expired" | "unknown";
  paymentStatus: "paid" | "unpaid" | "no_payment_required" | "unknown";
  mode: "payment" | "subscription" | "setup" | "unknown";
  belongsToUser: boolean;
};

export const getCheckoutSessionStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { sessionId: string; environment: StripeEnv }) => {
    if (typeof data.sessionId !== "string" || !/^cs_(test|live)_[a-zA-Z0-9]+$/.test(data.sessionId)) {
      throw new Error("Invalid sessionId");
    }
    if (data.environment !== "sandbox" && data.environment !== "live") {
      throw new Error("Invalid environment");
    }
    return data;
  })
  .handler(async ({ data, context }): Promise<CheckoutSessionStatus> => {
    const stripe = createStripeClient(data.environment);
    const session = await stripe.checkout.sessions.retrieve(data.sessionId);
    const metaUserId = (session.metadata as Record<string, string> | null)?.userId;
    return {
      status: (session.status as CheckoutSessionStatus["status"]) ?? "unknown",
      paymentStatus: (session.payment_status as CheckoutSessionStatus["paymentStatus"]) ?? "unknown",
      mode: (session.mode as CheckoutSessionStatus["mode"]) ?? "unknown",
      belongsToUser: !metaUserId || metaUserId === context.userId,
    };
  });

export const createPortalSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { returnUrl?: string; environment: StripeEnv }) => {
    if (data.environment !== "sandbox" && data.environment !== "live") {
      throw new Error("Invalid environment");
    }
    if (data.returnUrl !== undefined && (typeof data.returnUrl !== "string" || data.returnUrl.length > 2048)) {
      throw new Error("Invalid returnUrl");
    }
    if (data.returnUrl) assertSameOriginReturnUrl(data.returnUrl);
    return data;
  })
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: sub, error } = await supabase
      .from("subscriptions")
      .select("stripe_customer_id")
      .eq("user_id", userId)
      .eq("environment", data.environment)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error || !sub?.stripe_customer_id) {
      throw new Error("No subscription found");
    }

    const stripe = createStripeClient(data.environment);
    const portal = await stripe.billingPortal.sessions.create({
      customer: sub.stripe_customer_id,
      ...(data.returnUrl && { return_url: data.returnUrl }),
    });
    return portal.url;
  });
