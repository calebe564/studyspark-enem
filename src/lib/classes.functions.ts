// Server functions do sistema de Turmas (Etapa 1).
// Cobertura: criar turma, listar minhas turmas (professor) e minhas matrículas
// (aluno), descobrir turma por código, entrar via código/link, regenerar código
// e vincular plano. A camada server respeita RLS via `requireSupabaseAuth`.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const inviteCodeSchema = z
  .string()
  .trim()
  .min(6)
  .max(6)
  .transform((s) => s.toUpperCase())
  .refine((s) => /^[A-HJKMNP-Z2-9]{6}$/.test(s), "Código inválido");

/** Vazio = sem limite; undefined = valor inválido e não deve ser enviado. */
export function parseMaxStudentsInput(value: string): number | null | undefined {
  if (!value.trim()) return null;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 && parsed <= 10_000 ? parsed : undefined;
}

export type ClassRow = {
  id: string;
  owner_id: string;
  name: string;
  description: string | null;
  subject: string | null;
  invite_code: string;
  plan_slug: string | null;
  is_active: boolean;
  is_open: boolean;
  max_students: number | null;
  course_id: string | null;
  lesson_id: string | null;
  created_at: string;
  updated_at: string;
};


export type ClassMemberRow = {
  id: string;
  class_id: string;
  user_id: string;
  role: "teacher" | "assistant" | "student";
  joined_via: "code" | "link" | "plan" | "manual";
  joined_at: string;
};

async function assertClassHasRoom(classId: string, maxStudents: number | null, userId: string) {
  if (!maxStudents) return;
  const { data: existing } = await supabaseAdmin
    .from("class_members")
    .select("id")
    .eq("class_id", classId)
    .eq("user_id", userId)
    .maybeSingle();
  if (existing) return;
  const { count } = await supabaseAdmin
    .from("class_members")
    .select("id", { count: "exact", head: true })
    .eq("class_id", classId)
    .eq("role", "student");
  if ((count ?? 0) >= maxStudents) {
    throw new Response("Esta turma já atingiu o limite de alunos.", { status: 409 });
  }
}

// -------- Criação --------

const createInput = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(2000).optional().nullable(),
  subject: z.string().trim().max(80).optional().nullable(),
  plan_slug: z
    .string()
    .trim()
    .max(80)
    .regex(/^[a-z0-9_-]+$/, "Use apenas letras minúsculas, números, - e _")
    .optional()
    .nullable(),
  max_students: z.number().int().positive().max(10_000).optional().nullable(),
  is_open: z.boolean().optional(),
  course_id: z.string().uuid().optional().nullable(),
  lesson_id: z.string().uuid().optional().nullable(),
});


export const createClass = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => createInput.parse(d))
  .handler(async ({ data, context }) => {
    // Apenas teacher/admin/super_admin podem criar (também validado por RLS).
    const { data: roles } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId);
    const allowed = new Set(["teacher", "admin", "super_admin"]);
    if (!roles?.some((r) => allowed.has(r.role as string))) {
      throw new Response("Apenas professores ou administradores podem criar turmas.", { status: 403 });
    }
    const { data: row, error } = await supabaseAdmin
      .from("classes")
      .insert({
        owner_id: context.userId,
        name: data.name,
        description: data.description ?? null,
        subject: data.subject ?? null,
        plan_slug: data.plan_slug ?? null,
        max_students: data.max_students ?? null,
        is_open: data.is_open ?? false,
        course_id: data.course_id ?? null,
        lesson_id: data.lesson_id ?? null,
        // invite_code é gerado pelo trigger BEFORE INSERT - passamos placeholder
        // para satisfazer o type gerado (NOT NULL).
        invite_code: "______",
      })
      .select("*")
      .single();
    if (error) { console.error("[server-fn] db error", error); throw new Response("Operação falhou. Tente novamente.", { status: 500 }); }
    return { class: row as ClassRow };
  });


// -------- Listagens --------

export const listMyOwnedClasses = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await supabaseAdmin
      .from("classes")
      .select("*")
      .eq("owner_id", context.userId)
      .order("created_at", { ascending: false });
    if (error) { console.error("[server-fn] db error", error); throw new Response("Operação falhou. Tente novamente.", { status: 500 }); }

    // Anexa contagem de membros (excluindo o próprio dono).
    const ids = (data ?? []).map((c) => c.id);
    const counts = new Map<string, number>();
    if (ids.length) {
      const { data: members } = await supabaseAdmin
        .from("class_members")
        .select("class_id, role")
        .in("class_id", ids);
      members?.forEach((m) => {
        if (m.role === "student") {
          counts.set(m.class_id as string, (counts.get(m.class_id as string) ?? 0) + 1);
        }
      });
    }
    return {
      classes: (data ?? []).map((c) => ({
        ...(c as ClassRow),
        student_count: counts.get(c.id) ?? 0,
      })),
    };
  });

