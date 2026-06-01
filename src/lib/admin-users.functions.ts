// Gestão de usuários para o painel administrativo. Apenas admins.
// Banimento usa auth.admin.updateUserById({ banned_until }).
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { ensureAdmin, ensureSuperAdmin } from "./role-guard.server";
import type { AppRole } from "./roles";

const ROLE = z.enum(["super_admin", "admin", "moderator", "teacher", "student"]);

export type AdminUserRow = {
  id: string;
  email: string | null;
  display_name: string | null;
  created_at: string;
  last_sign_in_at: string | null;
  banned_until: string | null;
  roles: AppRole[];
  subscription_status: string | null;
  plan: string | null;
};

export const listAdminUsers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        search: z.string().trim().max(120).optional(),
        page: z.number().int().min(1).max(500).default(1),
        pageSize: z.number().int().min(10).max(100).default(50),
      })
      .parse(d ?? {}),
  )
  .handler(async ({ context, data }) => {
    await ensureAdmin(context.userId, { resource: "admin:users:list" });

    const { data: list, error } = await supabaseAdmin.auth.admin.listUsers({
      page: data.page,
      perPage: data.pageSize,
    });
    if (error) throw new Response(error.message, { status: 500 });

    const users = list.users;
    let ids = users.map((u) => u.id);

    if (data.search) {
      const term = data.search.toLowerCase();
      const filtered = users.filter(
        (u) => (u.email ?? "").toLowerCase().includes(term),
      );
      ids = filtered.map((u) => u.id);
    }

    const [{ data: profs }, { data: roles }, { data: subs }] = await Promise.all([
      supabaseAdmin.from("profiles").select("id, display_name").in("id", ids),
      supabaseAdmin.from("user_roles").select("user_id, role").in("user_id", ids),
      supabaseAdmin
        .from("subscriptions")
        .select("user_id, status, plan")
        .in("user_id", ids),
    ]);

    const profileById = new Map((profs ?? []).map((p) => [p.id, p]));
    const rolesByUser = new Map<string, AppRole[]>();
    for (const r of roles ?? []) {
      const arr = rolesByUser.get(r.user_id) ?? [];
      arr.push(r.role as AppRole);
      rolesByUser.set(r.user_id, arr);
    }
    const subByUser = new Map((subs ?? []).map((s) => [s.user_id, s]));

    const rows: AdminUserRow[] = users
      .filter((u) => ids.includes(u.id))
      .map((u) => ({
        id: u.id,
        email: u.email ?? null,
        display_name: profileById.get(u.id)?.display_name ?? null,
        created_at: u.created_at,
        last_sign_in_at: u.last_sign_in_at ?? null,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        banned_until: ((u as any).banned_until as string | null) ?? null,
        roles: rolesByUser.get(u.id) ?? [],
        subscription_status: subByUser.get(u.id)?.status ?? null,
        plan: subByUser.get(u.id)?.plan ?? null,
      }));

    return { rows, total: list.total ?? rows.length, page: data.page };
  });

export const setUserBanned = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        userId: z.string().uuid(),
        banned: z.boolean(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await ensureAdmin(context.userId, {
      resource: "admin:users:ban",
      metadata: { target: data.userId, banned: data.banned },
    });
    const { error } = await supabaseAdmin.auth.admin.updateUserById(data.userId, {
      ban_duration: data.banned ? "876000h" : "none",
    });
    if (error) throw new Response(error.message, { status: 400 });
    return { ok: true };
  });

export const setUserRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        userId: z.string().uuid(),
        role: ROLE,
        action: z.enum(["grant", "revoke"]),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await ensureSuperAdmin(context.userId, {
      resource: "admin:users:role",
      metadata: { target: data.userId, role: data.role, action: data.action },
    });
    if (data.action === "grant") {
      const { error } = await supabaseAdmin
        .from("user_roles")
        .insert({ user_id: data.userId, role: data.role });
      if (error && !/duplicate/i.test(error.message))
        throw new Response(error.message, { status: 400 });
    } else {
      const { error } = await supabaseAdmin
        .from("user_roles")
        .delete()
        .eq("user_id", data.userId)
        .eq("role", data.role);
      if (error) throw new Response(error.message, { status: 400 });
    }
    return { ok: true };
  });

export const updateUserProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        userId: z.string().uuid(),
        display_name: z.string().trim().min(1).max(120),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await ensureAdmin(context.userId, {
      resource: "admin:users:update",
      metadata: { target: data.userId },
    });
    const { error } = await supabaseAdmin
      .from("profiles")
      .update({ display_name: data.display_name })
      .eq("id", data.userId);
    if (error) throw new Response(error.message, { status: 400 });
    return { ok: true };
  });
