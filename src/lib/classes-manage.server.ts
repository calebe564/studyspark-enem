// Helpers server-only do módulo de Turmas (gestão profissional).
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type ClassStatus = "ativa" | "arquivada";

export async function isStaff(userId: string) {
  const { data } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId);
  return !!data?.some((r) => r.role === "admin" || r.role === "super_admin");
}

/** Garante que o usuário pode gerenciar a turma (dono, professor/assistente ou admin). */
export async function assertCanManage(userId: string, classId: string) {
  const { data: cls } = await supabaseAdmin
    .from("classes")
    .select("*")
    .eq("id", classId)
    .maybeSingle();
  if (!cls) throw new Response("Turma não encontrada", { status: 404 });
  if (cls.owner_id === userId) return cls;
  const { data: member } = await supabaseAdmin
    .from("class_members")
    .select("role")
    .eq("class_id", classId)
    .eq("user_id", userId)
    .maybeSingle();
  if (member?.role === "teacher" || member?.role === "assistant") return cls;
  if (await isStaff(userId)) return cls;
  throw new Response("Sem permissão nesta turma", { status: 403 });
}

/** Garante acesso de leitura (qualquer membro). */
export async function assertCanRead(userId: string, classId: string) {
  const { data: cls } = await supabaseAdmin
    .from("classes")
    .select("*")
    .eq("id", classId)
    .maybeSingle();
  if (!cls) throw new Response("Turma não encontrada", { status: 404 });
  if (cls.owner_id === userId) return { cls, canManage: true };
  const { data: member } = await supabaseAdmin
    .from("class_members")
    .select("role")
    .eq("class_id", classId)
    .eq("user_id", userId)
    .maybeSingle();
  if (member) {
    return { cls, canManage: member.role === "teacher" || member.role === "assistant" };
  }
  if (await isStaff(userId)) return { cls, canManage: true };
  throw new Response("Sem acesso a esta turma", { status: 403 });
}

export async function profilesByIds(ids: string[]) {
  const map = new Map<string, { display_name: string | null; avatar_url: string | null }>();
  if (!ids.length) return map;
  const { data } = await supabaseAdmin
    .from("profiles")
    .select("id, display_name, avatar_url")
    .in("id", ids);
  data?.forEach((p) =>
    map.set(p.id as string, {
      display_name: (p.display_name as string | null) ?? null,
      avatar_url: (p.avatar_url as string | null) ?? null,
    }),
  );
  return map;
}

export async function emailsByIds(ids: string[]) {
  const map = new Map<string, string | null>();
  if (!ids.length) return map;
  const { data } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  data?.users.forEach((u) => {
    if (ids.includes(u.id)) map.set(u.id, u.email ?? null);
  });
  return map;
}

export async function findUserIdByEmail(email: string) {
  const target = email.trim().toLowerCase();
  for (let page = 1; page <= 10; page++) {
    const { data } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 1000 });
    const hit = data?.users.find((u) => (u.email ?? "").toLowerCase() === target);
    if (hit) return hit.id;
    if (!data?.users.length || data.users.length < 1000) break;
  }
  return null;
}

export async function newInviteCode() {
  const { data, error } = await supabaseAdmin.rpc("generate_class_invite_code");
  if (error) throw new Response("Não foi possível gerar o código.", { status: 500 });
  return data as unknown as string;
}
