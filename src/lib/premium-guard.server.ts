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

type ActiveBlock = {
  id: string;
  key_type: "ip" | "resource";
  key: string;
  expires_at: string;
};

async function findActiveBlock(args: {
  ip: string | null;
  resource: string;
}): Promise<ActiveBlock | null> {
  const nowIso = new Date().toISOString();
  const orParts: string[] = [`and(key_type.eq.resource,key.eq.${args.resource})`];
  if (args.ip && args.ip.length > 0) {
    orParts.push(`and(key_type.eq.ip,key.eq.${args.ip})`);
  }
  const { data, error } = await supabaseAdmin
    .from("premium_access_blocks")
    .select("id,key_type,key,expires_at")
    .is("revoked_at", null)
    .gt("expires_at", nowIso)
    .or(orParts.join(","))
    .limit(1);
  if (error) {
    console.error("[premium-guard] block lookup failed", error);
    return null; // fail open — don't punish users for an infra glitch
  }
  const row = (data ?? [])[0];
  return row ? (row as unknown as ActiveBlock) : null;
}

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
  const ctx = safeRequestContext();

  // 1) Active block check (auto-mitigation). Admins still bypass blocks
  //    so they don't get locked out of admin UI by a runaway IP rule —
  //    but we only know admin status after the role lookup, so do that
  //    cheaply first to allow admins through immediately.
  const { data: roleRows, error: roleErr } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId);
  if (roleErr) {
    console.error("[premium-guard] role lookup failed", roleErr);
    await logAttempt({
      userId,
      resource,
      outcome: "denied",
      reason: "lookup_failed",
      isAdmin: false,
      hasActiveSubscription: false,
      extra: { ...(metadata ?? {}), roleError: roleErr.message },
    });
    throw new Response("Falha ao validar assinatura.", { status: 500 });
  }
  const isAdmin = (roleRows ?? []).some((r) => r.role === "admin");

  if (!isAdmin) {
    const block = await findActiveBlock({ ip: ctx.ip, resource });
    if (block) {
      await logAttempt({
        userId,
        resource,
        outcome: "denied",
        reason: block.key_type === "ip" ? "blocked_ip" : "blocked_resource",
        isAdmin,
        hasActiveSubscription: false,
        extra: {
          ...(metadata ?? {}),
          block_id: block.id,
          block_key: block.key,
          block_expires_at: block.expires_at,
        },
      });
      throw new Response("Acesso temporariamente bloqueado.", { status: 403 });
    }
  }

  const { data: hasSub, error: subErr } = await supabaseAdmin.rpc(
    "has_active_subscription",
    { _user_id: userId },
  );

  if (subErr) {
    console.error("[premium-guard] sub lookup failed", subErr);
    await logAttempt({
      userId,
      resource,
      outcome: "denied",
      reason: "lookup_failed",
      isAdmin,
      hasActiveSubscription: false,
      extra: { ...(metadata ?? {}), subError: subErr.message },
    });
    throw new Response("Falha ao validar assinatura.", { status: 500 });
  }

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