export const listMyEnrolledClasses = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: members, error } = await supabaseAdmin
      .from("class_members")
      .select("class_id, role, joined_at, joined_via")
      .eq("user_id", context.userId)
      .eq("role", "student");
    if (error) { console.error("[server-fn] db error", error); throw new Response("Operação falhou. Tente novamente.", { status: 500 }); }
    const classIds = (members ?? []).map((m) => m.class_id as string);
    if (!classIds.length) return { classes: [] as Array<ClassRow & { joined_at: string }> };
    const { data: classes, error: cErr } = await supabaseAdmin
      .from("classes")
      .select("*")
      .in("id", classIds)
      .eq("is_active", true)
      .eq("is_open", true)
      .order("created_at", { ascending: false });
    if (cErr) { console.error("[server-fn] db error", cErr); throw new Response("Operação falhou. Tente novamente.", { status: 500 }); }
    const byId = new Map((classes ?? []).map((c) => [c.id, c as ClassRow]));
    return {
      classes: (members ?? [])
        .map((m) => {
          const c = byId.get(m.class_id as string);
          if (!c) return null;
          return { ...c, joined_at: m.joined_at as string };
        })
        .filter((x): x is ClassRow & { joined_at: string } => !!x),
    };
  });

// -------- Detalhe + Membros (professor) --------

export const getClassDetail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ class_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: cls, error } = await supabaseAdmin
      .from("classes")
      .select("*")
      .eq("id", data.class_id)
      .maybeSingle();
    if (error) { console.error("[server-fn] db error", error); throw new Response("Operação falhou. Tente novamente.", { status: 500 }); }
    if (!cls) throw new Response("Turma não encontrada", { status: 404 });

    // Autorização: dono, membro ou admin.
    const isOwner = cls.owner_id === context.userId;
    const { data: me } = await supabaseAdmin
      .from("class_members")
      .select("role")
      .eq("class_id", data.class_id)
      .eq("user_id", context.userId)
      .maybeSingle();
    const { data: roles } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId);
    const isAdmin = roles?.some((r) => r.role === "admin" || r.role === "super_admin");
    if (!isOwner && !me && !isAdmin) {
      throw new Response("Sem acesso a esta turma", { status: 403 });
    }
    const canManage = isOwner || isAdmin || me?.role === "teacher" || me?.role === "assistant";

    const { data: members } = await supabaseAdmin
      .from("class_members")
      .select("*")
      .eq("class_id", data.class_id)
      .order("joined_at", { ascending: true });

    // Emails dos membros (somente para quem pode gerenciar).
    const emails = new Map<string, string | null>();
    if (canManage && members?.length) {
      const { data: usersList } = await supabaseAdmin.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      });
      usersList?.users.forEach((u) => emails.set(u.id, u.email ?? null));
    }

    // Profiles para display_name.
    const ids = (members ?? []).map((m) => m.user_id as string);
    const profiles = new Map<string, { display_name: string | null; avatar_url: string | null }>();
    if (ids.length) {
      const { data: profs } = await supabaseAdmin
        .from("profiles")
        .select("id, display_name, avatar_url")
        .in("id", ids);
      profs?.forEach((p) =>
        profiles.set(p.id as string, {
          display_name: (p.display_name as string | null) ?? null,
          avatar_url: (p.avatar_url as string | null) ?? null,
        }),
      );
    }

    return {
      class: cls as ClassRow,
      canManage,
      members: (members ?? []).map((m) => ({
        ...(m as ClassMemberRow),
        email: canManage ? emails.get(m.user_id as string) ?? null : null,
        display_name: profiles.get(m.user_id as string)?.display_name ?? null,
        avatar_url: profiles.get(m.user_id as string)?.avatar_url ?? null,
      })),
    };
  });

// -------- Entrada por código --------

