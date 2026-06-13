// Guards de servidor para papéis (RBAC). Usar dentro de handlers de
// createServerFn DEPOIS de requireSupabaseAuth. Lança Response 401/403
// e registra cada tentativa em `role_access_logs`.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  getRequestHeader,
  getRequestIP,
  getRequestUrl,
} from "@tanstack/react-start/server";
import type { AppRole } from "./roles";

type Outcome = "allowed" | "denied";

function safeRequestContext() {
  try {
    return {
      url: getRequestUrl()?.toString() ?? null,
      ip: getRequestIP({ xForwardedFor: true }) ?? null,
      userAgent: getRequestHeader("user-agent") ?? null,
    };
  } catch {
    return { url: null, ip: null, userAgent: null };
  }
}

async function fetchRoles(userId: string): Promise<AppRole[]> {
  const { data, error } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId);
  if (error) {
    console.error("[role-guard] fetch roles failed", error);
    throw new Response("Falha ao validar permissões.", { status: 500 });
  }
  return ((data ?? []).map((r) => r.role as AppRole));
}

async function logAttempt(params: {
  userId: string | null;
  requiredRoles: AppRole[];
  userRoles: AppRole[];
  resource: string;
  outcome: Outcome;
  reason: string | null;
  metadata?: Record<string, unknown>;
}) {
  const ctx = safeRequestContext();
  console.info("[role-guard]", {
    outcome: params.outcome,
    resource: params.resource,
    userId: params.userId,
    requiredRoles: params.requiredRoles,
    userRoles: params.userRoles,
    reason: params.reason,
    ...ctx,
  });
  try {
    const { error } = await supabaseAdmin.from("role_access_logs").insert({
      user_id: params.userId,
      required_roles: params.requiredRoles,
      user_roles: params.userRoles,
      resource: params.resource,
      outcome: params.outcome,
      reason: params.reason,
      ip_address: ctx.ip,
      user_agent: ctx.userAgent,
      metadata: { ...ctx, ...(params.metadata ?? {}) },
    });
    if (error) console.error("[role-guard] persist log failed", error);
  } catch (err) {
    console.error("[role-guard] unexpected log error", err);
  }
}

export type RoleGuardOptions = {
  resource: string;
  metadata?: Record<string, unknown>;
};

/**
 * Garante que `userId` possui pelo menos um dos `requiredRoles`.
 * Sempre registra um log. Lança Response 403 quando negado.
 */
export async function ensureAnyRole(
  userId: string,
  requiredRoles: AppRole[],
  options: RoleGuardOptions,
): Promise<{ userId: string; roles: AppRole[] }> {
  const roles = await fetchRoles(userId);
  const allowed = roles.some((r) => requiredRoles.includes(r));

  await logAttempt({
    userId,
    requiredRoles,
    userRoles: roles,
    resource: options.resource,
    outcome: allowed ? "allowed" : "denied",
    reason: allowed ? "role_match" : "insufficient_role",
    metadata: options.metadata,
  });

  if (!allowed) {
    throw new Response("Permissão insuficiente.", { status: 403 });
  }
  return { userId, roles };
}

export const ensureSuperAdmin = (userId: string, options: RoleGuardOptions) =>
  ensureAnyRole(userId, ["super_admin"], options);

export const ensureAdmin = (userId: string, options: RoleGuardOptions) =>
  ensureAnyRole(userId, ["super_admin", "admin"], options);

export const ensureTeacher = (userId: string, options: RoleGuardOptions) =>
  ensureAnyRole(userId, ["super_admin", "admin", "teacher"], options);

export const ensureStudent = (userId: string, options: RoleGuardOptions) =>
  ensureAnyRole(
    userId,
    ["super_admin", "admin", "teacher", "student"],
    options,
  );

/** Non-throwing check: true if user has the super_admin role. */
export async function isSuperAdmin(userId: string): Promise<boolean> {
  const roles = await fetchRoles(userId);
  return roles.includes("super_admin");
}
