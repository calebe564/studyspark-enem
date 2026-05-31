// Server functions para consultar papéis do usuário autenticado e
// administrar papéis (somente admins/super_admins).
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { ensureSuperAdmin } from "./role-guard.server";
import type { AppRole } from "./roles";
import { primaryRole } from "./roles";

const ROLE_SCHEMA = z.enum([
  "super_admin",
  "admin",
  "moderator",
  "teacher",
  "student",
]);

/** Retorna os papéis do usuário autenticado (consulta autoritativa). */
export const getMyRoles = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { userId } = context;
    const { data, error } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);
    if (error) {
      console.error("[getMyRoles] failed", error);
      throw new Response("Falha ao carregar permissões.", { status: 500 });
    }
    const roles = (data ?? []).map((r) => r.role as AppRole);
    return {
      userId,
      roles,
      primary: primaryRole(roles),
    };
  });

/** Atribui um papel a um usuário (apenas super_admin). */
export const assignRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        userId: z.string().uuid(),
        role: ROLE_SCHEMA,
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await ensureSuperAdmin(context.userId, {
      resource: "roles:assign",
      metadata: { target: data.userId, role: data.role },
    });
    const { error } = await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: data.userId, role: data.role });
    if (error && !/duplicate/i.test(error.message)) {
      throw new Response(error.message, { status: 400 });
    }
    return { ok: true };
  });

/** Remove um papel de um usuário (apenas super_admin). */
export const revokeRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        userId: z.string().uuid(),
        role: ROLE_SCHEMA,
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await ensureSuperAdmin(context.userId, {
      resource: "roles:revoke",
      metadata: { target: data.userId, role: data.role },
    });
    const { error } = await supabaseAdmin
      .from("user_roles")
      .delete()
      .eq("user_id", data.userId)
      .eq("role", data.role);
    if (error) throw new Response(error.message, { status: 400 });
    return { ok: true };
  });
