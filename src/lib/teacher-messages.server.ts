// Verificações de servidor para o chat interno do professor.
// Impede que qualquer conta autenticada abra conversa com um usuário
// arbitrário: o destinatário precisa ser membro de uma turma do professor
// (ou um administrador/suporte da plataforma).

const STAFF_ROLES = ["admin", "super_admin", "ceo", "cmo", "support"];

// Client tipado do middleware de auth (RLS como o usuário).
type Client = { from: (table: string) => any };

export async function assertCanMessagePeer(
  supabase: Client,
  teacherId: string,
  peerId: string,
): Promise<void> {
  if (peerId === teacherId) {
    throw new Response("Não é possível conversar consigo mesmo.", { status: 400 });
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  // 1. Destinatário é membro de uma turma do professor?
  const { data: classes } = await supabaseAdmin
    .from("classes")
    .select("id")
    .eq("owner_id", teacherId);
  const classIds = (classes ?? []).map((c) => c.id as string);

  if (classIds.length > 0) {
    const { count } = await supabaseAdmin
      .from("class_members")
      .select("user_id", { count: "exact", head: true })
      .eq("user_id", peerId)
      .in("class_id", classIds);
    if ((count ?? 0) > 0) return;
  }

  // 2. Destinatário é equipe da plataforma (admin/suporte)?
  const { data: roles } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", peerId);
  if ((roles ?? []).some((r) => STAFF_ROLES.includes(String(r.role)))) return;

  throw new Response(
    "Você só pode iniciar conversas com alunos das suas turmas ou com a equipe da plataforma.",
    { status: 403 },
  );
}

export async function assertThreadParticipant(
  supabase: Client,
  threadId: string,
  userId: string,
): Promise<void> {
  const { data, error } = (await supabase
    .from("teacher_threads")
    .select("teacher_id,peer_id")
    .eq("id", threadId)
    .maybeSingle()) as { data: { teacher_id: string; peer_id: string } | null; error: unknown };
  if (error) throw error;
  if (!data || (data.teacher_id !== userId && data.peer_id !== userId)) {
    throw new Response("Você não participa desta conversa.", { status: 403 });
  }
}
