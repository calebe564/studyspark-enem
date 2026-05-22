// Server-only premium gate. Throws a 402/403 Response when the user lacks
// an active subscription and is not an admin. Use inside server fn handlers
// that protect premium content (lessons, simulado questions, AI features).
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  getRequestHeader,
  getRequestIP,
  getRequestUrl,
} from "@tanstack/react-start/server";

export type PremiumCheck = {
  userId: string;
  isAdmin: boolean;
  hasActiveSubscription: boolean;
};

export type PremiumGuardOptions = {
  /** Short identifier of the protected resource, e.g. "lesson:l1" or "simulado:grade". */
  resource: string;
  /** Optional extra context persisted in the telemetry row (jsonb). */
  metadata?: Record<string, unknown>;
};

type LogOutcome = "allowed" | "denied";

function safeRequestContext() {
  try {
    return {
      url: getRequestUrl()?.toString() ?? null,
      ip: getRequestIP({ xForwardedFor: true }) ?? null,
      userAgent: getRequestHeader("user-agent") ?? null,
    };
  } catch {
    // Outside an HTTP request scope (e.g. tests) — skip.
    return { url: null, ip: null, userAgent: null };
  }
}

async function logAttempt(params: {
  userId: string | null;
  resource: string;
  outcome: LogOutcome;
  reason: string | null;
  isAdmin: boolean;
  hasActiveSubscription: boolean;
  extra?: Record<string, unknown>;
}) {
  const ctx = safeRequestContext();
  const metadata = {
    ...ctx,
    ...(params.extra ?? {}),
  };

  // Always emit a structured server log line — visible in worker logs even if
  // the DB insert fails (or is rate-limited).
  console.info("[premium-guard]", {
    outcome: params.outcome,
    resource: params.resource,
    userId: params.userId,
    reason: params.reason,
    isAdmin: params.isAdmin,
    hasActiveSubscription: params.hasActiveSubscription,
    ...ctx,
  });

  try {
    const { error } = await supabaseAdmin.from("premium_access_logs").insert({
      user_id: params.userId,
      resource: params.resource,
      outcome: params.outcome,
      reason: params.reason,
      is_admin: params.isAdmin,
      has_active_subscription: params.hasActiveSubscription,
      metadata,
    });
    if (error) {
      console.error("[premium-guard] failed to persist access log", error);
    }
  } catch (err) {
    console.error("[premium-guard] unexpected error persisting log", err);
  }
}

/**
 * Throws if the userId is neither an admin nor has an active subscription.
 * Returns the resolved flags on success so callers can branch if needed.
 * Always records a telemetry row in `premium_access_logs` (allowed | denied).
 */
export async function ensurePremium(
  userId: string,
  options: PremiumGuardOptions,
): Promise<PremiumCheck> {
  const { resource, metadata } = options;

  const [{ data: hasSub, error: subErr }, { data: roleRows, error: roleErr }] =
    await Promise.all([
      supabaseAdmin.rpc("has_active_subscription", { _user_id: userId }),
      supabaseAdmin.from("user_roles").select("role").eq("user_id", userId),
    ]);

  if (subErr || roleErr) {
    console.error("[premium-guard] lookup failed", { subErr, roleErr });
    await logAttempt({
      userId,
      resource,
      outcome: "denied",
      reason: "lookup_failed",
      isAdmin: false,
      hasActiveSubscription: false,
      extra: {
        ...(metadata ?? {}),
        subError: subErr?.message ?? null,
        roleError: roleErr?.message ?? null,
      },
    });
    throw new Response("Falha ao validar assinatura.", { status: 500 });
  }

  const isAdmin = (roleRows ?? []).some((r) => r.role === "admin");
  const hasActiveSubscription = hasSub === true;

  if (!isAdmin && !hasActiveSubscription) {
    await logAttempt({
      userId,
      resource,
      outcome: "denied",
      reason: "no_active_subscription",
      isAdmin,
      hasActiveSubscription,
      extra: metadata,
    });
    throw new Response("Assinatura premium necessária.", { status: 402 });
  }

  await logAttempt({
    userId,
    resource,
    outcome: "allowed",
    reason: isAdmin ? "admin_bypass" : "active_subscription",
    isAdmin,
    hasActiveSubscription,
    extra: metadata,
  });

  return { userId, isAdmin, hasActiveSubscription };
}
