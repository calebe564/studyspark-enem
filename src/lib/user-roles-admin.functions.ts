import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

export type UserRoleRow = {
  user_id: string;
  display_name: string | null;
  email: string | null;
  primary_role: "admin" | "teacher" | "student" | "none";
  roles: string[];
};

async function requireAdmin(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any,
  userId: string,
) {
  const { data } = await supabase.rpc("has_any_role", {
    _user_id: userId,
    _roles: ["admin", "super_admin"],
  });
  if (!data) throw new Error("Forbidden");
}

const ListInput = z.object({
  search: z.string().optional(),
  limit: z.number().int().min(1).max(200).optional(),
});

export const listUsersWithRoles = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ListInput.parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);

    let q = context.supabase
      .from("profiles")
      .select("id,display_name")
      .order("display_name", { ascending: true })
      .limit(data.limit ?? 100);

    if (data.search && data.search.trim()) {
      q = q.ilike("display_name", `%${data.search.trim()}%`);
    }

    const { data: profiles, error } = await q;
    if (error) throw error;
    const profs = (profiles ?? []) as { id: string; display_name: string | null }[];
    if (!profs.length) return [] as UserRoleRow[];

    const { data: roles } = await context.supabase
      .from("user_roles")
      .select("user_id,role")
      .in("user_id", profs.map((p) => p.id));

    const byUser = new Map<string, string[]>();
    for (const r of (roles ?? []) as { user_id: string; role: string }[]) {
      const arr = byUser.get(r.user_id) ?? [];
      arr.push(r.role);
      byUser.set(r.user_id, arr);
    }

    return profs.map((p) => {
      const rs = byUser.get(p.id) ?? [];
      const primary: UserRoleRow["primary_role"] =
        rs.includes("admin") || rs.includes("super_admin")
          ? "admin"
          : rs.includes("teacher")
            ? "teacher"
            : rs.includes("student")
              ? "student"
              : "none";
      return {
        user_id: p.id,
        display_name: p.display_name,
        email: null,
        primary_role: primary,
        roles: rs,
      };
    }) as UserRoleRow[];
  });

const SetRoleInput = z.object({
  userId: z.string().uuid(),
  role: z.enum(["admin", "teacher", "student"]),
});

/**
 * Define o papel ÚNICO de um usuário, removendo os outros papéis dos três níveis
 * (admin/teacher/student). Não toca em super_admin (gerenciado em outra área).
 */
export const setUserRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => SetRoleInput.parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);

    // Apaga apenas os papéis do escopo gerenciado por esta tela
    const { error: delErr } = await context.supabase
      .from("user_roles")
      .delete()
      .eq("user_id", data.userId)
      .in("role", ["admin", "teacher", "student"] as never);
    if (delErr) throw delErr;

    const { error: insErr } = await context.supabase
      .from("user_roles")
      .upsert(
        { user_id: data.userId, role: data.role as never },
        { onConflict: "user_id,role" },
      );
    if (insErr) throw insErr;

    return { ok: true };
  });
