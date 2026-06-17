// Gestão completa de alunos para o Super Admin.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { ensureAdmin, ensureSuperAdmin } from "./role-guard.server";

export type StudentRow = {
  id: string;
  email: string | null;
  display_name: string | null;
  phone: string | null;
  plan: string | null;
  subscription_status: string | null;
  banned: boolean;
  created_at: string;
  last_sign_in_at: string | null;
};

const STATUSES = ["active", "inactive", "past_due", "canceled", "trialing"] as const;
const SUSPENDED = "suspended" as const;

const ListInput = z.object({
  search: z.string().trim().max(120).optional(),
  plan: z.string().trim().max(60).optional(),                 // "all" => undefined no client
  status: z.enum([...STATUSES, SUSPENDED, "any"]).optional(),
  signupFrom: z.string().datetime().optional(),
  signupTo: z.string().datetime().optional(),
  lastLoginWithinDays: z.number().int().min(0).max(365).optional(),
  inactiveOnly: z.boolean().optional(),
  page: z.number().int().min(1).max(500).default(1),
  pageSize: z.number().int().min(10).max(100).default(25),
  sortBy: z.enum(["created_at", "last_sign_in_at", "email", "display_name"]).default("created_at"),
  sortDir: z.enum(["asc", "desc"]).default("desc"),
});

export const listStudents = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ListInput.parse(d ?? {}))
  .handler(async ({ context, data }) => {
    await ensureAdmin(context.userId, { resource: "admin:students:list" });

    // 1) Buscar usuários paginados via Auth Admin (varremos várias páginas
    // para suportar busca/filtros em base inteira).
    const all: Array<{
      id: string; email: string | null; created_at: string;
      last_sign_in_at: string | null; banned_until: string | null;
      phone: string | null;
    }> = [];
    const perPage = 200;
    for (let p = 1; p <= 25; p++) {
      const { data: list, error } = await supabaseAdmin.auth.admin.listUsers({
        page: p, perPage,
      });
      if (error) throw new Response(error.message, { status: 500 });
      for (const u of list.users) {
        all.push({
          id: u.id,
          email: u.email ?? null,
          created_at: u.created_at,
          last_sign_in_at: u.last_sign_in_at ?? null,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          banned_until: ((u as any).banned_until as string | null) ?? null,
          phone: u.phone ?? null,
        });
      }
      if (list.users.length < perPage) break;
    }

    const ids = all.map((u) => u.id);
    const [{ data: profs }, { data: roles }, { data: subs }] = await Promise.all([
      supabaseAdmin.from("profiles").select("id, display_name").in("id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]),
      supabaseAdmin.from("user_roles").select("user_id, role"),
      supabaseAdmin.from("subscriptions").select("user_id, status, plan"),
    ]);

    const profById = new Map((profs ?? []).map((p) => [p.id, p]));
    const subById = new Map((subs ?? []).map((s) => [s.user_id, s]));
    const rolesByUser = new Map<string, string[]>();
    for (const r of roles ?? []) {
      const arr = rolesByUser.get(r.user_id) ?? [];
      arr.push(r.role as string);
      rolesByUser.set(r.user_id, arr);
    }

    // 2) Considerar apenas alunos (sem admin/super_admin/teacher/moderator).
    const STAFF = new Set(["super_admin", "admin", "moderator", "teacher"]);
    const studentsOnly = all.filter((u) => {
      const r = rolesByUser.get(u.id) ?? [];
      return !r.some((x) => STAFF.has(x));
    });

    // 3) Aplicar filtros.
    const now = Date.now();
    const term = (data.search ?? "").toLowerCase().trim();
    const filtered: StudentRow[] = studentsOnly
      .map((u) => {
        const sub = subById.get(u.id);
        const banned = !!u.banned_until && new Date(u.banned_until).getTime() > now;
        return {
          id: u.id,
          email: u.email,
          display_name: profById.get(u.id)?.display_name ?? null,
          phone: u.phone,
          plan: sub?.plan ?? null,
          subscription_status: sub?.status ?? null,
          banned,
          created_at: u.created_at,
          last_sign_in_at: u.last_sign_in_at,
        };
      })
      .filter((row) => {
        if (term) {
          const hay = `${row.email ?? ""} ${row.display_name ?? ""} ${row.phone ?? ""}`.toLowerCase();
          if (!hay.includes(term)) return false;
        }
        if (data.plan && data.plan !== "all") {
          if (data.plan === "none" ? row.plan : row.plan !== data.plan) return false;
        }
        if (data.status && data.status !== "any") {
          if (data.status === SUSPENDED) {
            if (!row.banned) return false;
          } else {
            if (row.banned) return false;
            if ((row.subscription_status ?? "inactive") !== data.status) return false;
          }
        }
        if (data.signupFrom && new Date(row.created_at) < new Date(data.signupFrom)) return false;
        if (data.signupTo && new Date(row.created_at) > new Date(data.signupTo)) return false;
        if (data.lastLoginWithinDays && row.last_sign_in_at) {
          const days = (now - new Date(row.last_sign_in_at).getTime()) / 86400000;
          if (days > data.lastLoginWithinDays) return false;
        }
        if (data.inactiveOnly) {
          if (!row.last_sign_in_at) return true;
          const days = (now - new Date(row.last_sign_in_at).getTime()) / 86400000;
          if (days < 30) return false;
        }
        return true;
      });

    // 4) Ordenação.
    filtered.sort((a, b) => {
      const dir = data.sortDir === "asc" ? 1 : -1;
      const k = data.sortBy;
      const av = (a[k] ?? "") as string;
      const bv = (b[k] ?? "") as string;
      if (av === bv) return 0;
      return av < bv ? -1 * dir : 1 * dir;
    });

    // 5) Paginação client-side (já carregamos tudo via Admin API).
    const total = filtered.length;
    const start = (data.page - 1) * data.pageSize;
    const rows = filtered.slice(start, start + data.pageSize);

    // 6) Lista de planos distintos para popular filtro no UI.
    const plansSet = new Set<string>();
    for (const s of subs ?? []) if (s.plan) plansSet.add(s.plan);

    return {
      rows,
      total,
      page: data.page,
      pageSize: data.pageSize,
      availablePlans: Array.from(plansSet).sort(),
    };
  });

// ===== Criar aluno
export const createStudent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      email: z.string().email().max(255),
      password: z.string().min(8).max(72),
      display_name: z.string().trim().min(1).max(120),
      phone: z.string().trim().max(40).optional().or(z.literal("")),
      plan: z.string().trim().max(60).optional(),
    }).parse(d),
  )
  .handler(async ({ context, data }) => {
    await ensureAdmin(context.userId, {
      resource: "admin:students:create",
      metadata: { email: data.email },
    });
    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      phone: data.phone || undefined,
      user_metadata: { display_name: data.display_name },
    });
    if (error || !created.user) throw new Response(error?.message ?? "Falha ao criar", { status: 400 });

    await supabaseAdmin.from("profiles")
      .upsert({ id: created.user.id, display_name: data.display_name });

    if (data.plan) {
      await supabaseAdmin.from("subscriptions").upsert({
        user_id: created.user.id,
        plan: data.plan,
        status: "active",
      }, { onConflict: "user_id" });
    }
    return { ok: true, id: created.user.id };
  });