export const getClassByInviteCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ code: inviteCodeSchema }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: cls } = await supabaseAdmin
      .from("classes")
      .select("id, owner_id, name, description, subject, plan_slug, is_active, max_students, invite_code, created_at, updated_at")
      .eq("invite_code", data.code)
      .maybeSingle();
    if (!cls || !cls.is_active) {
      return { class: null, alreadyMember: false } as const;
    }
    // Nome do professor.
    const { data: ownerProfile } = await supabaseAdmin
      .from("profiles")
      .select("display_name")
      .eq("id", cls.owner_id as string)
      .maybeSingle();
    const { data: existing } = await supabaseAdmin
      .from("class_members")
      .select("id")
      .eq("class_id", cls.id as string)
      .eq("user_id", context.userId)
      .maybeSingle();
    const { count } = await supabaseAdmin
      .from("class_members")
      .select("id", { count: "exact", head: true })
      .eq("class_id", cls.id as string)
      .eq("role", "student");
    return {
      class: { ...(cls as ClassRow), teacher_name: (ownerProfile?.display_name as string | null) ?? null, student_count: count ?? 0 },
      alreadyMember: !!existing,
    } as const;
  });

export const joinClassByInviteCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        code: inviteCodeSchema,
        via: z.enum(["code", "link"]).default("code"),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { data: cls } = await supabaseAdmin
      .from("classes")
      .select("id, is_active, max_students")
      .eq("invite_code", data.code)
      .maybeSingle();
    if (!cls || !cls.is_active) {
      throw new Response("Turma não encontrada ou inativa.", { status: 404 });
    }
    await assertClassHasRoom(cls.id as string, (cls.max_students as number | null) ?? null, context.userId);

    const { data: row, error } = await supabaseAdmin
      .from("class_members")
      .upsert(
        {
          class_id: cls.id,
          user_id: context.userId,
          role: "student",
          joined_via: data.via,
        },
        { onConflict: "class_id,user_id", ignoreDuplicates: true },
      )
      .select("*")
      .maybeSingle();
    if (error) { console.error("[server-fn] db error", error); throw new Response("Operação falhou. Tente novamente.", { status: 500 }); }
    return { membership: row as ClassMemberRow | null, class_id: cls.id as string };
  });

// -------- Gerenciamento --------

export const regenerateInviteCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ class_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: cls } = await supabaseAdmin
      .from("classes")
      .select("owner_id")
      .eq("id", data.class_id)
      .maybeSingle();
    if (!cls) throw new Response("Turma não encontrada", { status: 404 });
    if (cls.owner_id !== context.userId) {
      const { data: roles } = await supabaseAdmin
        .from("user_roles")
        .select("role")
        .eq("user_id", context.userId);
      const isAdmin = roles?.some((r) => r.role === "admin" || r.role === "super_admin");
      if (!isAdmin) throw new Response("Sem permissão", { status: 403 });
    }
    const { data: codeRow, error: rpcErr } = await supabaseAdmin.rpc("generate_class_invite_code");
    if (rpcErr) { console.error("[server-fn] db error", rpcErr); throw new Response("Operação falhou. Tente novamente.", { status: 500 }); }
    const newCode = codeRow as unknown as string;
    const { data: updated, error } = await supabaseAdmin
      .from("classes")
      .update({ invite_code: newCode })
      .eq("id", data.class_id)
      .select("invite_code")
      .single();
    if (error) { console.error("[server-fn] db error", error); throw new Response("Operação falhou. Tente novamente.", { status: 500 }); }
    return { invite_code: updated.invite_code as string };
  });

export const updateClass = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        class_id: z.string().uuid(),
        name: z.string().trim().min(2).max(120).optional(),
        description: z.string().trim().max(2000).nullable().optional(),
        subject: z.string().trim().max(80).nullable().optional(),
        plan_slug: z
          .string()
          .trim()
          .max(80)
          .regex(/^[a-z0-9_-]+$/)
          .nullable()
          .optional(),
        max_students: z.number().int().positive().max(10_000).nullable().optional(),
        is_active: z.boolean().optional(),
        is_open: z.boolean().optional(),
        course_id: z.string().uuid().nullable().optional(),
        lesson_id: z.string().uuid().nullable().optional(),
      })

      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { class_id, ...patch } = data;
    const { data: cls } = await supabaseAdmin
      .from("classes")
      .select("owner_id")
      .eq("id", class_id)
      .maybeSingle();
    if (!cls) throw new Response("Turma não encontrada", { status: 404 });
    if (cls.owner_id !== context.userId) {
      const { data: roles } = await supabaseAdmin
        .from("user_roles")
        .select("role")
        .eq("user_id", context.userId);
      const isAdmin = roles?.some((r) => r.role === "admin" || r.role === "super_admin");
      if (!isAdmin) throw new Response("Sem permissão", { status: 403 });
    }
    const { data: row, error } = await supabaseAdmin
      .from("classes")
      .update(patch)
      .eq("id", class_id)
      .select("*")
      .single();
    if (error) { console.error("[server-fn] db error", error); throw new Response("Operação falhou. Tente novamente.", { status: 500 }); }
    return { class: row as ClassRow };
  });

