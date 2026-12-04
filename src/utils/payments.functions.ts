// Pagamentos Stripe restantes: portal de gerenciamento para assinantes
// legados do Stripe + status de sessão. O checkout de PLANOS via Stripe foi
// removido em 2026-12-04 (planos são 100% Cakto); o checkout de CURSOS
// avulsos continua em src/lib/course-checkout.functions.ts e o webhook em
// src/routes/api/public/payments/webhook.ts.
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
