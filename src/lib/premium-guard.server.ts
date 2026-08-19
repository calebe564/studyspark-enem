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

// Strict IPv4 / IPv6 character allowlist. PostgREST .or() syntax uses
// parentheses, commas, and dots - accepting only IP-shaped strings prevents
// header-controlled filter injection that could otherwise corrupt the query
// and cause the fail-open branch below to silently bypass the block check.
const IPV4_RE = /^\d{1,3}(\.\d{1,3}){3}$/;
const IPV6_RE = /^[0-9a-fA-F:]+$/;
function sanitizeIp(ip: string | null): string | null {
  if (!ip) return null;
  const trimmed = ip.trim();
  if (trimmed.length === 0 || trimmed.length > 45) return null;
  if (IPV4_RE.test(trimmed) || IPV6_RE.test(trimmed)) return trimmed;
  return null;
}

// Resource identifiers are developer-controlled, but defense-in-depth: reject
// any value containing PostgREST control characters.
function isSafeResource(value: string): boolean {
  return value.length > 0 && value.length <= 128 && !/[(),"]/.test(value);
}

async function findActiveBlock(args: {
  ip: string | null;
  resource: string;
}): Promise<ActiveBlock | null> {
  const nowIso = new Date().toISOString();
  const safeIp = sanitizeIp(args.ip);
  const safeResource = isSafeResource(args.resource) ? args.resource : null;

  if (!safeResource && !safeIp) return null;

  let query = supabaseAdmin
    .from("premium_access_blocks")
    .select("id,key_type,key,expires_at")
    .is("revoked_at", null)
    .gt("expires_at", nowIso);

  if (safeResource && safeIp) {
    query = query.in("key", [safeResource, safeIp]);
  } else if (safeResource) {
    query = query.eq("key_type", "resource").eq("key", safeResource);
  } else {
    query = query.eq("key_type", "ip").eq("key", safeIp!);
  }

  const { data, error } = await query.limit(5);
  if (error) {
    console.error("[premium-guard] block lookup failed", error);
    return null; // fail open - don't punish users for an infra glitch
  }
  const row = (data ?? []).find((r) => {
    if (r.key_type === "resource") return r.key === safeResource;
    if (r.key_type === "ip") return r.key === safeIp;
    return false;
  });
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
    // Outside an HTTP request scope (e.g. tests) - skip.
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

  // Always emit a structured server log line - visible in worker logs even if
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
