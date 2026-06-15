// Auditoria de exclusões em massa de usuários. Apenas super_admin.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  getRequestHeader,
  getRequestIP,
} from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ensureSuperAdmin } from "./role-guard.server";

export type DeletionAuditUser = {
  id: string;
  email: string | null;
  display_name: string | null;
  roles: string[];
  created_at: string | null;
};

export type DeletionAuditRow = {
  id: string;
  requested_by: string | null;
  requested_by_email: string | null;
  requested_at: string;
  reason: string | null;
  criteria: string;
  deleted_count: number;
  affected_users: DeletionAuditUser[];
  ip_address: string | null;
  user_agent: string | null;
};

function safeCtx() {
  try {
    return {
      ip: getRequestIP({ xForwardedFor: true }) ?? null,
      userAgent: getRequestHeader("user-agent") ?? null,
    };
  } catch {
    return { ip: null, userAgent: null };
  }
}

export const listUserDeletionAudits = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        limit: z.number().int().min(1).max(200).default(50),
      })
      .parse(d ?? {}),
  )
  .handler(async ({ context, data }) => {
    await ensureSuperAdmin(context.userId, {
      resource: "admin:user-deletion-audit:list",
    });
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("user_deletion_audit_logs")
      .select(
        "id, requested_by, requested_by_email, requested_at, reason, criteria, deleted_count, affected_users, ip_address, user_agent",
      )
      .order("requested_at", { ascending: false })
      .limit(data.limit);
    if (error) throw new Response(error.message, { status: 500 });
    return { rows: (rows ?? []) as DeletionAuditRow[] };
  });

export const deleteNonAdminUsers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        reason: z.string().trim().max(500).optional(),
        confirm: z.literal(true),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await ensureSuperAdmin(context.userId, {
      resource: "admin:users:bulk-delete-non-admins",
      metadata: { reason: data.reason ?? null },
    });
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const ctx = safeCtx();

    // 1) Quem é o solicitante (e-mail).
    const { data: me } = await supabaseAdmin.auth.admin.getUserById(context.userId);
    const requesterEmail = me?.user?.email ?? null;

    // 2) IDs com role de admin/super_admin — esses NÃO serão excluídos.
    const { data: adminRoles, error: rolesErr } = await supabaseAdmin
      .from("user_roles")
      .select("user_id, role")
      .in("role", ["super_admin", "admin"]);
    if (rolesErr) throw new Response(rolesErr.message, { status: 500 });
    const protectedIds = new Set((adminRoles ?? []).map((r) => r.user_id));

    // 3) Lista todos os usuários (paginando).
    const allUsers: Array<{
      id: string;
      email: string | null;
      created_at: string | null;
    }> = [];
    let page = 1;
    const perPage = 200;
    while (page <= 50) {
      const { data: list, error } = await supabaseAdmin.auth.admin.listUsers({
        page,
        perPage,
      });
      if (error) throw new Response(error.message, { status: 500 });
      for (const u of list.users) {
        allUsers.push({
          id: u.id,
          email: u.email ?? null,
          created_at: u.created_at ?? null,
        });
      }
      if (!list.users.length || list.users.length < perPage) break;
      page += 1;
    }

    const targets = allUsers.filter(
      (u) => !protectedIds.has(u.id) && u.id !== context.userId,
    );

    // 4) Snapshot enriquecido (display_name + roles) antes de excluir.
    const ids = targets.map((u) => u.id);
    const [{ data: profs }, { data: allRoles }] = await Promise.all([
      ids.length
        ? supabaseAdmin.from("profiles").select("id, display_name").in("id", ids)
        : Promise.resolve({ data: [] as Array<{ id: string; display_name: string | null }> }),
      ids.length
        ? supabaseAdmin.from("user_roles").select("user_id, role").in("user_id", ids)
        : Promise.resolve({ data: [] as Array<{ user_id: string; role: string }> }),
    ]);
    const nameById = new Map((profs ?? []).map((p) => [p.id, p.display_name]));
    const rolesById = new Map<string, string[]>();
    for (const r of allRoles ?? []) {
      const arr = rolesById.get(r.user_id) ?? [];
      arr.push(r.role);
      rolesById.set(r.user_id, arr);
    }

    const affected: DeletionAuditUser[] = targets.map((u) => ({
      id: u.id,
      email: u.email,
      display_name: nameById.get(u.id) ?? null,
      roles: rolesById.get(u.id) ?? [],
      created_at: u.created_at,
    }));

    // 5) Executa exclusões.
    let deletedCount = 0;
    const failures: Array<{ id: string; error: string }> = [];
    for (const u of targets) {
      const { error } = await supabaseAdmin.auth.admin.deleteUser(u.id);
      if (error) {
        failures.push({ id: u.id, error: error.message });
      } else {
        deletedCount += 1;
      }
    }

    // 6) Persiste o log de auditoria.
    const { error: logErr } = await supabaseAdmin
      .from("user_deletion_audit_logs")
      .insert({
        requested_by: context.userId,
        requested_by_email: requesterEmail,
        reason: data.reason ?? null,
        criteria: "all_non_admins",
        deleted_count: deletedCount,
        affected_users: affected,
        ip_address: ctx.ip,
        user_agent: ctx.userAgent,
        metadata: {
          attempted: targets.length,
          failures,
          requester_id: context.userId,
        },
      });
    if (logErr) {
      console.error("[user-deletion-audit] persist log failed", logErr);
    }

    return {
      ok: true,
      deletedCount,
      attempted: targets.length,
      failures,
    };
  });