export const removeMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ class_id: z.string().uuid(), user_id: z.string().uuid() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { data: cls } = await supabaseAdmin
      .from("classes")
      .select("owner_id")
      .eq("id", data.class_id)
      .maybeSingle();
    if (!cls) throw new Response("Turma não encontrada", { status: 404 });
    if (cls.owner_id === data.user_id) {
      throw new Response("Não é possível remover o professor responsável.", { status: 409 });
    }
    if (cls.owner_id !== context.userId) {
      const { data: roles } = await supabaseAdmin
        .from("user_roles")
        .select("role")
        .eq("user_id", context.userId);
      const isAdmin = roles?.some((r) => r.role === "admin" || r.role === "super_admin");
      if (!isAdmin) throw new Response("Sem permissão", { status: 403 });
    }
    const { error } = await supabaseAdmin
      .from("class_members")
      .delete()
      .eq("class_id", data.class_id)
      .eq("user_id", data.user_id);
    if (error) { console.error("[server-fn] db error", error); throw new Response("Operação falhou. Tente novamente.", { status: 500 }); }
    return { ok: true };
  });

// -------- Turmas abertas (aluno) --------

// Lista turmas ativas e abertas (is_open) em que o usuário ainda não está matriculado.
export const listOpenClasses = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: classes, error } = await supabaseAdmin
      .from("classes")
      .select("*")
      .eq("is_active", true)
      .order("created_at", { ascending: false });
    if (error) { console.error("[server-fn] db error", error); throw new Response("Operação falhou. Tente novamente.", { status: 500 }); }

    const { data: mine } = await supabaseAdmin
      .from("class_members")
      .select("class_id")
      .eq("user_id", context.userId);
    const joined = new Set((mine ?? []).map((m) => m.class_id as string));

    const open = (classes ?? []).filter((c) => !joined.has(c.id as string));
    const ids = open.map((c) => c.id as string);

    const counts = new Map<string, number>();
    const ownerNames = new Map<string, string | null>();
    if (ids.length) {
      const { data: members } = await supabaseAdmin
        .from("class_members")
        .select("class_id, role")
        .in("class_id", ids);
      members?.forEach((m) => {
        if (m.role === "student") {
          counts.set(m.class_id as string, (counts.get(m.class_id as string) ?? 0) + 1);
        }
      });
      const ownerIds = Array.from(new Set(open.map((c) => c.owner_id as string)));
      const { data: profs } = await supabaseAdmin
        .from("profiles")
        .select("id, display_name")
        .in("id", ownerIds);
      profs?.forEach((p) => ownerNames.set(p.id as string, (p.display_name as string | null) ?? null));
    }

    return {
      classes: open.map((c) => ({
        ...(c as ClassRow),
        student_count: counts.get(c.id as string) ?? 0,
        teacher_name: ownerNames.get(c.owner_id as string) ?? null,
      })),
    };
  });

// Entrada direta por id, sem código de convite; só para turmas abertas.
export const joinOpenClass = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ class_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: cls } = await supabaseAdmin
      .from("classes")
      .select("id, is_active, is_open, max_students")
      .eq("id", data.class_id)
      .maybeSingle();
    if (!cls || !cls.is_active) {
      throw new Response("Turma não encontrada ou inativa.", { status: 404 });
    }
    if (cls.is_open !== true) {
      throw new Response("Esta turma não aceita entrada livre.", { status: 403 });
    }
    await assertClassHasRoom(cls.id as string, (cls.max_students as number | null) ?? null, context.userId);
    const { error } = await supabaseAdmin
      .from("class_members")
      .upsert(
        {
          class_id: cls.id,
          user_id: context.userId,
          role: "student",
          joined_via: "link",
        },
        { onConflict: "class_id,user_id", ignoreDuplicates: true },
      );
    if (error) { console.error("[server-fn] db error", error); throw new Response("Operação falhou. Tente novamente.", { status: 500 }); }
    return { ok: true, class_id: cls.id as string };
  });

export const leaveClass = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ class_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await supabaseAdmin
      .from("class_members")
      .delete()
      .eq("class_id", data.class_id)
      .eq("user_id", context.userId);
    if (error) { console.error("[server-fn] db error", error); throw new Response("Operação falhou. Tente novamente.", { status: 500 }); }
    return { ok: true };
  });