// ===== Atualizar aluno (nome, email, telefone)
export const updateStudent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      userId: z.string().uuid(),
      display_name: z.string().trim().min(1).max(120).optional(),
      email: z.string().email().max(255).optional(),
      phone: z.string().trim().max(40).optional().or(z.literal("")),
    }).parse(d),
  )
  .handler(async ({ context, data }) => {
    await ensureAdmin(context.userId, {
      resource: "admin:students:update",
      metadata: { target: data.userId },
    });

    if (data.email !== undefined || data.phone !== undefined) {
      const { error } = await supabaseAdmin.auth.admin.updateUserById(data.userId, {
        ...(data.email !== undefined ? { email: data.email } : {}),
        ...(data.phone !== undefined ? { phone: data.phone || null as unknown as string } : {}),
      });
      if (error) throw new Response(error.message, { status: 400 });
    }
    if (data.display_name !== undefined) {
      const { error } = await supabaseAdmin.from("profiles")
        .update({ display_name: data.display_name })
        .eq("id", data.userId);
      if (error) throw new Response(error.message, { status: 400 });
    }
    return { ok: true };
  });

// ===== Excluir aluno
export const deleteStudent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ userId: z.string().uuid() }).parse(d),
  )
  .handler(async ({ context, data }) => {
    await ensureSuperAdmin(context.userId, {
      resource: "admin:students:delete",
      metadata: { target: data.userId },
    });
    const { error } = await supabaseAdmin.auth.admin.deleteUser(data.userId);
    if (error) throw new Response(error.message, { status: 400 });
    return { ok: true };
  });

// ===== Suspender / Reativar
export const setStudentSuspended = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      userId: z.string().uuid(),
      suspended: z.boolean(),
    }).parse(d),
  )
  .handler(async ({ context, data }) => {
    await ensureAdmin(context.userId, {
      resource: "admin:students:suspend",
      metadata: { target: data.userId, suspended: data.suspended },
    });
    const { error } = await supabaseAdmin.auth.admin.updateUserById(data.userId, {
      ban_duration: data.suspended ? "876000h" : "none",
    });
    if (error) throw new Response(error.message, { status: 400 });
    return { ok: true };
  });

// ===== Trocar plano
export const changeStudentPlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      userId: z.string().uuid(),
      plan: z.string().trim().max(60).nullable(),    // null => remover assinatura ativa
      status: z.enum([...STATUSES]).default("active"),
    }).parse(d),
  )
  .handler(async ({ context, data }) => {
    await ensureAdmin(context.userId, {
      resource: "admin:students:change-plan",
      metadata: { target: data.userId, plan: data.plan, status: data.status },
    });
    if (data.plan === null) {
      const { error } = await supabaseAdmin.from("subscriptions")
        .upsert({ user_id: data.userId, plan: null, status: "inactive" }, { onConflict: "user_id" });
      if (error) throw new Response(error.message, { status: 400 });
    } else {
      const { error } = await supabaseAdmin.from("subscriptions")
        .upsert({
          user_id: data.userId,
          plan: data.plan,
          status: data.status,
        }, { onConflict: "user_id" });
      if (error) throw new Response(error.message, { status: 400 });
    }
    return { ok: true };
  });
