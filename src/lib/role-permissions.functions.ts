import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

export type StaffRole =
  | "super_admin"
  | "admin"
  | "financial"
  | "marketing"
  | "support"
  | "teacher";

export const STAFF_ROLES: StaffRole[] = [
  "super_admin",
  "admin",
  "financial",
  "marketing",
  "support",
  "teacher",
];

export const ROLE_LABELS: Record<StaffRole, string> = {
  super_admin: "CEO",
  admin: "CMO",
  financial: "Financeiro",
  marketing: "Marketing",
  support: "Suporte",
  teacher: "Professor",
};

// Canonical permission catalog rendered in the UI
export const PERMISSION_CATALOG: { key: string; label: string; group: string }[] = [
  { key: "dashboard.view",    label: "Acessar dashboard",       group: "Geral" },
  { key: "students.view",     label: "Ver alunos",              group: "Pessoas" },
  { key: "students.manage",   label: "Editar alunos",           group: "Pessoas" },
  { key: "teachers.view",     label: "Ver professores",         group: "Pessoas" },
  { key: "teachers.approve",  label: "Aprovar professores",     group: "Pessoas" },
  { key: "courses.view",      label: "Ver cursos",              group: "Catálogo" },
  { key: "courses.manage",    label: "Editar cursos",           group: "Catálogo" },
  { key: "classes.view",      label: "Ver turmas",              group: "Catálogo" },
  { key: "classes.manage",    label: "Editar turmas",           group: "Catálogo" },
  { key: "lessons.view",      label: "Ver aulas",               group: "Catálogo" },
  { key: "lessons.manage",    label: "Editar aulas",            group: "Catálogo" },
  { key: "financial.view",    label: "Ver financeiro",          group: "Financeiro" },
  { key: "financial.manage",  label: "Editar financeiro",       group: "Financeiro" },
  { key: "marketing.view",    label: "Ver marketing",           group: "Marketing" },
  { key: "marketing.manage",  label: "Editar marketing",        group: "Marketing" },
  { key: "support.view",      label: "Ver suporte",             group: "Suporte" },
  { key: "support.manage",    label: "Responder suporte",       group: "Suporte" },
  { key: "reports.view",      label: "Ver relatórios",          group: "Análise" },
  { key: "security.view",     label: "Ver auditoria",           group: "Sistema" },
  { key: "settings.view",     label: "Ver configurações",       group: "Sistema" },
  { key: "roles.manage",      label: "Gerenciar cargos",        group: "Sistema" },
];

async function requireSuperAdmin(supabase: { rpc: typeof import("@supabase/supabase-js").SupabaseClient.prototype.rpc }, userId: string) {
  // Use any here: types may lag behind newly created RPCs / generics for has_role
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data } = await (supabase as any).rpc("has_role", {
    _user_id: userId,
    _role: "super_admin",
  });
  if (!data) throw new Error("Forbidden");
}

export const listRolePermissions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireSuperAdmin(context.supabase, context.userId);
    const { data, error } = await context.supabase
      .from("role_permissions")
      .select("role,permission_key");
    if (error) throw error;
    return (data ?? []) as { role: string; permission_key: string }[];
  });

const ToggleInput = z.object({
  role: z.string().min(1),
  permissionKey: z.string().min(1),
  enabled: z.boolean(),
});

export const setRolePermission = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ToggleInput.parse(d))
  .handler(async ({ data, context }) => {
    await requireSuperAdmin(context.supabase, context.userId);
    if (data.role === "super_admin") {
      throw new Error("Super Admin permissions cannot be changed.");
    }
    if (data.enabled) {
      const { error } = await context.supabase
        .from("role_permissions")
        .upsert({ role: data.role, permission_key: data.permissionKey });
      if (error) throw error;
    } else {
      const { error } = await context.supabase
        .from("role_permissions")
        .delete()
        .eq("role", data.role)
        .eq("permission_key", data.permissionKey);
      if (error) throw error;
    }
    return { ok: true };
  });

export const listMyPermissions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("list_user_permissions", {
      _user_id: context.userId,
    });
    if (error) throw error;
    return (data ?? []).map((r: { permission_key: string }) => r.permission_key);
  });

const AssignInput = z.object({
  userId: z.string().uuid(),
  role: z.enum(["admin", "financial", "marketing", "support", "teacher", "student"]),
  action: z.enum(["grant", "revoke"]),
});

export const assignUserRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => AssignInput.parse(d))
  .handler(async ({ data, context }) => {
    await requireSuperAdmin(context.supabase, context.userId);
    if (data.action === "grant") {
      const { error } = await context.supabase
        .from("user_roles")
        .upsert(
          { user_id: data.userId, role: data.role as never },
          { onConflict: "user_id,role" },
        );
      if (error) throw error;
    } else {
      const { error } = await context.supabase
        .from("user_roles")
        .delete()
        .eq("user_id", data.userId)
        .eq("role", data.role as never);
      if (error) throw error;
    }
    return { ok: true };
  });

export const listStaffMembers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireSuperAdmin(context.supabase, context.userId);
    const { data, error } = await context.supabase
      .from("user_roles")
      .select("user_id,role,created_at")
      .neq("role", "student" as never)
      .neq("role", "user" as never);
    if (error) throw error;
    const rows = (data ?? []) as { user_id: string; role: string; created_at: string }[];
    const ids = Array.from(new Set(rows.map((r) => r.user_id)));
    if (!ids.length) return [];
    const { data: profiles } = await context.supabase
      .from("profiles")
      .select("id,display_name")
      .in("id", ids);
    const profileMap = new Map<string, string>();
    for (const p of (profiles ?? []) as { id: string; display_name: string | null }[]) {
      if (p.display_name) profileMap.set(p.id, p.display_name);
    }
    const grouped = new Map<
      string,
      { user_id: string; display_name: string | null; roles: string[]; created_at: string }
    >();
    for (const r of rows) {
      const existing = grouped.get(r.user_id);
      if (existing) {
        existing.roles.push(r.role);
        if (r.created_at < existing.created_at) existing.created_at = r.created_at;
      } else {
        grouped.set(r.user_id, {
          user_id: r.user_id,
          display_name: profileMap.get(r.user_id) ?? null,
          roles: [r.role],
          created_at: r.created_at,
        });
      }
    }
    return Array.from(grouped.values()).sort((a, b) =>
      (a.display_name ?? a.user_id).localeCompare(b.display_name ?? b.user_id),
    );
  });
